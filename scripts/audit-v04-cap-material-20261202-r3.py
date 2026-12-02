#!/usr/bin/env python3
"""Actual-r2 cap material evidence; no mesh repair or engineering gate approval."""
from __future__ import annotations
import argparse, csv, hashlib, importlib.metadata, json, math, platform, shutil, sys, tempfile, time
from collections import defaultdict
from fractions import Fraction as Q
from pathlib import Path
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
BASE=Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2')
INPUT=BASE/'geometry/axi_lattice_coupon_v0.4-reconstructed-study-20261202-r2.stl'
PARENT=BASE/'geometry/02-retained-before-exact-envelope.stl'
SHA='d22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe'
OUT=Path('/home/ubuntu/exports/axi-g2-cap-fidelity-20261202-r3/caps')
RECEIPT=Path('/home/ubuntu/exports/axi-g2-review-20261202/candidate-evidence/review/v04-topology-receipt.json')
DT=np.dtype([('normal','<f4',(3,)),('vertices','<f4',(3,3)),('attr','<u2')])

def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def dump(p,o): Path(p).write_text(json.dumps(o,indent=2,allow_nan=False)+'\n')
def load(p):
    b=Path(p).read_bytes(); n=int.from_bytes(b[80:84],'little')
    if len(b)!=84+50*n: raise ValueError('Binary STL layout mismatch')
    t=np.frombuffer(b,dtype=DT,offset=84,count=n)['vertices'].astype(float)
    if not np.all(t*4==np.rint(t*4)): raise ValueError('Exact quarter grid required')
    return t,np.rint(t*4).astype(np.int64)
def cross(a,b): return a[0]*b[1]-a[1]*b[0]
def orient(a,b,c): return cross((b[0]-a[0],b[1]-a[1]),(c[0]-a[0],c[1]-a[1]))
def clip_segment(a,b,hi):
    lo=Q(0); up=Q(1)
    for j in range(2):
        d=b[j]-a[j]
        if d==0:
            if not 0<=a[j]<=hi[j]: return None
        else:
            x=Q(-a[j],d); y=Q(hi[j]-a[j],d)
            lo=max(lo,min(x,y)); up=min(up,max(x,y))
    if lo>=up:return None
    p=tuple(a[j]+lo*(b[j]-a[j]) for j in range(2));q=tuple(a[j]+up*(b[j]-a[j]) for j in range(2))
    if any(p[j]==q[j] and p[j] in (0,hi[j]) for j in range(2)):return None
    return p,q

