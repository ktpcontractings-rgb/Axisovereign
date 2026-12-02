#!/usr/bin/env python3
"""Read-only actual-r2 opposite-sheet separation, not global wall acceptance."""
from __future__ import annotations
import argparse
import csv
import hashlib
import importlib.metadata
from fractions import Fraction
import json
import math
import platform
import shutil
import sys
import time
from pathlib import Path
import numpy as np
import trimesh
from rtree import index

ROOT = Path(__file__).resolve().parents[1]
INPUT = Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2/geometry/axi_lattice_coupon_v0.4-reconstructed-study-20261202-r2.stl')
EXPECTED_SHA = 'd22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe'
OUT = Path('/home/ubuntu/exports/axi-g2-closure-20261202/thickness')
K = 2*np.pi/10
HESSIAN_BOUND = 4*K*K
FIELD_MARGIN = 1e-10
DISTANCE_MARGIN = 1e-7
RADIUS = 1.0


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def dump(path, obj):
    Path(path).write_text(json.dumps(obj, indent=2, allow_nan=False)+'\n')


def field(p):
    q = np.asarray(p)*K
    return np.sin(q[..., 0])*np.cos(q[..., 1])+np.sin(q[..., 1])*np.cos(q[..., 2])+np.sin(q[..., 2])*np.cos(q[..., 0])


def load_triangles(path):
    # Direct binary parse preserves original order and all float32 coordinates.
    raw = Path(path).read_bytes()
    n = int.from_bytes(raw[80:84], 'little')
    if len(raw) != 84+50*n:
        raise ValueError('Not the expected binary STL layout')
    dtype = np.dtype([('normal','<f4',(3,)),('vertices','<f4',(3,3)),('attr','<u2')])
    return np.frombuffer(raw, dtype=dtype, count=n, offset=84)['vertices'].astype(np.float64)


def classify_caps(tri):
    result = np.full(len(tri), '', dtype='U12')
    for ax, upper in enumerate((50.,50.,25.)):
        for side,value in (('min',0.),('max',upper)):
            result[np.all(tri[:,:,ax] == value, axis=1)] = 'cap_'+'xyz'[ax]+side
    return result


def certify_sign(tri, max_depth=8):
    """Certify every point of each original triangle, not only its samples.

    |F - affine(vertex F)| <= M*D^2/6 on each subtriangle.
    A parent is certified only if every adaptive child has the same sign.
    """
    n=len(tri); labels=np.zeros(n,np.int8); lower=np.full(n,np.inf)
    leaves=np.zeros(n,np.int64); depth_used=np.zeros(n,np.int16)
    parents=np.arange(n); pending=tri.copy(); failed=np.zeros(n,bool)
    for depth in range(max_depth+1):
        v=field(pending)
        d2=np.max(np.sum((pending[:,[1,2,0]]-pending)**2,axis=2),axis=1)
        err=HESSIAN_BOUND*d2/6+FIELD_MARGIN
        lo=v.min(1)-err; hi=v.max(1)+err
        sign=np.where(lo>0,1,np.where(hi<0,-1,0)).astype(np.int8)
        done=sign!=0
        for s in (-1,1):
            ids=parents[done&(sign==s)]
            conflict=(labels[ids]!=0)&(labels[ids]!=s)
            failed[ids[conflict]]=True
            labels[ids]=s
        np.minimum.at(lower,parents[done],np.where(sign[done]>0,lo[done],-hi[done]))
        np.add.at(leaves,parents[done],1)
        np.maximum.at(depth_used,parents,depth)
        if np.all(done): break
        if depth==max_depth:
            failed[parents[~done]]=True
            break
        p=pending[~done]; ids=parents[~done]
        a,b,c=p[:,0],p[:,1],p[:,2]; ab=(a+b)/2; bc=(b+c)/2; ca=(c+a)/2
        pending=np.concatenate([np.stack(x,axis=1) for x in ((a,ab,ca),(ab,b,bc),(ca,bc,c),(ab,bc,ca))])
        parents=np.tile(ids,4)
    labels[failed]=0; lower[failed]=0
    return labels,lower,depth_used,leaves


