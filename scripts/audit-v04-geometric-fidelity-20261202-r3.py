#!/usr/bin/env python3
"""Read-only, full-facet geometric fidelity audit. No gate or tolerance approval."""
from __future__ import annotations
import argparse
import hashlib
import importlib.metadata
import json
import math
from pathlib import Path
import sys
import tempfile
import time
import numpy as np

REPO = Path('/home/ubuntu/hive-cc-recovery')
STUDY = Path('/home/ubuntu/exports/axi-g2-closure-20261202/refinement')
OUT = Path('/home/ubuntu/exports/axi-g2-cap-fidelity-20261202-r3/fidelity')
ENVELOPE = np.array([50., 50., 25.])
MESHES = [
 ('r2', Path('/home/ubuntu/exports/axi-lattice-reconstruction-20261202/v0.4-reconstructed-study-20261202-r2/geometry/axi_lattice_coupon_v0.4-reconstructed-study-20261202-r2.stl'), 'd22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe'),
 ('h0.5', STUDY/'continuous-h0.5mm/continuous-absF-035.stl', '5e4fc16003574682a22b2b1af52fdab61120022cb7772c2ee3ef84aedca393f3'),
 ('h0.25', STUDY/'continuous-h0.25mm/continuous-absF-035.stl', '105b3b1f35cd290f51a85dfe535f36d43a7ba316abf4077b968d84e51279870e'),
 ('h0.125', STUDY/'continuous-h0.125mm/continuous-absF-035.stl', 'd8dbf1652893d52a10d6437fb666bd8cae8a61d9918de1de924d82c586b2eeff')]
REVIEW_ROOT = Path('/home/ubuntu/exports/axi-g2-closure-20261202')
SLABS = [('central0.5',0.,.5), ('central0.75',0.,.75), ('central1.0',0.,1.), ('signed0.05to0.65',.05,.65)]
STL_DTYPE=np.dtype([('normal','<f4',(3,)),('v','<f4',(3,3)),('attr','<u2')])
RAW_DTYPE=np.dtype([('region','i1'),('side','i1'),('diameter2','f8'),('originalResidualUpper','f8'),('subdividedResidualUpper','f8'),('fieldLower','f8'),('fieldUpper','f8'),('capExcessUpper','f8')])

def down(x): return np.nextafter(x, -np.inf)
def up(x): return np.nextafter(x, np.inf)
def exact(x):
    a=np.asarray(x,dtype=np.float64); return a,a

def add(a,b): return down(a[0]+b[0]), up(a[1]+b[1])
def neg(a): return -a[1],-a[0]
def sub(a,b): return add(a,neg(b))
def mul(a,b):
    p=[a[i]*b[j] for i,j in ((0,0),(0,1),(1,0),(1,1))]
    return down(np.minimum.reduce(p)),up(np.maximum.reduce(p))
def div_positive(a,b):
    if np.any(np.asarray(b[0])<=0): raise ValueError('Positive divisor required')
    return mul(a,(down(1/b[1]),up(1/b[0])))
def square(a):
    lo=np.where((a[0]<=0)&(a[1]>=0),0.,np.minimum(a[0]*a[0],a[1]*a[1]))
    return np.maximum(0.,down(lo)),up(np.maximum(a[0]*a[0],a[1]*a[1]))
def coeff(n,sign=1):
    v=sign/math.factorial(n); return down(v),up(v)
def pi_interval(): return down(np.float64(np.pi)),up(np.float64(np.pi))
def constants(period=10.):
    k=div_positive(mul(exact(2.),pi_interval()),exact(period))
    H=mul(exact(4.),square(k))[1]
    L=mul((down(np.sqrt(12.)),up(np.sqrt(12.))),k)[1]
    return k,H,L