def normalized_chain(segments,hi):
    """Exact rational line grouping + interval sweep; all collinear subdivisions cancel."""
    lines=defaultdict(lambda:defaultdict(int)); clipped=0
    for a,b in segments:
        s=clip_segment(a,b,hi)
        if s is None: continue
        a,b=s; A=b[1]-a[1];B=a[0]-b[0];C=-(A*a[0]+B*a[1]); den=math.lcm(A.denominator,B.denominator,C.denominator)
        vals=[int(z*den) for z in (A,B,C)];g=math.gcd(*vals);vals=[z//g for z in vals]
        if next(z for z in vals if z)!=abs(next(z for z in vals if z)):vals=[-z for z in vals]
        key=tuple(vals);j=0 if a[0]!=b[0] else 1;x=a[j];y=b[j];sg=1 if y>x else -1
        lines[key][min(x,y)]+=sg;lines[key][max(x,y)]-=sg;clipped+=1
    result=[]
    for line,events in sorted(lines.items()):
        level=0;prev=None
        for x,delta in sorted(events.items()):
            if prev is not None and x>prev and level: result.append((line,str(prev),str(x),level))
            level+=delta;prev=x
        if level: raise AssertionError('Unbalanced line events')
    # Coalesce equal adjacent intervals so redundant subdivision points do not alter identity.
    merged=[]
    for row in result:
        if merged and merged[-1][0]==row[0] and merged[-1][2]==row[1] and merged[-1][3]==row[3]:
            merged[-1]=(row[0],merged[-1][1],row[2],row[3])
        else:merged.append(row)
    return merged,clipped

def section_segments(v,axis,value,inward):
    """One-sided section at value+0*inward, with standard positive-axis orientation."""
    axes=[(axis+1)%3,(axis+2)%3];d=v[:,:,axis]-value
    ids=np.flatnonzero((d.min(1)<=0)&(d.max(1)>=0)); result=[];edge=0;points=0
    for i in ids:
        t=v[i];z=d[i];zero=np.flatnonzero(z==0)
        if len(zero)==3: raise ValueError('Coplanar precursor triangle: unsupported one-sided ambiguity')
        if len(zero)==2:
            third=next(j for j in range(3) if z[j]!=0)
            if z[third]*inward<0:continue
            pp=[tuple(Q(int(x)) for x in t[j,axes]) for j in zero];edge+=1
        else:
            pp=[]
            for j in range(3):
                k=(j+1)%3
                if z[j]==0:pp.append(tuple(Q(int(x)) for x in t[j,axes]))
                if z[j]*z[k]<0:
                    u=Q(int(-z[j]),int(z[k]-z[j]));pp.append(tuple(Q(int(t[j,a]))+u*int(t[k,a]-t[j,a]) for a in axes))
            pp=list(dict.fromkeys(pp))
            if len(pp)<2:points+=1;continue
        if len(pp)!=2:raise AssertionError('Section not segment')
        n=np.cross(t[1]-t[0],t[2]-t[0]);k=np.zeros(3,dtype=np.int64);k[axis]=1;tan=np.cross(k,n)[axes]
        a,b=pp
        if sum((b[j]-a[j])*int(tan[j]) for j in range(2))<0:a,b=b,a
        result.append((a,b))
    return result,dict(trianglesTouchingPlane=len(ids),oneSidedCoplanarEdgesIncluded=edge,pointOnlyEvents=points,rawSegments=len(result))

def cap_segments(v,axis,sgn):
    axes=[(axis+1)%3,(axis+2)%3];out=[]
    for t in v:
        p=[tuple(Q(int(x)) for x in row[axes]) for row in t]
        for j in range(3):out.append((p[j],p[(j+1)%3]) if sgn>0 else (p[(j+1)%3],p[j]))
    return out

def exact_ray_winding(v,p):
    """Exact signed ray count. Ambiguous edge/vertex or point-on-surface events rejected."""
    den=math.lcm(*(x.denominator for x in p));a=np.array([int(x*den) for x in p],dtype=np.int64)
    # Dataset bounds and ray vectors imply all intermediate triple products < 2^63.
    if max(np.max(np.abs(v))*den,np.max(np.abs(a)))>100000:raise OverflowError('Ray integer bound unsupported')
    B=int(max(np.max(np.abs(v))*den,np.max(np.abs(a))));product_bound=max(48*B**3,48*53*B**2)
    if product_bound>=np.iinfo(np.int64).max:raise OverflowError('Ray triple product bound exceeds int64')
    V=v*den;e1=V[:,1]-V[:,0];e2=V[:,2]-V[:,0];s=a-V[:,0];q=np.cross(s,e1)
    for direction in ([11,17,23],[29,13,7],[19,31,43],[37,41,53]):
        direction=np.array(direction,dtype=np.int64);h=np.cross(direction,e2);det=np.einsum('ij,ij->i',e1,h)
        u=np.einsum('ij,ij->i',s,h);vv=q@direction;tt=np.einsum('ij,ij->i',e2,q);sg=np.where(det<0,-1,1)
        D=det*sg;U=u*sg;W=vv*sg;T=tt*sg
        hits=(D>0)&(U>=0)&(W>=0)&(U+W<=D)&(T>=0)
        ambiguous=hits&((T==0)|(U==0)|(W==0)|(U+W==D))
        # A ray lying in a triangle plane is conservatively rejected even if disjoint.
        cop=(det==0)&(np.einsum('ij,ij->i',np.cross(e1,e2),s)==0)
        if ambiguous.any() or cop.any():continue
        ids=np.flatnonzero(hits); winding=int(np.sum(-sg[ids]))
        return dict(supported=True,winding=winding,rayDirection=direction.tolist(),strictCrossings=len(ids),arithmetic='int64 exact signed crossings; conservative coordinate bound <=100000 and direction <=53',pointQuarterUnits=[str(x) for x in p],maximumAbsoluteIntegerProductBound=product_bound,int64OverflowExcluded=True)
    return dict(supported=False,reason='All deterministic rays ambiguous')

def planar_winding(v,axis,p):
    axes=[(axis+1)%3,(axis+2)%3];den=math.lcm(*(x.denominator for x in p));point=np.array([int(p[a]*den) for a in axes],dtype=np.int64)
    t=v[:,:,axes]*den;d=t-point
    z=np.stack([d[:,j,0]*d[:,(j+1)%3,1]-d[:,j,1]*d[:,(j+1)%3,0] for j in range(3)],axis=1)
    inside=np.all(z>0,axis=1)|np.all(z<0,axis=1);boundary=(np.all(z>=0,axis=1)|np.all(z<=0,axis=1))&np.any(z==0,axis=1)
    if boundary.any():return None
    n=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])[:,axis]
    return int(np.sum(np.sign(n[inside])))