def segment_closest(a,b,c,d):
    """All bounded segment minima: four endpoint projections plus interior lines.

    Avoid unstable near-parallel unconstrained solutions: boundary projections
    remain candidates, and valid interior solution is retained when det>0.
    """
    u=b-a; v=d-c; w=a-c
    uu=np.einsum('ij,ij->i',u,u); vv=np.einsum('ij,ij->i',v,v)
    uv=np.einsum('ij,ij->i',u,v); uw=np.einsum('ij,ij->i',u,w); vw=np.einsum('ij,ij->i',v,w)
    if np.any(uu<=0)|np.any(vv<=0): raise ValueError('Zero edge')
    pars=[(np.zeros(len(a)),np.clip(vw/vv,0,1)),
          (np.ones(len(a)),np.clip((vw+uv)/vv,0,1)),
          (np.clip(-uw/uu,0,1),np.zeros(len(a))),
          (np.clip((uv-uw)/uu,0,1),np.ones(len(a)))]
    det=uu*vv-uv*uv
    valid=det>0
    s=np.divide(uv*vw-vv*uw,det,out=np.zeros(len(a)),where=valid)
    t=np.divide(uu*vw-uv*uw,det,out=np.zeros(len(a)),where=valid)
    interior=valid&(s>=0)&(s<=1)&(t>=0)&(t<=1)
    pars.append((np.clip(s,0,1),np.clip(t,0,1)))
    best=np.full(len(a),np.inf); pa=np.zeros_like(a); pb=np.zeros_like(a)
    for j,(s,t) in enumerate(pars):
        x=a+s[:,None]*u; y=c+t[:,None]*v
        z=np.sum((x-y)**2,axis=1)
        if j==4: z[~interior]=np.inf
        good=z<best; best[good]=z[good];pa[good]=x[good];pb[good]=y[good]
    return best,pa,pb


def triangle_closest(a,b):
    """Distances of disjoint nondegenerate triangles; complete feature pairs.

    Intersections must be excluded by certified opposite field signs, or by
    synthetic test construction. Vertex/face + edge/edge covers disjoint pairs.
    """
    n=len(a);best=np.full(n,np.inf);pa=np.zeros((n,3));pb=np.zeros((n,3))
    def update(d,x,y):
        good=d<best;best[good]=d[good];pa[good]=x[good];pb[good]=y[good]
    for j in range(3):
        y=trimesh.triangles.closest_point(b,a[:,j]);update(np.sum((a[:,j]-y)**2,axis=1),a[:,j],y)
        x=trimesh.triangles.closest_point(a,b[:,j]);update(np.sum((x-b[:,j])**2,axis=1),x,b[:,j])
    for j in range(3):
        for k in range(3):
            update(*segment_closest(a[:,j],a[:,(j+1)%3],b[:,k],b[:,(k+1)%3]))
    return np.sqrt(np.maximum(best,0)),pa,pb


def winding(tri, points):
    """Independent generalized winding via oriented solid-angle sum (no rays)."""
    result=[]
    for p in points:
        a=tri[:,0]-p;b=tri[:,1]-p;c=tri[:,2]-p
        la=np.linalg.norm(a,axis=1);lb=np.linalg.norm(b,axis=1);lc=np.linalg.norm(c,axis=1)
        num=np.einsum('ij,ij->i',a,np.cross(b,c))
        den=la*lb*lc+np.einsum('ij,ij->i',a,b)*lc+np.einsum('ij,ij->i',b,c)*la+np.einsum('ij,ij->i',c,a)*lb
        result.append(float(math.fsum((2*np.arctan2(num,den)).tolist())/(4*np.pi)))
    return np.array(result)