def trig_intervals(points,period=10.):
    """Taylor, not libm: argument reduced by exact period quarter for defaults."""
    p=np.asarray(points,dtype=np.float64)
    n=np.rint(p/(period/4.))
    quarter=div_positive(exact(period),exact(4.))
    r=sub(exact(p),mul(exact(n),quarter))
    t=mul(r,constants(period)[0]); mag=np.maximum(abs(t[0]),abs(t[1]))
    if np.any(mag>.8): raise ValueError('Argument reduction not certified')
    t2=square(t)
    s=coeff(17,1)
    for j in range(7,-1,-1): s=add(mul(s,t2),coeff(2*j+1,(-1)**j))
    s=mul(s,t)
    c=coeff(18,-1)
    for j in range(8,-1,-1): c=add(mul(c,t2),coeff(2*j,(-1)**j))
    # Worst-case <=.8; upward intermediate products, outward coeff enclosure.
    sr=exact(.8)
    cr=exact(.8)
    for _ in range(18): sr=mul(sr,exact(.8))
    for _ in range(19): cr=mul(cr,exact(.8))
    sr=mul(sr,coeff(19))[1]; cr=mul(cr,coeff(20))[1]
    s=(down(s[0]-sr),up(s[1]+sr)); c=(down(c[0]-cr),up(c[1]+cr))
    q=n.astype(np.int64)%4
    sl=np.choose(q,[s[0],c[0],-s[1],-c[1]])
    su=np.choose(q,[s[1],c[1],-s[0],-c[0]])
    cl=np.choose(q,[c[0],-s[1],-c[1],s[0]])
    cu=np.choose(q,[c[1],-s[0],-c[0],s[1]])
    return (sl,su),(cl,cu)

def field_gradient(points,period=10.,need_grad=True):
    s,c=trig_intervals(points,period)
    sx=[(s[0][...,i],s[1][...,i]) for i in range(3)]
    cx=[(c[0][...,i],c[1][...,i]) for i in range(3)]
    f=add(add(mul(sx[0],cx[1]),mul(sx[1],cx[2])),mul(sx[2],cx[0]))
    if not need_grad:return f
    k=constants(period)[0]
    g=[mul(sub(mul(cx[0],cx[1]),mul(sx[2],sx[0])),k),
       mul(sub(mul(cx[1],cx[2]),mul(sx[0],sx[1])),k),
       mul(sub(mul(cx[2],cx[0]),mul(sx[1],sx[2])),k)]
    return f,g

def norm_lower(g,free):
    total=exact(np.zeros_like(g[0][0]))
    for i in free: total=add(total,square(g[i]))
    return np.maximum(0.,down(np.sqrt(np.maximum(0.,total[0]))))

def sha(path):
    h=hashlib.sha256()
    with Path(path).open('rb') as f:
        for x in iter(lambda:f.read(2**20),b''):h.update(x)
    return h.hexdigest()
def dump(path,x):Path(path).write_text(json.dumps(x,indent=2,allow_nan=False)+'\n')

def reserve_output(path):
    path=Path(path)
    path.mkdir(parents=True,exist_ok=False)
    return path

def triangle_enclosure(t,period=10.):
    f=field_gradient(t,period,False)
    d2=np.zeros(len(t))
    for i,j in ((0,1),(1,2),(2,0)):
        z=square(sub(exact(t[:,i]),exact(t[:,j])))
        e=up(up(z[1][:,0]+z[1][:,1])+z[1][:,2]);d2=np.maximum(d2,e)
    rem=div_positive(mul(exact(constants(period)[1]),exact(d2)),exact(6.))[1]
    return (down(np.min(f[0],axis=1)-rem),up(np.max(f[1],axis=1)+rem)),f,d2

def signed_residual(fi,side):
    a=(down(.35),up(.35))
    target=(np.where(side>0,a[0],-a[1]),np.where(side>0,a[1],-a[0]))
    r=sub(fi,target)
    return up(np.maximum(abs(r[0]),abs(r[1])))