def seed_certificate(parent,caps,axis,sgn):
    attempts=[]
    for i in range(min(10,len(caps))):
        for weights in ((2,3,2),(3,5,3),(2,5,6)):
            p=[sum(Q(int(caps[i,j,a])*weights[j],sum(weights)) for j in range(3)) for a in range(3)]
            cw=planar_winding(caps,axis,p)
            if cw is None:continue
            rw=exact_ray_winding(parent,p);attempts.append(dict(capLocalFace=i,capWinding=cw*sgn,parentRay=rw))
            if rw['supported']:
                return dict(equal=cw*sgn==rw['winding'],seed=attempts[-1],attemptCount=len(attempts))
    return dict(equal=False,reason='No unambiguous seed',attempts=attempts)

def edges_and_transition(v,cap_plane):
    verts,inv=np.unique(v.reshape(-1,3),axis=0,return_inverse=True);f=inv.reshape(-1,3)
    directed=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);fid=np.tile(np.arange(len(f)),3)
    unique,inverse,count=np.unique(np.sort(directed,axis=1),axis=0,return_inverse=True,return_counts=True)
    order=np.argsort(inverse,kind='stable');pairs=fid[order].reshape(-1,2) if np.all(count==2) else None
    sign=np.where(directed[:,0]<directed[:,1],1,-1);sums=np.bincount(inverse,weights=sign)
    result=dict(allEdgesTwoIncidentFaces=bool(np.all(count==2)),inconsistentDirectedEdgeCount=int(np.count_nonzero(sums)),edgeCount=len(count))
    if pairs is None:return result,[],[]
    cap=cap_plane>=0;mask=cap[pairs[:,0]]!=cap[pairs[:,1]];ids=np.flatnonzero(mask);records=[]
    normals=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]);norm=np.linalg.norm(normals,axis=1)
    for eid in ids:
        a,b=map(int,pairs[eid]);c=a if cap[a] else b;s=b if cap[a] else a;plane=int(cap_plane[c]);ax=plane//2;inward=1 if plane%2==0 else -1;val=(0,[200,200,100][ax])[plane%2]
        third=[x for x in v[s] if x[ax]!=val];height=min((int(x[ax]-val)*inward for x in third),default=0)
        dot=float(np.dot(normals[c],normals[s])/(norm[c]*norm[s]));angle=math.pi-math.acos(np.clip(dot,-1,1))
        records.append(dict(edgeId=int(eid),capFaceId=c,noncapFaceId=s,plane=plane,edgeEndpointsQuarterUnits=verts[unique[eid]].tolist(),thirdVertexInwardHeightMm=height/4,interiorNormalSectionAngleDegrees=math.degrees(angle),normalDot=dot))
    sideids=np.unique([r['noncapFaceId'] for r in records]).tolist();result.update(attachmentEdges=len(records),allAttachmentSideThirdVerticesStrictlyInward=all(r['thirdVertexInwardHeightMm']>0 for r in records),transitionNoncapFaceCount=len(sideids))
    return result,records,sideids