def exhaustive_within_radius(tri, labels, radius=RADIUS, progress=True, deadline=None):
    source=np.flatnonzero(labels==1); target=np.flatnonzero(labels==-1)
    prop=index.Property();prop.dimension=3
    bounds=np.c_[tri.min(1),tri.max(1)]
    tree=index.Index(((int(i),tuple(bounds[i]),None) for i in target),properties=prop)
    nearest=np.full(len(tri),np.inf); target_id=np.full(len(tri),-1,np.int64)
    x=np.full((len(tri),3),np.nan); y=x.copy();count=np.zeros(len(tri),np.int64)
    all_s=[];all_t=[];all_d=[]
    for start in range(0,len(source),256):
        if deadline is not None and time.monotonic()>deadline: raise TimeoutError('Eight-minute assessment budget exceeded')
        ss=[];tt=[]
        for sid in source[start:start+256]:
            box=bounds[sid].copy();box[:3]-=radius+DISTANCE_MARGIN;box[3:]+=radius+DISTANCE_MARGIN
            targets=sorted(tree.intersection(tuple(box)))
            count[sid]=len(targets);ss.extend([sid]*len(targets));tt.extend(targets)
        s=np.array(ss,dtype=np.int64);t=np.array(tt,dtype=np.int64)
        if len(s):
            d,p,q=triangle_closest(tri[s],tri[t]);all_s.append(s);all_t.append(t);all_d.append(d)
            # Stable tie-breaking: distance, then original target face ID.
            order=np.lexsort((t,d,s));ssort=s[order]
            first=np.r_[True,np.diff(ssort)!=0];pick=order[first]
            nearest[s[pick]]=d[pick];target_id[s[pick]]=t[pick];x[s[pick]]=p[pick];y[s[pick]]=q[pick]
        if progress and (start%4096==0 or start+256>=len(source)):
            print(f'Full-triangle queries {min(start+256,len(source))}/{len(source)}; candidates {int(count.sum())}',flush=True)
    return dict(source_ids=source,target_ids=target,nearest=nearest,nearest_target=target_id,source_point=x,target_point=y,candidates=count,
                pair_source=np.concatenate(all_s),pair_target=np.concatenate(all_t),pair_distance=np.concatenate(all_d))


def witness_record(tri,r,face):
    t=int(r['nearest_target'][face]);a=r['source_point'][face];b=r['target_point'][face]
    fractions=np.array([-.1,.01,.125,.25,.5,.75,.875,.99,1.1])
    points=a+fractions[:,None]*(b-a);w=winding(tri,points)
    expected=(fractions>0)&(fractions<1)
    good=np.all(np.abs(w[expected]-1)<1e-7)&np.all(np.abs(w[~expected])<1e-7)
    return dict(sourceFaceId=int(face),targetFaceId=t,distanceMm=float(r['nearest'][face]),sourcePointMm=a.tolist(),targetPointMm=b.tolist(),
                sourceTriangleMm=tri[face].tolist(),targetTriangleMm=tri[t].tolist(),
                windingCheck=dict(fractions=fractions.tolist(),pointsMm=points.tolist(),winding=w.tolist(),expectedMaterial=expected.tolist(),allExpected=bool(good)))


def exact_projection_certificate(tri, r, lower, denominator=4096):
    """Exact rational lower bound using arbitrary integer projection directions.

    Float closest points only propose axes. Validity uses actual quarter-grid
    vertices and int64 arithmetic with checked overflow bounds. Any axis gives
    distance >= positive projection gap / axis norm, independently of the
    nearest-point implementation. Numerator is rounded down from the observed
    interval, never chosen from an acceptance floor.
    """
    v=np.rint(tri*4).astype(np.int64)
    if not np.array_equal(v.astype(float)/4,tri): raise ValueError('Not exact quarter-grid coordinates')
    numerator=int(math.floor(lower*denominator)); worst_ratio=np.inf;failed=[];maxinteger=0
    for start in range(0,len(r['pair_source']),32768):
        s=r['pair_source'][start:start+32768];t=r['pair_target'][start:start+32768]
        d,p,q=triangle_closest(tri[s],tri[t])
        axis=np.rint((q-p)/d[:,None]*4096).astype(np.int64)
        aa=np.einsum('nij,nj->ni',v[s],axis);bb=np.einsum('nij,nj->ni',v[t],axis)
        gap=np.maximum(bb.min(1)-aa.max(1),aa.min(1)-bb.max(1))
        norm2=np.sum(axis*axis,axis=1)
        bound=max(int(np.max(gap*gap))*denominator**2,16*numerator**2*int(norm2.max()))
        if bound>=np.iinfo(np.int64).max: raise OverflowError('Exact projection int64 product bound exceeded')
        maxinteger=max(maxinteger,bound)
        good=(gap>0)&(gap*gap*denominator**2>=16*numerator**2*norm2)
        failed.extend((np.flatnonzero(~good)+start).tolist())
        worst_ratio=min(worst_ratio,float(np.min(gap/(4*np.sqrt(norm2)))))
    return dict(kind='exact integer rational projection lower certificate on actual quarter-grid STL',
                lowerBoundNumerator=numerator,lowerBoundDenominator=denominator,lowerBoundMm=numerator/denominator,
                candidatePairsChecked=len(r['pair_source']),failedPairCount=len(failed),failedPairRows=failed,
                maximumIntegerProductBound=maxinteger,int64OverflowExcluded=True,
                allCandidatePairsCertified=not failed,omittedPairsAabbLowerBoundMm=RADIUS,
                omittedPairsDependOnCompleteRtreeQueries=True,diagnosticMinimumProjectionMm=worst_ratio,
                axes='float nearest-point proposal rounded to integer unit-direction*4096; validity independent of proposal accuracy')