def audit_triangles(t,period=10.):
    fi,f,d2=triangle_enclosure(t,period)
    plus=signed_residual(fi,np.ones(len(t)));minus=signed_residual(fi,-np.ones(len(t)))
    side=np.where(plus<=minus,1,-1).astype(np.int8)
    original=np.minimum(plus,minus)
    mid=(t+np.roll(t,-1,axis=1))/2.  # dyadic exact for binary32 coordinates in supplied range
    children=[np.stack([t[:,0],mid[:,0],mid[:,2]],axis=1),
              np.stack([mid[:,0],t[:,1],mid[:,1]],axis=1),
              np.stack([mid[:,2],mid[:,1],t[:,2]],axis=1),mid]
    lo=np.full(len(t),np.inf);hi=np.full(len(t),-np.inf)
    for child in children:
        cf,_,_=triangle_enclosure(child,period)
        lo=np.minimum(lo,cf[0]);hi=np.maximum(hi,cf[1])
    r=signed_residual((lo,hi),side)
    return {'side':side,'diameter2':d2,'originalResidualUpper':original,
            'subdividedResidualUpper':r,'fieldLower':lo,'fieldUpper':hi},f

def slab_membership(fi,lo,hi):
    return ((fi[1]>=lo)&(fi[0]<=hi))|((fi[1]>=-hi)&(fi[0]<=-lo))

def certify_stratum(n,free,fixed,slabs=SLABS,period=10.,raw_path=None):
    """Closed boxes cover all free coordinates; Lipschitz enclosures close gaps."""
    _,H,L=constants(period)
    step=period/n
    rad=up(np.sqrt(len(free))*step/2.)
    # sqrt computation rounded outward; step exact for tested dyadic divisions.
    rad=mul((down(np.sqrt(len(free))),up(np.sqrt(len(free)))),exact(step/2.))[1]
    loss=mul(exact(H),exact(rad))[1];spread=mul(exact(L),exact(rad))[1]
    count=n**len(free)
    rec={name:{'retained':0,'excluded':0,'unresolved':0,'minimumGradientLowerPerMm':None} for name,_,_ in slabs}
    raw=np.lib.format.open_memmap(raw_path,mode='w+',dtype='f8',shape=(count,3)) if raw_path else None
    slice_rows=[]
    for start in range(0,count,65536):
        ids=np.arange(start,min(start+65536,count),dtype=np.int64);idx=ids.copy()
        p=np.broadcast_to(np.asarray(fixed,dtype=float),(len(ids),3)).copy()
        for axis in free:
            cell=idx%n;idx//=n;p[:,axis]=(cell+.5)*step
        f,g=field_gradient(p,period)
        fi=(down(f[0]-spread),up(f[1]+spread))
        glb=down(norm_lower(g,free)-loss)
        if raw is not None:raw[start:start+len(ids)]=np.column_stack([fi[0],fi[1],glb])
        row={'firstCellId':int(start),'cellCount':len(ids)}
        for name,lo,hi in slabs:
            m=slab_membership(fi,lo,hi);v=glb[m];r=rec[name]
            r['retained']+=int(m.sum());r['excluded']+=int((~m).sum());r['unresolved']+=int((v<=0).sum())
            if len(v):
                val=float(v.min());old=r['minimumGradientLowerPerMm']
                r['minimumGradientLowerPerMm']=val if old is None else min(old,val)
            row[name]={'retained':int(m.sum()),'unresolved':int((v<=0).sum()),'minimumGradientLowerPerMm':float(v.min()) if len(v) else None}
        slice_rows.append(row)
    if raw is not None:raw.flush();del raw
    for r in rec.values():r['certified']=bool(r['retained'] and not r['unresolved'] and r['minimumGradientLowerPerMm']>0)
    return {'n':n,'freeAxes':list(free),'fixedCoordinatesMm':list(fixed),'boxCount':count,
            'boxRadiusUpperMm':float(rad),'gradientVariationUpperPerMm':float(loss),'slabs':rec,'rawBlockAggregates':slice_rows}

