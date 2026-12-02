#!/usr/bin/env python3
"""Synthetic calibration only; never mixed with actual candidate evidence."""
import importlib.util
import json
import argparse
import tempfile
import time
import unittest
from pathlib import Path
import numpy as np
import trimesh

SPEC=importlib.util.spec_from_file_location('wall',Path(__file__).with_name('assess-v04-wall-thickness-20261202.py'))
w=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(w)
RECORDS=[]


class WallTests(unittest.TestCase):
    def distance(self,a,b,expected,name,tol=1e-10):
        d,p,q=w.triangle_closest(np.asarray(a,float)[None],np.asarray(b,float)[None])
        self.assertAlmostEqual(float(d[0]),expected,delta=tol)
        self.assertAlmostEqual(float(np.linalg.norm(p[0]-q[0])),expected,delta=tol)
        RECORDS.append(dict(name=name,expectedMm=expected,measuredMm=float(d[0]),absoluteErrorMm=float(abs(d[0]-expected))))
        return p[0],q[0]

    def test_parallel_box_faces(self):
        a=[[0,0,0],[2,0,0],[0,2,0]];b=[[0,0,.8],[2,0,.8],[0,2,.8]]
        self.distance(a,b,.8,'parallel box face thickness')

    def test_oblique_interior_edge_minimum(self):
        # Closest edge interiors, no vertex provides the minimum.
        a=[[-1,0,0],[1,0,0],[0,-2,0]];b=[[0,-1,1],[0,1,1],[2,0,2]]
        self.distance(a,b,1.,'oblique edge-edge interior minimum')

    def test_vertex_face(self):
        self.distance([[-3,-3,0],[3,-3,0],[0,3,0]],[[0,0,2],[1,0,3],[0,1,3]],2.,'vertex to face interior')

    def test_hollow_shell_faces(self):
        self.distance([[0,0,2],[2,0,2],[0,2,2]],[[0,0,1.5],[2,0,1.5],[0,2,1.5]],.5,'known hollow shell wall')

    def test_wedge_positive_centroid_not_global(self):
        # Two wedge faces meet along x axis, although centroid normal chords >0.
        self.distance([[0,0,0],[2,0,0],[0,2,0]],[[0,0,0],[2,0,0],[0,2,1]],0.,'sharp wedge continuous minimum zero')

    def test_crossed_segments(self):
        d,a,b=w.segment_closest(np.array([[-1.,0,0]]),np.array([[1.,0,0]]),np.array([[0.,-1,0]]),np.array([[0.,1,0]]))
        self.assertEqual(d[0],0.)

    def test_parallel_segments(self):
        d,a,b=w.segment_closest(np.array([[0.,0,0]]),np.array([[2.,0,0]]),np.array([[1.,1,0]]),np.array([[3.,1,0]]))
        self.assertAlmostEqual(d[0],1.)

    def test_scale(self):
        for scale in (.001,1000.):
            a=np.array([[0,0,0],[2,0,0],[0,2,0]],float)*scale;b=a+[0,0,.7*scale]
            self.distance(a,b,.7*scale,f'scale {scale}',tol=1e-9)

    def test_candidate_completeness(self):
        tri=np.array([[[0,0,0],[2,0,0],[0,2,0]],[[0,0,.8],[2,0,.8],[0,2,.8]],[[0,0,5],[2,0,5],[0,2,5]]],float)
        r=w.exhaustive_within_radius(tri,np.array([1,-1,-1]),progress=False)
        self.assertEqual(r['pair_target'].tolist(),[1]);self.assertAlmostEqual(r['nearest'][0],.8)

    def test_winding_box(self):
        tri=trimesh.creation.box(extents=[4,4,4]).triangles
        val=w.winding(tri,[[0,0,0],[3,0,0],[1.999,0,0]])
        np.testing.assert_allclose(val,[1,0,1],atol=1e-12)
        RECORDS.append(dict(name='solid-angle box',winding=val.tolist(),expected=[1,0,1]))

    def test_winding_hollow_shell(self):
        outer=trimesh.creation.box(extents=[4,4,4]).triangles
        inner=trimesh.creation.box(extents=[3,3,3]).triangles[:,::-1]
        val=w.winding(np.concatenate([outer,inner]),[[0,0,0],[1.75,0,0],[3,0,0]])
        np.testing.assert_allclose(val,[0,1,0],atol=1e-12)
        RECORDS.append(dict(name='solid-angle hollow shell material vs void',winding=val.tolist(),expected=[0,1,0]))

    def test_continuous_sign_certificate(self):
        tri=np.array([[[.5,.5,.5],[1.5,.5,.5],[.5,1.5,.5]],[[5.5,5.5,5.5],[6.5,5.5,5.5],[5.5,6.5,5.5]]])
        lab,lb,depth,leaves=w.certify_sign(tri)
        np.testing.assert_array_equal(lab,[1,1])
        self.assertTrue(np.all(lb>0))
        # Deterministic dense barycentric cross-check, separate from proof bound.
        pts=[]
        for a in np.linspace(0,1,31):
            for b in np.linspace(0,1-a,31):pts.append(tri[:,0]*a+tri[:,1]*b+tri[:,2]*(1-a-b))
        vals=w.field(np.stack(pts));self.assertTrue(np.all(vals>=lb))

    def test_uncertifiable_fails_closed(self):
        tri=np.array([[[-.1,0,0],[.1,0,0],[0,.1,0]]])
        lab,lb,depth,leaves=w.certify_sign(tri,max_depth=2)
        self.assertEqual(lab[0],0);self.assertEqual(lb[0],0)

    def test_exact_projection_certificate(self):
        tri=np.array([[[0,0,0],[2,0,0],[0,2,0]],[[0,0,.75],[2,0,.75],[0,2,.75]]],float)
        r=w.exhaustive_within_radius(tri,np.array([1,-1]),progress=False)
        record=w.exact_projection_certificate(tri,r,.74999)
        self.assertTrue(record['allCandidatePairsCertified']);self.assertLessEqual(record['lowerBoundMm'],.75)
        RECORDS.append(record)

    def test_exact_segment_crossings(self):
        tri=trimesh.creation.box(extents=[4,4,4]).triangles
        a=w.exact_segment_events(tri,[-2.,0,0],[2.,0,0])
        self.assertTrue(a['openSegmentHasNoBoundaryCrossingOrTouch'])
        a=w.exact_segment_events(tri,[-3.,0,0],[3.,0,0])
        self.assertFalse(a['openSegmentHasNoBoundaryCrossingOrTouch'])
        # Segment coplanar with a box face must fail, not skip grazing geometry.
        a=w.exact_segment_events(tri,[-1.,0,2],[1.,0,2])
        self.assertFalse(a['openSegmentHasNoBoundaryCrossingOrTouch'])

    def test_original_binary_source_order(self):
        # Actual read-only identity test, not synthetic thickness data.
        before=w.sha(w.INPUT);a=w.load_triangles(w.INPUT)
        b=np.asarray(trimesh.load(w.INPUT,process=False).triangles)
        np.testing.assert_array_equal(a,b);self.assertEqual(before,w.EXPECTED_SHA);self.assertEqual(w.sha(w.INPUT),before)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out-dir',type=Path,help='Fresh calibration-only output directory; existing paths are refused')
    args=parser.parse_args()
    if args.out_dir is not None and args.out_dir.exists():
        parser.error('Refusing an existing calibration output directory')
    out=args.out_dir if args.out_dir is not None else Path(tempfile.mkdtemp(prefix='axi-wall-calibration-'))
    out.mkdir(parents=True,exist_ok=args.out_dir is None)
    started=time.monotonic();suite=unittest.defaultTestLoader.loadTestsFromTestCase(WallTests)
    result=unittest.TextTestRunner(verbosity=2).run(suite)
    w.dump(out/'synthetic-calibration.json',dict(kind='separate synthetic calibration plus labeled actual source-order check',testsRun=result.testsRun,failures=len(result.failures),errors=len(result.errors),allPassed=result.wasSuccessful(),records=RECORDS,elapsedSeconds=time.monotonic()-started))
    print('Calibration-only output:',out)
    raise SystemExit(0 if result.wasSuccessful() else 1)
