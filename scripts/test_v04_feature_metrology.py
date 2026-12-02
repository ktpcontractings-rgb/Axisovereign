#!/usr/bin/env python3
"""Synthetic method calibration only; these solids are NOT actual-study evidence."""
from __future__ import annotations
import argparse
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
import numpy as np
import trimesh

SPEC = importlib.util.spec_from_file_location('feature_metrology', Path(__file__).with_name('measure-v04-features-20261202.py'))
m = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(m)
CALIBRATION = []


def record(name, result, expected=None):
    obj = dict(test=name, population='synthetic_calibration_only', faceIds=result['face_id'].tolist(),
               measuredNormalChordMm=[m.plain(v) for v in result['chord_mm']],
               status=result['status'].tolist(), expectedMm=expected)
    CALIBRATION.append(obj)


class FeatureMetrologyTests(unittest.TestCase):
    def test_box_known_axis_thickness_and_self_hit_exclusion(self):
        box = trimesh.creation.box(extents=[2., 3., .4])
        r = m.sample(box)
        expected = np.array([2., 3., .4])[np.argmax(np.abs(box.face_normals), axis=1)]
        np.testing.assert_allclose(r['chord_mm'], expected, rtol=0, atol=1e-12)
        self.assertTrue(np.all(r['status'] == 0))
        self.assertTrue(np.all(r['source_self_hits_excluded'] > 0))
        self.assertTrue(np.all(r['exit_ray_dot'] > 0))
        self.assertTrue(np.all(r['source_exit_normal_dot'] < 0))
        record('axis_box_2x3x0.4_mm', r, expected.tolist())

    def test_hollow_shell_measures_material_not_void(self):
        outer = trimesh.creation.box(extents=[4., 4., 4.])
        inner = trimesh.creation.box(extents=[3.6, 3.6, 3.6])
        inner.faces = inner.faces[:, ::-1]
        shell = trimesh.util.concatenate([outer, inner])
        self.assertTrue(shell.is_watertight)
        self.assertGreater(shell.volume, 0)
        r = m.sample(shell)
        np.testing.assert_allclose(r['chord_mm'], .2, rtol=0, atol=1e-12)
        self.assertTrue(np.all(r['status'] == 0))
        self.assertFalse(np.any(np.isclose(r['chord_mm'], 3.6)))
        record('hollow_box_shell_inner_and_outer_wall_0.2_mm_not_3.6_mm_void', r, .2)

    def test_taper_wedge_normal_chord_is_not_global_minimum(self):
        vertices = np.array([[0., y, 0.] for y in (-1., 1.)] +
                            [[4., y, 0.] for y in (-1., 1.)] +
                            [[4., y, 1.] for y in (-1., 1.)])
        wedge = trimesh.convex.convex_hull(vertices)
        bottom = np.flatnonzero(wedge.face_normals[:, 2] < -.99)
        r = m.sample(wedge, bottom)
        expected = wedge.triangles_center[bottom, 0] / 4.
        np.testing.assert_allclose(r['chord_mm'], expected, rtol=0, atol=1e-12)
        self.assertTrue(np.all(r['status'] == 0))
        # Actual continuous wedge approaches zero at x=0, despite nonzero
        # centroid chords: diagnostic minima cannot establish a lower bound.
        self.assertGreater(float(r['chord_mm'].min()), .1)
        record('sharp_taper_wedge_bottom_normal_chord_vs_zero_edge_limit', r, expected.tolist())

    def test_unit_scaling_covariance(self):
        a = trimesh.creation.box(extents=[2., 3., .4])
        r = m.sample(a)
        scale = 1000.
        b = trimesh.Trimesh(vertices=a.vertices * scale, faces=a.faces, process=False)
        s = m.sample(b, controls={'originEpsilonMm': m.CONTROLS['originEpsilonMm']*scale,
                                 'eventMergeMm': m.CONTROLS['eventMergeMm']*scale,
                                 'initialSegmentMm': m.CONTROLS['initialSegmentMm']*scale})
        np.testing.assert_allclose(s['chord_mm'], r['chord_mm']*scale, rtol=1e-12)
        np.testing.assert_array_equal(s['status'], r['status'])
        record('same_geometry_coordinates_scaled_1000x', s, (r['chord_mm']*scale).tolist())

    def test_first_entry_rejected_not_later_exit(self):
        source = np.array([[-1., -1., 0.], [0., 1., 0.], [1., -1., 0.]])
        # Source normal is -z; inward ray +z. Wrong-oriented target at z=1
        # is an entry, even though a later correctly oriented face exists.
        near = source + [0., 0., 1.]
        far = (source + [0., 0., 2.])[::-1]
        mesh = trimesh.Trimesh(vertices=np.vstack([source, near, far]), faces=np.arange(9).reshape(-1, 3), process=False)
        r = m.sample(mesh, [0])
        self.assertEqual(r['status'][0], 4)
        self.assertTrue(np.isnan(r['chord_mm'][0]))
        self.assertAlmostEqual(r['first_event_distance_mm'][0], 1.)
        record('open_synthetic_wrong_entry_first_never_skip_to_exit', r)

    def test_near_origin_event_not_skipped_by_epsilon(self):
        source = np.array([[-1., -1., 0.], [0., 1., 0.], [1., -1., 0.]])
        near = (source + [0., 0., 5e-8])[::-1]
        far = (source + [0., 0., 1.])[::-1]
        mesh = trimesh.Trimesh(vertices=np.vstack([source, near, far]), faces=np.arange(9).reshape(-1, 3), process=False)
        r = m.sample(mesh, [0])
        self.assertEqual(r['status'][0], 2)
        self.assertTrue(np.isnan(r['chord_mm'][0]))
        self.assertAlmostEqual(r['first_event_distance_mm'][0], 5e-8, places=14)
        s = m.sample(mesh, [0], {'originEpsilonMm': 1e-8})
        self.assertEqual(s['status'][0], 0)
        self.assertAlmostEqual(s['chord_mm'][0], 5e-8, places=14)
        record('synthetic_near_origin_is_ambiguous_at_1e-7_mm', r)
        record('synthetic_same_near_origin_resolved_at_1e-8_mm', s, 5e-8)

    def test_mixed_orientation_duplicate_event_rejected(self):
        source = np.array([[-1., -1., 0.], [0., 1., 0.], [1., -1., 0.]])
        target = source + [0., 0., 1.]
        mesh = trimesh.Trimesh(vertices=np.vstack([source, target, target[::-1]]), faces=np.arange(9).reshape(-1, 3), process=False)
        r = m.sample(mesh, [0])
        self.assertEqual(r['status'][0], 4)
        self.assertEqual(r['first_event_hit_count'][0], 2)
        record('synthetic_coincident_exit_and_entry_ambiguous', r)

    def test_grazing_first_event_rejected(self):
        source = np.array([[-1., -1., 0.], [0., 1., 0.], [1., -1., 0.]])
        g = 1e-8
        target = np.array([[g, -1., -1.], [0., 1., 0.], [-g, -1., 1.]]) + [0., -1./3., 1.]
        mesh = trimesh.Trimesh(vertices=np.vstack([source, target]), faces=np.arange(6).reshape(-1, 3), process=False)
        r = m.sample(mesh, [0])
        self.assertEqual(r['status'][0], 3)
        self.assertTrue(np.isnan(r['chord_mm'][0]))
        record('synthetic_first_event_nearly_parallel_grazing', r)

    def test_no_intersection_is_failure(self):
        source = np.array([[-1., -1., 0.], [0., 1., 0.], [1., -1., 0.]])
        mesh = trimesh.Trimesh(vertices=source, faces=[[0, 1, 2]], process=False)
        r = m.sample(mesh, [0])
        self.assertEqual(r['status'][0], 1)
        self.assertTrue(np.isnan(r['chord_mm'][0]))
        record('synthetic_open_triangle_no_exit', r)

    def test_inputhash_and_triangle_order_preserved(self):
        box = trimesh.creation.box(extents=[2., 3., .4])
        # All generated fixtures/temp output stay under authorized export tree.
        m.OUTPUT.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=m.OUTPUT) as d:
            path = Path(d) / 'synthetic-calibration-box-only.stl'
            path.write_bytes(box.export(file_type='stl'))
            before = m.sha(path)
            loaded = m.load_mesh(path)
            triangles = loaded.triangles.copy(); faces = loaded.faces.copy()
            r = m.sample(loaded)
            np.testing.assert_array_equal(loaded.triangles, triangles)
            np.testing.assert_array_equal(loaded.faces, faces)
            self.assertEqual(m.sha(path), before)
            record('synthetic_stl_inputhash_and_coordinates_preserved', r)

    def test_actual_study_hash_readonly_identity(self):
        # Identity check only: not a synthetic metrology result or acceptance.
        self.assertEqual(m.sha(m.DEFAULT_INPUT), m.EXPECTED_SHA)

    def test_cap_classification_uses_plane_vertices(self):
        box = trimesh.creation.box(extents=[2., 3., .4], transform=trimesh.transformations.translation_matrix([1., 1.5, .2]))
        classes = m.classify(box, [2., 3., .4])
        self.assertEqual(set(classes), {'cap_xmin', 'cap_xmax', 'cap_ymin', 'cap_ymax', 'cap_zmin', 'cap_zmax'})
        self.assertTrue(all(np.count_nonzero(classes == k) == 2 for k in set(classes)))

    def test_deterministic_and_segment_length_independent(self):
        box = trimesh.creation.box(extents=[2., 3., .4])
        a = m.sample(box, controls={'initialSegmentMm': .05, 'batchSize': 3})
        b = m.sample(box, controls={'initialSegmentMm': 4., 'batchSize': 12})
        for k in ('face_id', 'status', 'chord_mm', 'exit_face_id', 'exit_xyz_mm'):
            np.testing.assert_array_equal(a[k], b[k])
        record('synthetic_box_segment_batch_independence', a)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out-dir', type=Path, help='Fresh directory for calibration records; default is a fresh temporary directory')
    args = parser.parse_args()
    if args.out_dir is not None:
        if args.out_dir.exists():
            raise SystemExit('Refusing to overwrite an existing calibration output directory')
        m.OUTPUT = args.out_dir.resolve()
    else:
        m.OUTPUT = Path(tempfile.mkdtemp(prefix='axi-feature-metrology-tests-'))
    m.OUTPUT.mkdir(parents=True, exist_ok=True)
    stream = io.StringIO()
    suite = unittest.defaultTestLoader.loadTestsFromTestCase(FeatureMetrologyTests)
    result = unittest.TextTestRunner(stream=stream, verbosity=2).run(suite)
    log = stream.getvalue()
    print(log, flush=True)
    (m.OUTPUT / 'synthetic-tests.log').write_text(log)
    m.dump(m.OUTPUT / 'synthetic-calibration.json', dict(schema='axi-normal-chord-synthetic-calibration/1.0',
           population='synthetic_only_except_readonly_actual_hash_identity_assertion',
           testsRun=result.testsRun, failures=len(result.failures), errors=len(result.errors),
           allPassed=result.wasSuccessful(), syntheticRecords=CALIBRATION,
           qualification='Method calibration only; not process/manufacturing qualification or acceptance of actual study',
           controlledAcceptance='not_established_no_wallcriterion', g2Approved=False, g3Authorized=False))
    raise SystemExit(0 if result.wasSuccessful() else 1)