def gradient_certificates(out):
    all_records=[]
    for n in (64,128,256):
        print(f'Gradient interior n={n}',flush=True)
        r=certify_stratum(n,(0,1,2),(0.,0.,0.),raw_path=out/f'period-cell-n{n}.npy' if n==256 else None)
        all_records.append(r);dump(out/f'gradient-interior-n{n}.json',r)
    restricted=[]
    # All physical faces, not an assumed symmetry transfer; period-reduced free axes.
    import itertools
    for codim in (1,2):
        for axes in itertools.combinations(range(3),codim):
            free=tuple(a for a in range(3) if a not in axes)
            for values in itertools.product(*[(0.,float(ENVELOPE[a])) for a in axes]):
                fixed=[0.,0.,0.]
                for a,v in zip(axes,values):fixed[a]=v
                candidates=[]
                for n in (64,128,256):
                    candidates.append(certify_stratum(n,free,fixed,slabs=[SLABS[-1]]))
                restricted.append({'fixedAxes':list(axes),'evaluations':candidates})
    dump(out/'gradient-envelope-strata.json',restricted)
    def best(records,name):
        v=[r['slabs'][name]['minimumGradientLowerPerMm'] for r in records if r['slabs'][name]['certified']]
        return max(v) if v else None
    interior={name:best(all_records,name) for name,_,_ in SLABS}
    glbs=[best(r['evaluations'],SLABS[-1][0]) for r in restricted]
    finite=min([interior[SLABS[-1][0]]]+glbs) if interior[SLABS[-1][0]] and all(v is not None for v in glbs) else None
    result={'interior':interior,'finiteEnvelopeSignedSlabGradientLowerPerMm':finite,
            'envelopeStrataCount':len(restricted),'envelopeStrataCertified':sum(v is not None for v in glbs),
            'cornerFieldExactlyZero':True,'arithmetic':'outward binary64 operations and Taylor trig intervals; IEEE dependency; not physical metrology'}
    dump(out/'GRADIENT-CERTIFICATE.json',result)
    return result

def best_distance(residual,cert):
    choices=[]
    for name,lo,hi in SLABS:
        g=cert['interior'][name]
        if g and .35-residual>=lo and .35+residual<=hi:
            choices.append((float(up(residual/g)),name,g))
    return min(choices) if choices else None

def witness_values(t,f,ids,point_error_upper=0.):
    """Lower witness to COMPLETE clipped boundary, not just infinite sheet."""
    fl,fu=f
    below=np.maximum(0.,np.maximum(fl,-fu))
    above=np.maximum(abs(fl),abs(fu))
    lowres=np.maximum(0.,np.maximum(down(below-up(.35)),down(down(.35)-above)))
    _,_,L=constants()
    sheet=np.maximum(0.,down(lowres/L))
    clearance=np.maximum(0.,np.min(np.minimum(t,down(ENVELOPE-t)),axis=2))
    whole=np.minimum(sheet,clearance)
    whole=np.maximum(0.,down(whole-point_error_upper))
    flat=int(np.argmax(whole));i,j=np.unravel_index(flat,whole.shape)
    return {'distanceLowerMm':float(whole[i,j]),'sheetDistanceLowerMm':float(sheet[i,j]),
            'absoluteBandResidualLower':float(lowres[i,j]),'envelopeClearanceMm':float(clearance[i,j]),
            'pointMm':t[i,j].tolist(),'fieldInterval':[float(fl[i,j]),float(fu[i,j])],
            'sourceFacet':int(ids[i]),'vertexIndex':int(j),'globalLipschitzUpperPerMm':float(L)}