def write_stl(path,tri):
    r=np.zeros(len(tri),dtype=DT);r['vertices']=tri;r['normal']=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);Path(path).write_bytes(b'CAP ONLY ORIGINAL FACES; OPEN SUBSET; NOT REPAIRED'.ljust(80,b' ')+len(tri).to_bytes(4,'little')+r.tobytes())

def run(out=OUT):
    start=time.monotonic();deadline=start+480;out=Path(out)
    if not out.exists():out.mkdir(parents=True)
    existing=list(out.iterdir())
    if not (out/'METHOD-PREDECLARATION.md').is_file() or any(p.name not in ('METHOD-PREDECLARATION.md','calibration') for p in existing):raise FileExistsError('Candidate output must contain only predeclaration and optional preserved calibration')
    if sha(INPUT)!=SHA:raise ValueError('Actual r2 SHA mismatch')
    manifest=json.loads((BASE/'MANIFEST.json').read_text());parent_sha=manifest['artifacts']['retainedPreClip']['sha256']
    if sha(PARENT)!=parent_sha:raise ValueError('Retained precursor hash mismatch')
    t,v=load(INPUT);pt,pv=load(PARENT);cp=np.full(len(t),-1,np.int8);planes=[]
    for ax,h in enumerate((200,200,100)):
        for side,val in enumerate((0,h)):
            ids=np.flatnonzero(np.all(v[:,:,ax]==val,axis=1));cp[ids]=ax*2+side
    capids=np.flatnonzero(cp>=0);normals=np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0]);areas=np.linalg.norm(normals,axis=1)/32
    certdir=out/'exact-plane-certificates';certdir.mkdir()
    for ax,h in enumerate((200,200,100)):
        for side,val in enumerate((0,h)):
            if time.monotonic()>deadline:raise TimeoutError('Eight minute deadline')
            label='xyz'[ax]+('min','max')[side];sgn=(-1,1)[side];ids=np.flatnonzero(cp==ax*2+side);cv=v[ids];axes=[(ax+1)%3,(ax+2)%3];hi=[[200,200,100][a] for a in axes]
            seg,counts=section_segments(pv,ax,val,-sgn);pc,cn=normalized_chain(seg,hi);cc,nn=normalized_chain(cap_segments(cv,ax,sgn),hi)
            seed=seed_certificate(pv,cv,ax,sgn);equal=pc==cc
            area=Q(int(np.abs(normals[ids,ax]).sum()),32)
            cert=dict(plane=label,axis=ax,coordinateMm=val/4,originalFaceIds=ids.tolist(),faceCount=len(ids),areaExactMm2=str(area),areaMm2=float(area),precursorSection=counts,precursorClippedSegmentCount=cn,capClippedEdgeCount=nn,chainEqual=equal,canonicalPrecursorChain=pc,canonicalCapChain=cc,seed=seed,allCapNormalsOutward=bool(np.all(normals[ids,ax]*sgn>0)),continuousAreaEqualityConditional=bool(equal and seed['equal']),arithmetic='Exact Fraction rational clipping, primitive integer line equations and rational interval sweep; no Shapely tolerance',boundaryScope='open face rectangle; rectangle boundary chains omitted on both sides, constant fixed by exact winding seed',theorem='Equal oriented boundary 1-chains imply winding functions differ by a constant on the connected rectangle; strict ray seed fixes that constant. Area statements include boundaries up to zero planar measure.')
            dump(certdir/(label+'.json'),cert);planes.append({k:z for k,z in cert.items() if k not in ('canonicalPrecursorChain','canonicalCapChain','originalFaceIds')});print(label,len(ids),float(area),'chain',equal,'seed',seed.get('equal'),flush=True)
    topo,attach,sideids=edges_and_transition(v,cp);dump(out/'attachment-transition.json',dict(topology=topo,attachments=attach,transitionNoncapFaceIds=sideids,finiteNoncapExclusions=[]))
    write_stl(out/'caps-only-original-faces.stl',t[capids]);np.savez_compressed(out/'cap-faces-original-ids.npz',original_face_id=capids,triangles_mm=t[capids],quarter_grid_vertices=v[capids],plane=cp[capids],area_mm2=areas[capids],transition_noncap_face_id=np.array(sideids,dtype=np.int64))
    with (out/'cap-faces-original-ids.csv').open('w',newline='') as f:
        w=csv.writer(f);w.writerow(['original_face_id','plane','area_mm2','oriented_normal_quarter_units_squared','full_area_chain_conditional_coverage'])
        for i in capids:w.writerow([i,planes[int(cp[i])]['plane'],areas[i],normals[i].tolist(),planes[int(cp[i])]['continuousAreaEqualityConditional']])
    # Diagnostic samples strictly separate from continuous certificates; exact ray winding at offsets.
    samples=[]
    for plane in range(6):
        ids=np.flatnonzero(cp==plane);ax=plane//2;sgn=(-1,1)[plane%2]
        for i in ids[np.linspace(0,len(ids)-1,min(3,len(ids)),dtype=int)]:
            p=[sum(Q(int(v[i,j,a])*(2,3,2)[j],7) for j in range(3)) for a in range(3)]
            for label,delta in [('inward',-sgn*Q(1,64)),('outward',sgn*Q(1,64))]:
                q=p.copy();q[ax]+=delta;rw=exact_ray_winding(v,q);samples.append(dict(originalFaceId=int(i),position=label,offsetMm='1/256',pointMm=[str(x/4) for x in q],ray=rw))
    dump(out/'material-side-samples-DIAGNOSTIC-ONLY.json',dict(samples=samples,notContinuousCoverage=True,finiteOffsetNotUniformThickness=True))
    receipt=json.loads(RECEIPT.read_text());prereq=receipt['input']['sha256']==SHA and receipt['selfIntersections']['status']=='measured' and not receipt['selfIntersections']['intersects'] and receipt['selfIntersections']['searchComplete']
    allarea=all(p['continuousAreaEqualityConditional'] and p['allCapNormalsOutward'] for p in planes);area=sum(Q(p['areaExactMm2']) for p in planes)
    angles=[r['interiorNormalSectionAngleDegrees'] for r in attach];heights=[r['thirdVertexInwardHeightMm'] for r in attach]
    bindings={str(p):sha(p) for p in (INPUT,PARENT,BASE/'MANIFEST.json',BASE/'source/reconstruct-v04-study-20261202.py',ROOT/'engineering/internal-feature-acceptance-criterion-20261202-v1.json',ROOT/'engineering/g2-followup-disposition-20261202.json',RECEIPT,Path(__file__),ROOT/'scripts/test_v04_cap_material_r3.py',out/'METHOD-PREDECLARATION.md')}
    report=dict(schema='axi-r2-cap-material/3.0',classification='INTERNAL_NUMERICAL_STUDY_ONLY',candidateSha256=SHA,parentSha256=parent_sha,inputBindings=bindings,coverage=dict(capFaces=len(capids),capAreaExactMm2=str(area),capAreaMm2=float(area),continuousConditionalCoveredFaces=sum(p['faceCount'] for p in planes if p['continuousAreaEqualityConditional']),continuousConditionalCoveredAreaMm2=sum(p['areaMm2'] for p in planes if p['continuousAreaEqualityConditional']),uncoveredCapFaceIds=[int(i) for i in capids if not planes[int(cp[i])]['continuousAreaEqualityConditional']],finiteNoncapExclusions=[],transitionNoncapFaces=len(sideids),transitionNoncapAreaMm2=float(areas[sideids].sum())),planes=planes,attachment=topo,transition=dict(interiorNormalSectionAngleDegreesRange=[min(angles),max(angles)],thirdVertexInwardHeightMmRange=[min(heights),max(heights)],sharedCurveDistanceInfimumMm=0,uniformCapToSideThicknessLowerBoundClaimed=False,interpretation='Trim-curve wedge limit is zero. The finite adjacent noncap facets remain in accepted opposite-sheet population. No finite zone is excluded or assigned a new 0.05 mm cap/side floor.'),prerequisites=dict(acceptedR2ReceiptBindingVerified=prereq,receiptIsFloatingScreeningNotExactGlobalEmbeddingProof=True,parentEmbeddedClosedPolyhedronAssumed='Precursor closed coherent retained marching-cubes surface; no completed independent precursor self-intersection receipt located. Chain equality itself is exact and does not assume precursor embedding; interpreting its winding as physical material requires embedding/oriented-solid prerequisite.',globalR2Embedding='Accepted exact-hash r2 topology/nonselfintersection screening is retained at documented tolerances; not recomputed or strengthened.'),disposition=dict(capFullAreaChainCertificate=allarea,capClosedAttachment=topo['allEdgesTwoIncidentFaces'] and topo['inconsistentDirectedEdgeCount']==0,infinitesimalMaterialSideConditional=allarea and prereq and topo['allAttachmentSideThirdVerticesStrictlyInward'],capRegionNumericalCriterion='CONDITIONALLY_SUPPORTED' if allarea and prereq else 'INCONCLUSIVE',unconditionalExactGlobalMaterialCertification=False,wholeCandidateFeatureAcceptanceEstablished=False,g2Approved=False,g3Authorized=False,solverMayStart=False,manufacturingRelease=False,externalRelease=False,registeredReviewer=False),unknowns=['Independent precursor global embedding/self-intersection proof was not established; no analytic-field or intended-CAD fidelity is inferred.','R2 global embedded/outward boundary prerequisite uses accepted floating screening receipt, not exact arithmetic certification.','Uniform finite inward wall thickness on caps is not established and is not the cap-region criterion.','Authorized geometric fidelity tolerance/uniform representation bound and qualified human engineering review remain unresolved.'],inputsUnchanged=sha(INPUT)==SHA and sha(PARENT)==parent_sha,elapsedSeconds=time.monotonic()-start,toolchain=dict(python=sys.version,platform=platform.platform(),numpy=importlib.metadata.version('numpy')))
    dump(out/'assessment.json',report)
    lines=['# Actual r2 full-area cap material evidence','', '**Internal numerical evidence, not professional certification or G2 approval.**','',f"Candidate SHA-256 `{SHA}`; retained precursor `{parent_sha}`. Inputs unchanged: {report['inputsUnchanged']}.",'','## Regional results','', '| Plane | Original facets | Exact area mm² | Exact chain equality | Exact winding seed |','|---|---:|---:|---|---|']
    lines += [f"| {p['plane']} | {p['faceCount']} | {p['areaExactMm2']} | {p['chainEqual']} | {p['seed']['equal']} |" for p in planes]
    lines += ['',f"All {len(capids):,} original caps, exact area **{area} = {float(area)} mm²**, are accounted. Continuous conditional covered area: {report['coverage']['continuousConditionalCoveredAreaMm2']} mm². Uncovered cap face IDs: {report['coverage']['uncoveredCapFaceIds']}.",'','## What is proved and what remains conditional','', 'Every projected cap triangle contributes its exact directed edges. All retained-precursor triangle/plane intersections are constructed rationally with a one-sided rule for plane-coincident edges. Rational rectangle clipping and collinear interval sweeps compare the complete chains, not samples or floating polygon overlays. Equal chains and an independent exact ray winding seed fix the winding difference everywhere in the open rectangle, preserving voids and holes. These are exact arithmetic subcertificates on quarter-grid input coordinates. All cap normals point outward. Full continuous cap relative-interior coverage is a topological consequence, not a claim that centroid samples cover area. Boundary curves have zero planar area and are separately attached/accounted.','',f"All mesh edges have two incident faces: {topo['allEdgesTwoIncidentFaces']}; inconsistent directed edges: {topo['inconsistentDirectedEdgeCount']}. Cap/noncap attachment edges: {topo['attachmentEdges']}; all side third vertices point inward: {topo['allAttachmentSideThirdVerticesStrictlyInward']}. Transition noncap area {report['coverage']['transitionNoncapAreaMm2']} mm² on {len(sideids)} original facets remains included in the previously accepted noncap study.",'',f"Incident normal-section interior angles range {min(angles)}–{max(angles)} degrees; inward third-vertex heights {min(heights)}–{max(heights)} mm. This is an attachment/taper diagnostic, not finite thickness. Cap-to-side distance tends to zero at trim curves; the approved 0.05 mm opposite-sheet floor is inapplicable to that distance. No finite boundary neighborhood is silently excluded.",'', 'Given an embedded, closed, outward-oriented r2 boundary, its complete cap relative interiors have infinitesimal inward material and outward void. The accepted r2 receipt supplies scoped floating topology/nonselfintersection screening, NOT exact global embedding. The parent section certificate binds material to the actual retained precursor winding, not an analytic gyroid. Independent precursor embedding is explicitly unverified; do not turn this exact chain result into an unconditional end-to-end certified solid claim.','', '## Diagnostic samples','',f"{len(samples)} exact-ray point classifications at inward/outward 1/256 mm offsets are in the separate DIAGNOSTIC-ONLY file. They are not used to prove full-area coverage or a uniform finite inward allowance.",'','## Decision and prerequisites','',f"Cap-region numerical criterion: **{report['disposition']['capRegionNumericalCriterion']}**. Full cap-area exact chain certificate: {allarea}. Actual registered reviewers must judge whether the accepted r2 topology prerequisite and the disclosed precursor winding interpretation suffice for the approved internal cap scope. No G2 or whole-candidate feature approval is granted. Geometric fidelity and qualified human review remain unresolved.",'']+['- '+x for x in report['unknowns']]+['','## Artifacts','', 'The cap-only STL is an open subset of original faces, not a closed replacement part. CSV/NPZ preserve original IDs and coordinates. Exact-plane JSON contains both canonical chains and seed arithmetic. Attachment JSON preserves every transition edge and side facet. Input bindings and software identity are in assessment.json. Source and calibration controls accompany the packet.']
    (out/'README.md').write_text('\n'.join(lines)+'\n');(out/'source').mkdir()
    for p in (Path(__file__),ROOT/'scripts/test_v04_cap_material_r3.py'):shutil.copyfile(p,out/'source'/p.name)
    return report

def make_manifest(out):
    (out/'SHA256SUMS.txt').write_text(''.join(f'{sha(p)}  {p.relative_to(out)}\n' for p in sorted(out.rglob('*')) if p.is_file() and p.name!='SHA256SUMS.txt'))

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out-dir',type=Path,default=OUT);args=ap.parse_args();r=run(args.out_dir);make_manifest(args.out_dir);print(json.dumps(dict(coverage=r['coverage'],disposition=r['disposition'],elapsedSeconds=r['elapsedSeconds']),indent=2))
if __name__=='__main__':main()
