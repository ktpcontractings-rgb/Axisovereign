#!/usr/bin/env python3
"""Synthetic numerical-operation tests; not lattice qualification."""
import importlib.util
from pathlib import Path
import unittest
import numpy as np
import trimesh

spec = importlib.util.spec_from_file_location('refine', Path(__file__).with_name('refine-v04-geometry-20261202.py'))
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)


class RefinementTests(unittest.TestCase):
    def test_field_and_period(self):
        p = np.array([[0.,0.,0.],[1.,2.,3.],[5.,5.,5.]])
        self.assertAlmostEqual(r.field(p)[0], 0.)
        np.testing.assert_allclose(r.field(p), r.field(p+10), atol=1e-14)

    def test_analytic_gradient(self):
        p = np.array([[1.,2.,3.],[3.2,4.1,6.4]])
        eps = 1e-5
        finite = np.column_stack([(r.field(p+np.eye(3)[k]*eps)-r.field(p-np.eye(3)[k]*eps))/(2*eps) for k in range(3)])
        np.testing.assert_allclose(r.gradient(p), finite, atol=1e-9)

    def test_cube_topology_caps_and_volume(self):
        cube = trimesh.creation.box(extents=r.ENVELOPE, transform=trimesh.transformations.translation_matrix(r.ENVELOPE/2))
        m = r.metrics(cube)
        self.assertTrue(m['structurallyConsistent'])
        self.assertEqual(m['boundaryEdges'], 0)
        self.assertAlmostEqual(m['signedVolumeDiagnosticMm3'], 62500.)
        self.assertEqual([x['areaMm2'] for x in m['caps']], [1250.,1250.,1250.,1250.,2500.,2500.])
        inverted = cube.copy(); inverted.faces = np.fliplr(inverted.faces)
        self.assertFalse(r.metrics(inverted)['structurallyConsistent'])

    def test_proximity_exact_candidates_against_brute_force(self):
        mesh = trimesh.creation.icosphere(subdivisions=1)
        p = np.array([[0.,0.,2.],[.2,.3,.4],[-1.,2.,3.],[0.,0.,0.]])
        actual = r.TriangleDistance(mesh)(p)
        expected = []
        for point in p:
            closest = trimesh.triangles.closest_point(mesh.triangles, np.broadcast_to(point, (len(mesh.faces),3)))
            expected.append(np.linalg.norm(closest-point, axis=1).min())
        np.testing.assert_allclose(actual, expected, atol=1e-12)

    def test_deterministic_samples_on_surface(self):
        cube = trimesh.creation.box()
        a = r.samples(cube, 127)
        np.testing.assert_array_equal(a, r.samples(cube,127))
        np.testing.assert_allclose(np.max(np.abs(a), axis=1), .5, atol=1e-14)

    def test_scalar_grid_not_binary_and_shell_outside_box(self):
        values, c = r.grid(.5)
        self.assertEqual(values.shape, (105,105,55))
        self.assertGreater(len(np.unique(values)), 2)
        self.assertTrue(np.all(values[0] > 0))
        self.assertTrue(np.all(values[-1] > 0))
        np.testing.assert_allclose(values[2,2,2], -.35, atol=1e-7)
        self.assertTrue(c['diagnosticOnlyNoSampleComponentCensoring'])
        self.assertGreater(c['sampledSolidComponents6Neighbor'], 0)


if __name__ == '__main__':
    unittest.main(verbosity=2)