def audit_mesh(label,path,expected,out,cert):
    started=time.monotonic();before=sha(path)
    if before!=expected:raise ValueError(f'Hash mismatch: {path}')
    with path.open('rb') as f:f.seek(80);count=int(np.frombuffer(f.read(4),dtype='<u4')[0])
    if path.stat().st_size!=84+50*count:raise ValueError('Not exact binary STL layout')
    mm=np.memmap(path,dtype=STL_DTYPE,mode='r',offset=84,shape=(count,))
    raw=np.lib.format.open_memmap(out/f'{label}-triangle-bounds.npy',mode='w+',dtype=RAW_DTYPE,shape=(count,))
    caps=[0]*6;caparea=[0.]*6;noncap=0;unclassified=0;outside=0;boundarytouch=0
    maxima={'originalResidualUpper':0.,'subdividedResidualUpper':0.};witness=None
    fieldlo=np.inf;fieldhi=-np.inf;cap_excess=0.;area=0.;volume=0.;cap_resolved=0;cap_unresolved=0
    for start in range(0,count,32768):
        stop=min(start+32768,count);t=np.asarray(mm['v'][start:stop],dtype=np.float64)
        if not np.all(np.isfinite(t)):raise ValueError('Nonfinite vertex')
        outside+=int(np.any((t<0)|(t>ENVELOPE),axis=(1,2)).sum())
        reg=np.zeros(len(t),dtype=np.int8)
        cross=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);areas=np.linalg.norm(cross,axis=1)/2
        area+=float(areas.sum());volume+=float(np.einsum('ij,ij->i',t[:,0],cross).sum()/6)
        for a in range(3):
            for e,v in enumerate((0.,ENVELOPE[a])):
                m=np.all(t[:,:,a]==v,axis=1)
                if np.any(m&(reg!=0)):raise ValueError('Facet lies in two envelope planes')
                reg[m]=1+2*a+e;caps[2*a+e]+=int(m.sum());caparea[2*a+e]+=float(areas[m].sum())
        q,f=audit_triangles(t)
        m=reg==0;noncap+=int(m.sum())
        unclassified+=int((m&(q['subdividedResidualUpper']>=down(.35))).sum())
        boundarytouch+=int((m&np.any((t==0)|(t==ENVELOPE),axis=(1,2))).sum())
        block=raw[start:stop];block['region']=reg;block['side']=np.where(m,q['side'],0)
        for key in q:
            if key!='side':block[key]=q[key]
        # Caps: target is filled envelope-domain, so only excess beyond band is fidelity defect.
        excess=np.maximum(0.,up(np.maximum(abs(q['fieldLower']),abs(q['fieldUpper']))-down(.35)))
        block['capExcessUpper']=np.where(m,0.,excess)
        cm=~m
        cap_excess=max(cap_excess,float(excess[cm].max()) if cm.any() else 0.)
        # Fully in intended band can be concluded by THIS interval enclosure.
        inside=cm&(q['fieldLower']>=-down(.35))&(q['fieldUpper']<=down(.35))
        cap_resolved+=int(inside.sum());cap_unresolved+=int((cm&~inside).sum())
        if m.any():
            for key in maxima:maxima[key]=max(maxima[key],float(q[key][m].max()))
            fieldlo=min(fieldlo,float(q['fieldLower'][m].min()));fieldhi=max(fieldhi,float(q['fieldUpper'][m].max()))
        # All original vertices plus all original centroids: witnesses, not coverage proof.
        w=witness_values(t,f,np.arange(start,stop))
        if witness is None or w['distanceLowerMm']>witness['distanceLowerMm']:witness=w
        center=t.mean(axis=1);cf=field_gradient(center,need_grad=False)
        ci=div_positive(add(add(exact(t[:,0]),exact(t[:,1])),exact(t[:,2])),exact(3.))
        ce=np.maximum(abs(sub(ci,exact(center))[0]),abs(sub(ci,exact(center))[1]))
        ce2=square(exact(ce))[1]
        ce=up(np.sqrt(up(up(ce2[:,0]+ce2[:,1])+ce2[:,2])))[:,None]
        cw=witness_values(center[:,None,:],(cf[0][:,None],cf[1][:,None]),np.arange(start,stop),ce);cw['pointKind']='centroid'
        if cw['distanceLowerMm']>witness['distanceLowerMm']:witness=cw
        if start%1048576==0:print(f'{label}: facets {stop}/{count}',flush=True)
    raw.flush();del raw,mm
    after=sha(path)
    if after!=before:raise ValueError('Input changed during measurement')
    r=maxima['subdividedResidualUpper'];distance=best_distance(r,cert)
    finiteg=cert['finiteEnvelopeSignedSlabGradientLowerPerMm']
    finite_side=float(up(r/finiteg)) if finiteg and r<=down(.3) and unclassified==0 and outside==0 else None
    finite_cap=float(up(cap_excess/finiteg)) if finiteg and cap_excess<=down(.3) and outside==0 else None
    result={'label':label,'path':str(path),'sha256Before':before,'sha256After':after,'expectedSha256':expected,
       'triangles':count,'noncapTriangles':noncap,'capTriangles':sum(caps),'capTrianglesByPlane':caps,'capAreasMm2ByPlane':caparea,
       'countCheck':noncap+sum(caps)==count,'noncapSignUnclassified':unclassified,'outsideEnvelopeTriangles':outside,
       'envelopeTouchingNoncapTriangles':boundarytouch,'wholeTriangleCoverageCount':count,
       **maxima,'noncapFieldEnclosure':[fieldlo,fieldhi],
       'oneSidedUntrimmedSheetDistanceUpperMm':distance[0] if distance else None,
       'untrimmedDistanceCertificate':{'slab':distance[1],'gradientLowerPerMm':distance[2]} if distance else None,
       'oneSidedFiniteEnvelopeSheetDistanceUpperMm':finite_side,
       'capBandExcessUpper':cap_excess,'oneSidedFiniteEnvelopeCapDistanceUpperMm':finite_cap,
       'oneSidedWholeMeshToExactClippedBandBoundaryUpperMm':max(finite_side,finite_cap) if finite_side is not None and finite_cap is not None else None,
       'capTrianglesEnclosedInsideAnalyticBand':cap_resolved,'capTrianglesNotProvenInsideAnalyticBand':cap_unresolved,
       'lowerWitnessToExactClippedBandBoundary':witness,'areaDiagnosticMm2':area,'signedVolumeDiagnosticMm3':volume,
       'selfIntersections':'UNKNOWN in this audit; no traversal; prior exact-hash r2 receipt is not invalidated' if label=='r2' else 'UNKNOWN; not performed',
       'reverseAnalyticToMeshCoverage':'NOT ESTABLISHED; component retention removes islands; no surjectivity/topology proof',
       'hausdorffBoundEstablished':False,'toleranceApprovedByThisAudit':False,'g2Approved':False,'runtimeSeconds':time.monotonic()-started}
    dump(out/f'{label}-RESULT.json',result);return result