def exact_segment_events(tri,a,b):
    """Exact quarter-grid rational segment/triangle crossing, including coplanar."""
    v=np.rint(tri*4).astype(np.int64);aa=np.rint(np.asarray(a)*4).astype(np.int64);bb=np.rint(np.asarray(b)*4).astype(np.int64)
    if not np.array_equal(v/4,tri) or not np.array_equal(aa/4,a) or not np.array_equal(bb/4,b):
        return dict(supported=False,reason='Witness or mesh not on quarter grid')
    direction=bb-aa;e1=v[:,1]-v[:,0];e2=v[:,2]-v[:,0];h=np.cross(direction,e2)
    det=np.einsum('ij,ij->i',e1,h);ss=aa-v[:,0];u=np.einsum('ij,ij->i',ss,h);q=np.cross(ss,e1)
    vv=q@direction;tt=np.einsum('ij,ij->i',e2,q)
    sign=np.where(det<0,-1,1);D=det*sign;U=u*sign;V=vv*sign;T=tt*sign
    hit=(D>0)&(U>=0)&(V>=0)&(U+V<=D)&(T>=0)&(T<=D)
    interior=np.flatnonzero(hit&(T>0)&(T<D)).tolist();endpoint=np.flatnonzero(hit&((T==0)|(T==D))).tolist()
    normal=np.cross(e1,e2);coplanar=np.flatnonzero((det==0)&(np.einsum('ij,ij->i',normal,ss)==0));coplanar_events=[]
    def orient(x,y,z):return int((y[0]-x[0])*(z[1]-x[1])-(y[1]-x[1])*(z[0]-x[0]))
    for i in coplanar:
        axes=[j for j in range(3) if j!=int(np.argmax(np.abs(normal[i])))];p=v[i][:,axes];x=aa[axes];y=bb[axes]
        sg=1 if orient(p[0],p[1],p[2])>0 else -1;lo=Fraction(0);hi=Fraction(1);empty=False
        for j in range(3):
            f0=sg*orient(p[j],p[(j+1)%3],x);f1=sg*orient(p[j],p[(j+1)%3],y);slope=f1-f0
            if slope==0:
                if f0<0:empty=True;break
            elif slope>0:lo=max(lo,Fraction(-f0,slope))
            else:hi=min(hi,Fraction(-f0,slope))
        if not empty and lo<=hi:
            coplanar_events.append(dict(faceId=int(i),interval=[str(lo),str(hi)]))
            if hi>0 and lo<1:interior.append(int(i))
            else:endpoint.append(int(i))
    # All mesh coordinate/edge products are tiny on this verified <=200 quarter grid.
    return dict(supported=True,arithmetic='int64 triple products plus exact Fraction coplanar clipping',
                int64OverflowExcludedByCoordinateBound=bool(np.max(np.abs(v))<=200),
                trianglesChecked=len(tri),interiorEventFaceIds=sorted(set(interior)),endpointEventFaceIds=sorted(set(endpoint)),
                coplanarEvents=coplanar_events,openSegmentHasNoBoundaryCrossingOrTouch=not interior)


