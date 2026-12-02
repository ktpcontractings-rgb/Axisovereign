#!/usr/bin/env python3
"""Synthetic numerical controls only; not candidate evidence or physical calibration."""
import importlib.util
from pathlib import Path
import tempfile
import unittest
import numpy as np

spec=importlib.util.spec_from_file_location('fidelity_r3',Path(__file__).with_name('audit-v04-geometric-fidelity-20261202-r3.py'))
a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)

class Tests(unittest.TestCase):
    def test_interval_field_and_gradient(self):
        # Deterministic sample comparison checks code, not a coverage proof.
        p=np.arange(3000,dtype=float).reshape(-1,3)*.017-2.5
        f,g=a.field_gradient(p)
        q=p*2*np.pi/10;s=np.sin(q);c=np.cos(q)
        v=s[:,0]*c[:,1]+s[:,1]*c[:,2]+s[:,2]*c[:,0]
        self.assertTrue(np.all((f[0]<=v)&(v<=f[1])))
        exact=(2*np.pi/10)*np.column_stack([c[:,0]*c[:,1]-s[:,2]*s[:,0],c[:,1]*c[:,2]-s[:,0]*s[:,1],c[:,2]*c[:,0]-s[:,1]*s[:,2]])
        for i in range(3):self.assertTrue(np.all((g[i][0]<=exact[:,i])&(exact[:,i]<=g[i][1])))
        self.assertLess(np.max(f[1]-f[0]),1e-11)

    def test_nonlinear_vertex_only_failure(self):
        # All three vertices have F~0; midpoint along x=2.5 has F=1.
        t=np.array([[[0.,0.,0.],[5.,0.,0.],[0.,0.,.001]]])
        enclosure,vertex,_=a.triangle_enclosure(t)
        self.assertLess(np.max(abs(vertex[0])),.001)
        self.assertGreater(enclosure[1][0],1.)
        self.assertGreater(enclosure[1][0],np.max(vertex[1]))

    def test_triangle_coverage_and_subdivision(self):
        t=np.array([[[.1,.2,.3],[.2,.2,.3],[.1,.3,.3]],[[1.,2.,3.],[1.2,2.,3.],[1.,2.2,3.]]])
        r,_=a.audit_triangles(t)
        self.assertEqual(len(r['side']),2)
        self.assertTrue(np.all(r['subdividedResidualUpper']<=r['originalResidualUpper']+1e-12))
        for i in range(9):
            for j in range(9-i):
                p=t[:,0]*(1-(i+j)/8)+t[:,1]*(i/8)+t[:,2]*(j/8)
                f=a.field_gradient(p,need_grad=False)
                self.assertTrue(np.all(f[0]>=r['fieldLower']))
                self.assertTrue(np.all(f[1]<=r['fieldUpper']))

    def test_scale(self):
        t=np.array([[[.1,.2,.3],[.2,.2,.3],[.1,.3,.3]]])
        r,_=a.audit_triangles(t,10.)
        s,_=a.audit_triangles(2*t,20.)
        np.testing.assert_allclose(r['subdividedResidualUpper'],s['subdividedResidualUpper'],rtol=1e-12)
        self.assertAlmostEqual(a.constants(10.)[1]/a.constants(20.)[1],4.)
        self.assertAlmostEqual(a.constants(10.)[2]/a.constants(20.)[2],2.)
        # The same dimensionless residual maps to twice the physical distance.
        self.assertAlmostEqual((r['subdividedResidualUpper'][0]/a.constants(20.)[2])/(r['subdividedResidualUpper'][0]/a.constants(10.)[2]),2.)

    def test_near_critical_must_fail(self):
        # Critical F=1.5 at x=y=z=1.25. Full |F|<=1.5 slab cannot get g>0.
        r=a.certify_stratum(16,(0,1,2),(0.,0.,0.),slabs=[('critical',0.,1.5)])
        self.assertFalse(r['slabs']['critical']['certified'])
        self.assertGreater(r['slabs']['critical']['unresolved'],0)
        self.assertEqual(r['boxCount'],r['slabs']['critical']['retained']+r['slabs']['critical']['excluded'])
        self.assertIsNone(a.best_distance(2.,{'interior':{name:1. for name,_,_ in a.SLABS}}))

    def test_zero_gradient_no_conversion(self):
        self.assertIsNone(a.best_distance(.01,{'interior':{name:None for name,_,_ in a.SLABS}}))

    def test_centroid_roundoff_allowance(self):
        p=np.array([[[1.,1.,1.]]]);f=a.field_gradient(p,need_grad=False)
        w=a.witness_values(p,f,np.array([0]))
        corrected=a.witness_values(p,f,np.array([0]),1e-6)
        self.assertLessEqual(corrected['distanceLowerMm'],w['distanceLowerMm']-1e-6)
        self.assertEqual(a.witness_values(p,f,np.array([0]),2.)['distanceLowerMm'],0.)

    def test_fresh_output_only(self):
        with tempfile.TemporaryDirectory(prefix='axi-fidelity-tests-') as d:
            p=Path(d)/'fresh';a.reserve_output(p)
            with self.assertRaises(FileExistsError):a.reserve_output(p)

    def test_witness_caps_cannot_be_ignored(self):
        t=np.array([[[0.,1.,1.],[1.,1.,1.],[1.,1.,1.]]])
        f=a.field_gradient(t,need_grad=False)
        w=a.witness_values(t,f,np.array([0]))
        self.assertGreater(w['distanceLowerMm'],0.)
        t=np.array([[[0.,1.,1.]]]);f=a.field_gradient(t,need_grad=False)
        self.assertEqual(a.witness_values(t,f,np.array([0]))['distanceLowerMm'],0.)

if __name__=='__main__':unittest.main(verbosity=2)