def make_report(out,result):
    lines=['# Full-facet geometric fidelity audit r3','',
      '**Internal numerical evidence only. No approved tolerance, candidate substitution, G2/G3 approval, FEA, professional certification or physical metrology.**','',
      'Every stored STL facet is covered by a uniform Hessian-interpolation enclosure after one fixed midpoint subdivision. Distance upper bounds use period-cell and (where possible) envelope-stratum nonzero-gradient certificates. They are one-sided, not Hausdorff bounds.','',
      '| Mesh | All facets | Noncaps | Caps | Uniform residual upper | Sheet→untrimmed exact mm | Whole mesh→clipped exact mm | Lower witness to clipped boundary mm |',
      '|---|---:|---:|---:|---:|---:|---:|---:|']
    fmt=lambda x:'UNRESOLVED' if x is None else f'{x:.10g}'
    for r in result['meshes']:
        lines.append(f"| {r['label']} | {r['triangles']} | {r['noncapTriangles']} | {r['capTriangles']} | {r['subdividedResidualUpper']:.10g} | {fmt(r['oneSidedUntrimmedSheetDistanceUpperMm'])} | {fmt(r['oneSidedWholeMeshToExactClippedBandBoundaryUpperMm'])} | {r['lowerWitnessToExactClippedBandBoundary']['distanceLowerMm']:.10g} |")
    lines+=['','## Meaning and exact outstanding prerequisites','',
      'The upper bounds cover every point of every stated triangle, including all envelope-touching noncaps. A lower witness proves an actual discrepancy; a loose upper bound alone proves neither failure nor conformance. The historical 0.05 mm alarm is a feature-loss criterion, not an automatically authorized fidelity tolerance. A proposed 0.0125 mm budget is not approved by this implementation.','',
      'The full finite-envelope upper bound, when nonnull, uses a piecewise gradient trajectory that sticks to encountered envelope faces and then edges. Signed slab 0.05≤|F|≤0.65 excludes the F=0 corners. Caps are handled as filled boundary domains: points inside the band have distance zero; excess points flow on their face/edge to its trim contour. This proves existence of nearby intended boundary, NOT cap material conformance or equal cap domains.','',
      'Required before whole-candidate acceptance: actual registered reviewer decision and design-owner authorized tolerance/representation/component-retention policy; reverse exact-boundary coverage (including deliberately removed disconnected islands); independent cap material/attachment evidence; complete opposing-sheet feature assessment and candidate-specific self-intersection/topology checks. The three new meshes remain self-intersections UNKNOWN. The separately completed exact-hash r2 topology screen remains scoped prior evidence.','',
      'r2 binary occupancy and retention are not the same design representation as continuous abs(F)−0.35 plus largest-closed-solid retention. Area and oriented volume here are diagnostics, not certified physical measurements. The removed islands and volume shift cannot be erased by improved residuals or inter-grid convergence.','',
      'Arithmetic: directed binary64 interval operations, enclosed pi/factorial coefficients and rigorous reduced-argument Taylor remainders; no libm trig or empirical epsilon supplies certification. IEEE-754/Numpy implementation behavior remains an explicit software dependency; this is not end-to-end formal proof. See source, tests, predeclarations and raw arrays.','',
      'Raw triangle arrays preserve original source STL face order. Region 0=noncap, 1..6=xmin,xmax,ymin,ymax,zmin,zmax; side ±1 only for noncap, validity requires residual<0.35. Field bounds cover the entire triangle. Period-cell array rows enumerate x-fastest box IDs; columns are field lower, field upper, gradient norm lower. Closed boxes cover one full period. JSON records give all retained/excluded/unresolved counts and envelope-stratum certificates.','']
    (out/'REPORT.md').write_text('\n'.join(lines)+'\n')