def cap_accounting(tri,cap,area,labels):
    v,inv=np.unique(tri.reshape(-1,3),axis=0,return_inverse=True);faces=inv.reshape(-1,3)
    edges=np.concatenate([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]]);fid=np.tile(np.arange(len(faces)),3)
    _,inverse,count=np.unique(np.sort(edges,axis=1),axis=0,return_inverse=True,return_counts=True)
    all_two=bool(np.all(count==2));touch=np.any(np.any((tri==[0,0,0])|(tri==[50,50,25]),axis=2),axis=1)&~cap
    result=dict(allMeshEdgesExactlyTwoIncidentFaces=all_two,envelopeTouchNoncapFaceIds=np.flatnonzero(touch).tolist(),
                envelopeTouchNoncapFaceCount=int(touch.sum()),envelopeTouchNoncapAreaMm2=float(area[touch].sum()),
                envelopeTouchNoncapUnclassifiedCount=int(np.sum(touch&(labels==0))))
    if all_two:
        adjacent=fid[np.argsort(inverse,kind='stable')].reshape(-1,2)
        cross=cap[adjacent[:,0]]!=cap[adjacent[:,1]];pairs=adjacent[cross];ids=np.unique(pairs[~cap[pairs]])
        result.update(capNoncapAttachmentEdgeCount=int(cross.sum()),edgeAdjacentNoncapFaceIds=ids.tolist(),
                      edgeAdjacentNoncapFaceCount=len(ids),edgeAdjacentNoncapAreaMm2=float(area[ids].sum()))
    result.update(capsCoveredByOppositeSheetMeasurand=False,capMaterialFullAreaCertification=False,
                  capUnresolvedForIndependentWholeAreaMaterialCheckFaceIds=np.flatnonzero(cap).tolist(),
                  capUnresolvedForIndependentWholeAreaMaterialCheckAreaMm2=float(area[cap].sum()),
                  boundaryExclusionPolicy='No finite noncap boundary zone excluded from PRIMARY opposite-sheet search; secondary inset exclusions are diagnostic only')
    return result


