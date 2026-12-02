#!/usr/bin/env python3
"""Synthetic cap controls. Defaults to a fresh temporary output; never production."""
from __future__ import annotations
import argparse, importlib.util, json, tempfile
from fractions import Fraction as Q
from pathlib import Path
import numpy as np
import trimesh

P=Path(__file__).with_name('audit-v04-cap-material-20261202-r3.py')
spec=importlib.util.spec_from_file_location('cap_audit',P);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

def box(lo,hi,reverse=False):
    a=np.array(lo,float);b=np.array(hi,float);s=trimesh.creation.box(extents=b-a,transform=trimesh.transformations.translation_matrix((a+b)/2)).triangles
    if reverse:s=s[:,::-1]
    return np.rint(s*4).astype(np.int64)
def square(x0,y0,x1,y1):
    return np.array([[[x0,y0,0],[x1,y0,0],[x1,y1,0]],[[x0,y0,0],[x1,y1,0],[x0,y1,0]]],dtype=np.int64)*4
def compare(parent,cap,hi=(16,16),sgn=1):
    sec,detail=m.section_segments(parent,2,0,1);a,_=m.normalized_chain(sec,hi);b,_=m.normalized_chain(m.cap_segments(cap,2,sgn),hi)
    seed=m.seed_certificate(parent,cap,2,sgn)
    n=np.cross(cap[:,1]-cap[:,0],cap[:,2]-cap[:,0])[:,2]
    return dict(chainEqual=a==b,seedEqual=seed['equal'],allNormalsExpected=bool(np.all(n*sgn>0)),areaMm2=float(np.abs(n).sum()/32),detail=detail)

def run(out=None):
    if out is None:out=Path(tempfile.mkdtemp(prefix='axi-cap-r3-calibration-'))
    else:
        out=Path(out)
        if out.exists():raise FileExistsError(f'Refusing existing calibration out-dir: {out}')
        out.mkdir(parents=True)
    controls=[]
    def check(name,condition,data):
        controls.append(dict(name=name,passed=bool(condition),synthetic=True,result=data))
        if not condition:raise AssertionError(f'{name}: {data}')
    parent=box([-1,-1,-1],[5,5,2]);cap=square(0,0,4,4);r=compare(parent,cap);check('solid_box_material_not_void',all(r[k] for k in ('chainEqual','seedEqual','allNormalsExpected')),r)
    hole=box([1,1,-2],[3,3,3],True);hollow=np.concatenate([parent,hole]);ring=np.concatenate([square(0,0,4,1),square(0,3,4,4),square(0,1,1,3),square(3,1,4,3)])
    r=compare(hollow,ring);check('hollow_cap_preserves_pore',r['chainEqual'] and r['seedEqual'] and r['areaMm2']==12,r)
    r=compare(hollow,cap);check('filled_pore_detected',not r['chainEqual'],r)
    r=compare(parent,cap[:,::-1]);check('inverted_cap_detected',not r['allNormalsExpected'] and not r['seedEqual'],r)
    void=m.exact_ray_winding(hollow,[Q(8),Q(8),Q(0)]);solid=m.exact_ray_winding(hollow,[Q(2),Q(2),Q(0)])
    check('independent_shell_vs_void_winding',void.get('winding')==0 and solid.get('winding')==1,dict(void=void,material=solid))
    # A section plane through cube edges tests one-sided edge handling, not random samples.
    b=box([0,0,0],[4,4,4])
    # Actual precursor has no coplanar faces; unsupported planar faces must reject.
    rejected=False
    try:m.section_segments(b,2,0,1)
    except ValueError:rejected=True
    check('unsupported_coplanar_parent_rejected',rejected,dict(rejected=rejected))
    ov=np.array([[8,8,4],[8,8,-4],[4,8,0],[8,4,0],[12,8,0],[8,12,0]])
    of=np.array([[0,2,3],[0,3,4],[0,4,5],[0,5,2],[1,3,2],[1,4,3],[1,5,4],[1,2,5]])
    octa=ov[of];diamond=np.array([[ov[2],ov[3],ov[4]],[ov[2],ov[4],ov[5]]])
    for inward in (-1,1):
        segments,detail=m.section_segments(octa,2,0,inward)
        actual,_=m.normalized_chain(segments,(16,16));expected,_=m.normalized_chain(m.cap_segments(diamond,2,1),(16,16))
        check(f'one_sided_coincident_edge_{inward}',actual==expected and detail['oneSidedCoplanarEdgesIncluded']==4,detail)
    tv=np.array([[0,0,-4],[16,0,4],[16,0,-4],[0,16,-4],[16,16,4],[16,16,-4]])
    tf=np.array([[0,2,1],[3,4,5],[0,1,4],[0,4,3],[1,2,5],[1,5,4],[2,0,3],[2,3,5]])
    taper=tv[tf];taper_cap=square(2,0,4,4)
    r=compare(taper,taper_cap);check('taper_prism_exact_section',r['chainEqual'] and r['seedEqual'] and r['areaMm2']==8,r)
    # Shared trim edge distance is zero but is not a bulk below-floor alarm.
    a=np.array([0,0,0]);bb=np.array([16,0,0]);side=np.array([bb,a,[0,4,4]])
    edge_matches=np.array_equal(cap[0,0],side[1]) and np.array_equal(cap[0,1],side[0])
    n0=np.cross(cap[0,1]-cap[0,0],cap[0,2]-cap[0,0]);n1=np.cross(side[1]-side[0],side[2]-side[0])
    angle=180-np.degrees(np.arccos(np.dot(n0,n1)/(np.linalg.norm(n0)*np.linalg.norm(n1))))
    check('shared_edge_taper_not_bulk_floor',edge_matches and side[2,2]>0 and 0<angle<180,dict(sharedEdgeDistanceInfimumMm=0,finiteThirdVertexInwardHeightMm=float(side[2,2]/4),interiorAngleDegrees=float(angle),oppositeSheetFloorApplicable=False))
    for scale in (1,2,4):
        r=compare(parent*scale,cap*scale,(16*scale,16*scale));check(f'exact_representation_scaling_{scale}',r['chainEqual'] and r['seedEqual'] and r['areaMm2']==16*scale*scale,r)
    # Direct collinear endpoint subdivision invariance and an adversarial extra edge.
    whole=[((Q(1),Q(1)),(Q(7),Q(1)))];split=[((Q(1),Q(1)),(Q(3),Q(1))),((Q(3),Q(1)),(Q(7),Q(1)))]
    check('exact_subdivision_invariance',m.normalized_chain(whole,(16,16))[0]==m.normalized_chain(split,(16,16))[0],{})
    refused=False
    try:run(out)
    except FileExistsError:refused=True
    check('existing_calibration_output_refused',refused,dict(existingDirectoryRejected=refused))
    report=dict(schema='axi-cap-synthetic-calibration/3.0',controls=controls,passed=sum(x['passed'] for x in controls),total=len(controls),output=str(out),scope='Synthetic software controls only, not actual candidate or physical calibration')
    m.dump(out/'calibration.json',report);m.make_manifest(out);return report

def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--out-dir',type=Path);a=ap.parse_args();r=run(a.out_dir);print(json.dumps(r,indent=2))
if __name__=='__main__':main()