def witness_supplement(out):
    records=[]
    for label,path,expected in MESHES:
        r=json.loads((OUT/f'{label}-RESULT.json').read_text())
        w=r['lowerWitnessToExactClippedBandBoundary'];face=w['sourceFacet']
        if sha(path)!=expected:raise ValueError('Witness mesh hash mismatch')
        with path.open('rb') as stream:
            stream.seek(84+50*face);t=np.frombuffer(stream.read(50),dtype=STL_DTYPE)['v'][0].astype(float)
        if w.get('pointKind')=='centroid':
            ci=div_positive(add(add(exact(t[0]),exact(t[1])),exact(t[2])),exact(3.))
            p=t.mean(axis=0);delta=sub(ci,exact(p));d=np.maximum(abs(delta[0]),abs(delta[1]));d2=square(exact(d))[1]
            error=up(np.sqrt(up(up(d2[0]+d2[1])+d2[2])))
        else:
            p=t[w['vertexIndex']];ci=exact(p);error=0.
        f=field_gradient(p[None,None,:],need_grad=False)
        corrected=witness_values(p[None,None,:],f,np.array([face]),error)
        corrected.update({'label':label,'exactBarycentreIntervalMm':[np.asarray(ci[0]).tolist(),np.asarray(ci[1]).tolist()],
                          'centroidPositionErrorUpperMm':float(error),'pointKind':w.get('pointKind','vertex'),
                          'originalReportedLowerMm':w['distanceLowerMm'],'meshSha256':expected})
        records.append(corrected)
    result={'correctedWitnesses':records,'reason':'Conservative displacement of rounded centroid from exact barycentre; distance-to-closed-set is 1-Lipschitz.',
            'earlierEvidencePreserved':True,'finalScriptSha256':sha(__file__),
            'finalTestsSha256':sha(Path(__file__).with_name('test_v04_geometric_fidelity_r3.py'))}
    dump(out/'CORRECTED-WITNESSES.json',result)
    print(json.dumps(result,indent=2))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out-dir',type=Path)
    p.add_argument('--use-predeclared-dir',action='store_true',help='Only fixed reserved OUT with only predeclaration files')
    p.add_argument('--self-test-small',action='store_true')
    p.add_argument('--witness-supplement',action='store_true')
    args=p.parse_args()
    if args.out_dir is None:out=Path(tempfile.mkdtemp(prefix='axi-fidelity-r3-'))
    elif args.use_predeclared_dir:
        out=args.out_dir
        if out.resolve()!=OUT or not out.is_dir():raise ValueError('Only fixed predeclared tree allowed')
        if {x.name for x in out.iterdir()}!={'PREDECLARATION.md','PREDECLARATION-ADDENDUM.md'}:raise FileExistsError('Predeclared output already contains results')
    else:out=reserve_output(args.out_dir)
    if args.witness_supplement:
        witness_supplement(out);return
    if args.self_test_small:
        dump(out/'SMALL.json',certify_stratum(8,(0,1,2),(0.,0.,0.)));print(out);return
    start=time.monotonic()
    sources=[Path(__file__),Path(__file__).with_name('test_v04_geometric_fidelity_r3.py'),REPO/'engineering/internal-feature-acceptance-criterion-20261202-v1.json',REPO/'engineering/g2-followup-disposition-20261202.json']
    sources += [REVIEW_ROOT/rev/f'{who}-raw-response.txt' for rev in ('criterion-review-v1','g2-followup-review-v1') for who in ('lattice-engineer','metrology-qa-engineer')]
    source_records=[{'path':str(x),'sha256':sha(x)} for x in sources]
    # Read JSON before metrics; raw responses remain source-provided review facts.
    reviews=[json.loads(x.read_text()) for x in sources[2:]]
    dump(out/'INPUT-RECEIPTS.json',{'sources':source_records,'python':sys.version,'numpy':np.__version__,
                                  'criterionDecisionInDisposition':reviews[1]['criterionStatus'],'reviewResponsesRead':4})
    cert=gradient_certificates(out)
    results=[]
    for label,path,expected in MESHES:
        results.append(audit_mesh(label,path,expected,out,cert))
    inherited=[]
    for label in ('h0.5','h0.25','h0.125'):
        x=STUDY/f'continuous-{label}mm/RESULT.json';r=json.loads(x.read_text())
        inherited.append({'label':label,'metadataPath':str(x),'metadataSha256':sha(x),
                          'connectivity':r['connectivity'],'originalResidualSamples':r['residuals'],
                          'representation':'continuous abs(F)-0.35; largest positive closed-solid retention'})
    base=results[0]['signedVolumeDiagnosticMm3']
    for r in results:r['signedVolumeChangeFromR2PercentDiagnostic']=100*(r['signedVolumeDiagnosticMm3']/base-1)
    result={'meshes':results,'gradientCertificate':cert,'inheritedDiagnosticsNotNewMeasurements':inherited,
            'sourceReceiptsUnchanged':all(sha(x['path'])==x['sha256'] for x in source_records),
            'allMeshHashesVerifiedBeforeAndAfter':all(r['sha256Before']==r['sha256After']==r['expectedSha256'] for r in results),
            'runtimeSeconds':time.monotonic()-start,'g2Approved':False,'hausdorffBoundEstablished':False,'approvedFidelityToleranceMm':None}
    dump(out/'SUMMARY.json',result);make_report(out,result)
    files=sorted(x for x in out.iterdir() if x.is_file() and x.name!='SHA256SUMS.txt')
    (out/'SHA256SUMS.txt').write_text(''.join(f'{sha(x)}  {x.name}\n' for x in files))
    print(json.dumps({'out':str(out),'runtimeSeconds':result['runtimeSeconds'],'meshes':len(results)}),flush=True)

if __name__=='__main__':main()