def run():
    started=time.monotonic(); OUT.mkdir(parents=True,exist_ok=True)
    declaration=OUT/'METHOD-PREDECLARATION.md'
    if not declaration.exists(): raise ValueError('Required predeclaration absent')
    before=sha(INPUT)
    if before!=EXPECTED_SHA: raise ValueError('Candidate SHA mismatch')
    tri=load_triangles(INPUT);n=len(tri);caps=classify_caps(tri);cap=caps!=''
    area=np.linalg.norm(np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]),axis=1)/2
    if np.any(area<=0): raise ValueError('Degenerate actual facet')
    labels=np.zeros(n,np.int8);lb=np.zeros(n);depth=np.zeros(n,np.int16);leaves=np.zeros(n,np.int64)
    labels[~cap],lb[~cap],depth[~cap],leaves[~cap]=certify_sign(tri[~cap])
    interior=np.all((tri>=np.array([1.,1.,1.]))&(tri<=np.array([49.,49.,24.])),axis=(1,2))&~cap
    print(f'Sign certification: positive={np.sum(labels==1)} negative={np.sum(labels==-1)} unclassified={np.sum((labels==0)&~cap)} depth={depth.max()}',flush=True)
    r=exhaustive_within_radius(tri,labels,deadline=started+480)
    primary=r['source_ids'];best=primary[np.argmin(r['nearest'][primary])]
    pair_interior=interior[r['pair_source']]&interior[r['pair_target']]
    pi=np.flatnonzero(pair_interior)
    interior_min_idx=pi[np.argmin(r['pair_distance'][pi])] if len(pi) else None
    # Secondary minimum uses its own pair set, never a primary nearest-target filter.
    secondary=None
    if interior_min_idx is not None:
        j=interior_min_idx;s=int(r['pair_source'][j]);t=int(r['pair_target'][j]);d,a,b=triangle_closest(tri[[s]],tri[[t]])
        rr=dict(r);rr['nearest']=r['nearest'].copy();rr['nearest_target']=r['nearest_target'].copy();rr['source_point']=r['source_point'].copy();rr['target_point']=r['target_point'].copy()
        rr['nearest'][s]=d[0];rr['nearest_target'][s]=t;rr['source_point'][s]=a[0];rr['target_point'][s]=b[0]
        secondary=witness_record(tri,rr,s)
    # All original facets in source order, including explicit excluded regions.
    with (OUT/'actual-facet-coverage.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['face_id','area_mm2','cap','certified_field_sign','certified_abs_field_lower','max_subdivision_depth','certified_leaf_count','whole_facet_inset_region','candidate_count_positive_source','nearest_candidate_mm','nearest_target_face','nearest_within_radius'])
        for i in range(n): w.writerow([i,area[i],caps[i],labels[i],lb[i],depth[i],leaves[i],bool(interior[i]),r['candidates'][i],None if not np.isfinite(r['nearest'][i]) else r['nearest'][i],r['nearest_target'][i],bool(r['nearest'][i]<=RADIUS)])
    np.savez_compressed(OUT/'actual-facet-coverage.npz',face_id=np.arange(n),triangles_mm=tri,area_mm2=area,cap=caps,sign=labels,abs_field_lower=lb,subdivision_depth=depth,certified_leaf_count=leaves,whole_facet_inset_region=interior,**r)
    with (OUT/'actual-candidate-distances.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['positive_face_id','negative_face_id','triangle_distance_mm']);w.writerows(zip(r['pair_source'],r['pair_target'],r['pair_distance']))
    def population(mask):return dict(faceCount=int(mask.sum()),areaMm2=float(area[mask].sum()),faceIds=np.flatnonzero(mask).tolist())
    unknown=(labels==0)&~cap;complete=not unknown.any()
    w=witness_record(tri,r,best);d=w['distanceMm']
    exact=exact_projection_certificate(tri,r,d-DISTANCE_MARGIN)
    w['exactSegmentBoundaryEvents']=exact_segment_events(tri,w['sourcePointMm'],w['targetPointMm'])
    if secondary:secondary['exactSegmentBoundaryEvents']=exact_segment_events(tri,secondary['sourcePointMm'],secondary['targetPointMm'])
    boundary=cap_accounting(tri,cap,area,labels)
    dump(OUT/'exact-projection-certificate.json',exact);dump(OUT/'cap-boundary-accounting.json',boundary)
    # Since F is certified over actual triangles, this is an actual-mesh bound.
    analytic_mesh_bound=(float(lb[labels==1].min()+lb[labels==-1].min())/(2*np.sqrt(3)*K)) if complete else None
    if before!=sha(INPUT): raise RuntimeError('Input changed')
    toolchain=dict(python=sys.version,platform=platform.platform(),packages={p:importlib.metadata.version(p) for p in ('numpy','scipy','trimesh','rtree')})
    report=dict(schema='axi-opposite-sheet-separation/1.0',candidate=dict(path=str(INPUT),sha256Before=before,sha256After=sha(INPUT),unchanged=True),
        declarationSha256=sha(declaration),units='declared study mm, not physically calibrated',
        primaryMeasurand='minimum Euclidean separation of ALL certified positive and negative actual noncap surface triangles; not universal wall thickness',
        secondaryMeasurand='minimum Euclidean separation of both whole noncap triangle populations inside 1 mm inset box; boundary-straddling facets excluded whole',
        method=dict(searchRadiusMm=RADIUS,aabbPaddingMm=DISTANCE_MARGIN,triangleKernel='6 vertex-face + 9 edge-edge feature minima; opposite sign certificates exclude intersections',
            sourceQueries='Every positive noncap triangle; pair distances symmetric so negative source queries are redundant',
            omittedPairLowerBoundMm=RADIUS,fieldHessianBoundPerMm2=float(HESSIAN_BOUND),fieldEvaluationAllowance=FIELD_MARGIN,
            globalFieldLipschitzPerMm=float(2*np.sqrt(3)*K),maximumSubdivisionDepth=int(depth.max()),distanceScreeningAllowanceMm=DISTANCE_MARGIN,
            exactArithmeticCertificate=False),
        coverage=dict(totalFaces=n,totalAreaMm2=float(area.sum()),noncap=population(~cap),caps=population(cap),unclassified=population(unknown),
            positive=population(labels==1),negative=population(labels==-1),secondaryWholeFacetRegion=population(interior),secondaryExcludedNoncap=population(~cap&~interior),
            allNoncapTrianglePointsSignCertified=complete,allPositiveSourceQueriesComplete=True,allOppositeTargetTrianglesIndexed=True,
            positiveSourceQueryCount=len(primary),candidatePairCount=len(r['pair_source']),allPairsWithinRadiusIncluded=True,
            positiveSourcesWithNearestWithinRadius=int(np.sum(r['nearest'][primary]<=RADIUS)),positiveSourcesWithoutWitnessWithinRadius=int(np.sum(r['nearest'][primary]>RADIUS))),
        primary=dict(minimumWitness=w,numericalScreeningIntervalMm=[max(0,d-DISTANCE_MARGIN),d+DISTANCE_MARGIN] if d<=RADIUS else [RADIUS,None],
            unionMinimumSearchComplete=complete and d<=RADIUS,actualMeshFieldCertifiedSeparationLowerBoundMm=analytic_mesh_bound,
            exactRationalProjectionLowerCertificate=exact,
            upperWitnessMaterialChecksPass=w['windingCheck']['allExpected']),
        secondary=dict(minimumWitness=secondary,unionMinimumSearchComplete=complete and secondary is not None and secondary['distanceMm']<=RADIUS,
            numericalScreeningIntervalMm=[max(0,secondary['distanceMm']-DISTANCE_MARGIN),secondary['distanceMm']+DISTANCE_MARGIN] if secondary and secondary['distanceMm']<=RADIUS else [RADIUS,None]),
        capBoundaryAccounting=boundary,
        disposition=dict(internalOppositeSheetDiagnosticSupported=bool(complete and d<=RADIUS and w['windingCheck']['allExpected']),globalWallMinimumEstablished=False,
            wallAcceptanceEstablished=False,g2Approved=False,g3Authorized=False,feaRun=False,manufacturingRelease=False),
        elapsedSeconds=time.monotonic()-started,toolchain=toolchain,
        limitations=['Float64 numerical screening with conservative allowance, not exact arithmetic certification or traceable physical metrology.',
            'Opposite-field surface separation is not medial-axis thickness; excludes same-sheet fold contacts and cap-to-sheet/cap-to-cap distances.',
            'Material winding checks are deterministic witness samples, not a proof every candidate segment stays in material.',
            'Actual float32 binary STL evaluated without modification; no bounded deviation against intended continuous CAD or fabrication is established.',
            'Secondary inset excludes whole boundary-straddling facets; its exact included/excluded IDs and areas are supplied.',
            'No arbitrary minimum criterion is approved; controlled owner must judge a scoped internal-analysis criterion separately.'])
    dump(OUT/'assessment.json',report);dump(OUT/'toolchain.json',toolchain)
    # Compact entry point omits face-ID lists, which remain in full JSON and CSV.
    summary=dict(report);summary['coverage']={k:({x:y for x,y in v.items() if x!='faceIds'} if isinstance(v,dict) else v) for k,v in report['coverage'].items()}
    dump(OUT/'review-summary.json',summary)
    (OUT/'source').mkdir(exist_ok=True)
    for p in (Path(__file__),ROOT/'scripts/test_v04_wall_thickness.py'):shutil.copyfile(p,OUT/'source'/p.name)
    lines=['# Actual r2 opposite-sheet separation assessment','', '**Internal diagnostic only. No global wall acceptance, G2 approval or G3 authorization.**','',
        f'Unchanged actual STL SHA-256: `{before}`. Measurand and exclusions were predeclared in METHOD-PREDECLARATION.md before distance computation.','',
        '## Continuous surface coverage','',
        f'All {int((~cap).sum()):,} non-cap original triangles were adaptively sign-certified over every triangle point: positive {int((labels==1).sum()):,}, negative {int((labels==-1).sum()):,}, unclassified {int(unknown.sum()):,}. This is not a centroid-only coverage claim.',
        f'Caps excluded: {int(cap.sum()):,} triangles, {float(area[cap].sum()):.12g} mm². Full noncap area: {float(area[~cap].sum()):.12g} mm².',
        f'All {len(primary):,} positive source triangle AABBs queried against every negative target triangle: {len(r["pair_source"]):,} candidate pairs evaluated. Omitted pairs are farther than the predeclared {RADIUS:g} mm radius under the numerical screening policy.','',
        '## Bounded actual-mesh findings','',
        '| Domain | Minimum separation, mm | Screening interval, mm | Material witness check |','|---|---:|---|---|',
        f'| All noncap opposite sheets | {d:.12g} | {report["primary"]["numericalScreeningIntervalMm"]} | {w["windingCheck"]["allExpected"]} |',
        f'| Whole facets within 1 mm inset | {secondary["distanceMm"] if secondary else None} | {report["secondary"]["numericalScreeningIntervalMm"]} | {secondary["windingCheck"]["allExpected"] if secondary else None} |','',
        f'Independent field-sign/Lipschitz lower bound on actual noncap opposite sheets: {analytic_mesh_bound} mm. This uses certified actual-triangle field values, NOT the analytic-design level difference 0.7.','',
        f'Post-result numerical validation, independent of the acceptance floor: all {exact["candidatePairsChecked"]:,} candidate pairs have exact integer projection certificates for separation >= {exact["lowerBoundNumerator"]}/{exact["lowerBoundDenominator"]} = {exact["lowerBoundMm"]} mm; failed pairs: {exact["failedPairCount"]}. The integer axes are merely proposed from floating closest points: the inequality itself uses actual rational mesh coordinates and overflow-checked integers. Omitted pairs retain the 1 mm AABB bound, conditional on complete Rtree queries. This lower bound does not rely on the 1e-7 screening epsilon.','',
        f'Exact rational full-mesh segment-event check: open primary witness has no boundary intersection/touch = {w["exactSegmentBoundaryEvents"]["openSegmentHasNoBoundaryCrossingOrTouch"]}. Together with midpoint winding=1 this supports the entire open witness as material, not a pore jump.','',
        f'Primary witness: original face {w["sourceFaceId"]} at {w["sourcePointMm"]}, face {w["targetFaceId"]} at {w["targetPointMm"]}. Exact input triangle vertices and deterministic solid-angle point results are in assessment.json.',
        f'Secondary domain includes {int(interior.sum()):,} faces ({float(area[interior].sum()):.12g} mm²) and excludes {int((~cap&~interior).sum()):,} noncap boundary/straddling faces ({float(area[~cap&~interior].sum()):.12g} mm²). No region is silently discarded.','',
        f'Cap boundary accounting: {boundary["envelopeTouchNoncapFaceCount"]:,} noncap triangles touch an envelope plane ({boundary["envelopeTouchNoncapAreaMm2"]} mm²), and all are included/sign-certified in the primary search. {boundary["edgeAdjacentNoncapFaceCount"]:,} noncap faces share {boundary["capNoncapAttachmentEdgeCount"]:,} attachment edges with caps. All mesh edges have exactly two incident faces. Cap whole-area independent material certification remains UNRESOLVED for all {int(cap.sum()):,} caps ({float(area[cap].sum())} mm²); topological attachment is not substituted for that check. Exact IDs are in cap-boundary-accounting.json.','',
        '## Interpretation and decision','',
        'The bounded union-surface result closes continuous triangle-point coverage for this specific opposite-sheet separation measurand. Its lower bound also bounds any material-spanning straight segment whose endpoints lie on opposite labeled noncap sheets. It does not close global thickness, cap transitions, same-sheet near contacts, representation fidelity, physical scale or manufacturing requirements. Material-side samples validate only the recorded witnesses.','',
        'No threshold is selected here. The parent controlled-criteria owner may judge this scoped internal diagnostic; whole-part wall acceptance cannot be inferred. Independent refinement remains separate and cannot transfer analytic-design bounds to this binary mesh.','',
        '## Files and limitations','',
        'actual-facet-coverage.csv/npz preserve every original face ID and coordinate, excluded population and sign bound. actual-candidate-distances.csv includes every evaluated pair. assessment.json gives complete coverage IDs, witnesses, material checks and numerical policy; review-summary.json is compact. Synthetic calibration is separate.','']+['- '+s for s in report['limitations']]
    (OUT/'README.md').write_text('\n'.join(lines)+'\n')
    print(json.dumps(dict(elapsedSeconds=report['elapsedSeconds'],primary=report['primary'],secondary=report['secondary'],disposition=report['disposition']),indent=2),flush=True)
    return report


def manifest():
    sums=[f'{sha(p)}  {p.relative_to(OUT)}' for p in sorted(OUT.rglob('*')) if p.is_file() and p.name!='SHA256SUMS.txt']
    (OUT/'SHA256SUMS.txt').write_text('\n'.join(sums)+'\n')


if __name__=='__main__':
    argparse.ArgumentParser(description=__doc__).parse_args()
    run();manifest()
