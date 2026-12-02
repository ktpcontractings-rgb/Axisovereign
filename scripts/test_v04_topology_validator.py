#!/usr/bin/env python3
"""Stored regressions for the internal topology validator; no engineering approval.

Run: .venv-engineering/bin/python -m unittest discover -s scripts \
       -p test_v04_topology_validator.py -v
All generated STL/receipt files live in TemporaryDirectory, not project fixtures.
"""
from __future__ import annotations

import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np

SCRIPT = Path(__file__).with_name("validate-v04-topology-20261129.py")
SPEC = importlib.util.spec_from_file_location("v04_validator", SCRIPT)
V = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(V)

A = np.asarray([[0, 0, 0], [2, 0, 0], [0, 2, 0]], dtype=float)


def tetrahedron() -> np.ndarray:
    vertices = np.asarray([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]], dtype=float)
    return vertices[np.asarray([[0, 2, 1], [0, 1, 3], [1, 2, 3], [2, 0, 3]])]


def write_ascii_stl(path: Path, triangles: np.ndarray) -> None:
    lines = ["solid temporary_regression"]
    for triangle in triangles:
        lines.extend(["facet normal 0 0 0", "outer loop"])
        for p in triangle:
            lines.append("vertex " + " ".join(str(float(x)) for x in p))
        lines.extend(["endloop", "endfacet"])
    lines.append("endsolid temporary_regression")
    path.write_text("\n".join(lines) + "\n", encoding="ascii")


class TriangleIntersectionTests(unittest.TestCase):
    def assert_pair(self, first, second, expected, *, geometric=None, tolerance=1e-9):
        first, second = np.asarray(first, dtype=float), np.asarray(second, dtype=float)
        for x, y in ((first, second), (second, first), (first[::-1], second), (first, second[::-1])):
            self.assertEqual(V._triangle_pair_has_improper_intersection(x, y, tolerance), expected)
            if geometric is not None:
                self.assertEqual(V._triangle_pair_intersects(x, y, tolerance), geometric)
        for backend in ("sweep", "auto"):
            report = V.self_intersection_check(np.asarray([first, second]), backend=backend)
            self.assertEqual(report["status"], "measured", report)
            self.assertIs(report["intersects"], expected, report)
            if not expected:
                self.assertTrue(report["searchComplete"], report)

    def test_crossing_non_coplanar(self):
        self.assert_pair(A, [[.5, .5, -1], [.5, .5, 1], [1.5, .5, 0]], True, geometric=True)

    def test_separated_non_coplanar_overlapping_aabb(self):
        # Parallel planes x+y+z=1 and =2; identical enclosing AABBs.
        self.assert_pair([[1, 0, 0], [0, 1, 0], [0, 0, 1]],
                         [[1, 1, 0], [1, 0, 1], [0, 1, 1]], False, geometric=False)

    def test_coplanar_disjoint_overlapping_aabb_reported_regression(self):
        self.assert_pair(A, [[1.5, 1.5, 0], [3, 1.5, 0], [1.5, 3, 0]], False, geometric=False)

    def test_contained_overlap_with_common_vertex_reported_regression(self):
        self.assert_pair(A, [[0, 0, 0], [1, 0, 0], [0, 1, 0]], True, geometric=True)

    def test_coplanar_overlap_without_shared_vertices(self):
        self.assert_pair(A, [[.2, .2, 0], [1.5, .2, 0], [.2, 1.5, 0]], True, geometric=True)

    def test_legitimate_shared_coplanar_edge(self):
        self.assert_pair(A, [[0, 0, 0], [2, 0, 0], [1, -1, 0]], False, geometric=True)

    def test_legitimate_shared_folded_edge(self):
        self.assert_pair(A, [[0, 0, 0], [2, 0, 0], [1, 1, 1]], False, geometric=True)

    def test_coplanar_overlap_beyond_shared_edge(self):
        self.assert_pair(A, [[0, 0, 0], [2, 0, 0], [.5, .5, 0]], True, geometric=True)

    def test_legitimate_shared_vertex_coplanar(self):
        self.assert_pair(A, [[0, 0, 0], [-1, 0, 0], [0, -1, 0]], False, geometric=True)

    def test_legitimate_shared_vertex_folded(self):
        self.assert_pair(A, [[0, 0, 0], [0, 0, 1], [-1, -1, 1]], False, geometric=True)

    def test_non_coplanar_crossing_beyond_shared_vertex(self):
        self.assert_pair(A, [[0, 0, 0], [1, 1, 1], [1, 1, -1]], True, geometric=True)

    def test_duplicate_same_and_reversed(self):
        self.assert_pair(A, A.copy(), True, geometric=True)
        self.assert_pair(A, A[::-1], True, geometric=True)

    def test_nonadjacent_t_junction_is_not_excluded(self):
        # No exact common simplex: a vertex landing inside an edge is improper.
        self.assert_pair(A, [[1, 0, 0], [1, -1, 0], [2, -1, 0]], True, geometric=True)

    def test_collinear_nonadjacent_edge_contact(self):
        self.assert_pair(A, [[.5, 0, 0], [1.5, 0, 0], [1, -1, 0]], True, geometric=True)

    def test_tolerance_near_coplanar_and_separated(self):
        other = np.asarray([[.2, .2, 0], [1, .2, 0], [.2, 1, 0]], dtype=float)
        other[:, 2] += 5e-10
        self.assertTrue(V._triangle_pair_intersects(A, other, 1e-9))
        other[:, 2] = 5e-8
        self.assertFalse(V._triangle_pair_intersects(A, other, 1e-9))

    def test_rotation_scale_translation_invariance(self):
        # Projection must work in arbitrary planes, not just XY.
        rotation = np.asarray([[1, 2, 3], [2, -3, 1], [3, 1, -2]], dtype=float)
        rotation, _ = np.linalg.qr(rotation)
        overlap = np.asarray([[0, 0, 0], [1, 0, 0], [0, 1, 0]], dtype=float)
        separate = np.asarray([[1.5, 1.5, 0], [3, 1.5, 0], [1.5, 3, 0]], dtype=float)
        for scale in (1e-5, 1, 1e5):
            for shift in (np.zeros(3), np.asarray([10., -20., 30.])):
                first = scale * (A @ rotation) + shift
                for second, expected in ((overlap, True), (separate, False)):
                    transformed = scale * (second @ rotation) + shift
                    tol = V.geometry_tolerance(np.asarray([first, transformed]))
                    self.assertEqual(V._triangle_pair_has_improper_intersection(first, transformed, tol), expected)

    def test_coplanar_random_axis_projection_oracle(self):
        # Independent planar SAT oracle with the REQUIRED in-plane edge normals.
        rng = np.random.default_rng(4419)
        for _ in range(200):
            p, q = rng.normal(size=(3, 2)), rng.normal(size=(3, 2))
            expected = True
            for triangle in (p, q):
                for i in range(3):
                    edge = triangle[(i + 1) % 3] - triangle[i]
                    axis = np.asarray([-edge[1], edge[0]])
                    pp, qq = p @ axis, q @ axis
                    if pp.max() < qq.min() - 1e-10 or qq.max() < pp.min() - 1e-10:
                        expected = False
            p3, q3 = np.column_stack((p, np.zeros(3))), np.column_stack((q, np.zeros(3)))
            self.assertEqual(V._triangle_pair_intersects(p3, q3, 1e-10), expected)

    def test_non_coplanar_random_separating_axis_oracle(self):
        rng = np.random.default_rng(881)
        for _ in range(300):
            a, b = rng.normal(size=(2, 3, 3))
            ae, be = np.roll(a, -1, axis=0) - a, np.roll(b, -1, axis=0) - b
            axes = [np.cross(ae[0], ae[1]), np.cross(be[0], be[1])]
            axes += [np.cross(x, y) for x in ae for y in be]
            expected = True
            for axis in axes:
                norm = float(np.linalg.norm(axis))
                if norm < 1e-12:
                    continue
                p, q = a @ (axis / norm), b @ (axis / norm)
                if p.max() < q.min() - 1e-10 or q.max() < p.min() - 1e-10:
                    expected = False
                    break
            self.assertEqual(V._triangle_pair_intersects(a, b, 1e-10), expected)


class ResourceBoundTests(unittest.TestCase):
    def test_candidate_exhaustion_is_unknown_not_absent(self):
        report = V.self_intersection_check(tetrahedron(), max_candidate_pairs=1, backend="sweep")
        self.assertEqual(report["status"], "unknown")
        self.assertEqual(report["reason"], "candidate_pair_limit")
        self.assertIsNone(report["intersects"])
        self.assertFalse(report["searchComplete"])
        self.assertEqual(report["testedPairs"], 1)

    def test_timeout_is_unknown_not_absent(self):
        with mock.patch.object(V.time, "monotonic", side_effect=[0., 2., 3.]):
            report = V.self_intersection_check(tetrahedron(), timeout_seconds=1)
        self.assertEqual(report["status"], "unknown")
        self.assertEqual(report["reason"], "timeout")
        self.assertIsNone(report["intersects"])
        self.assertFalse(report["searchComplete"])

    def test_backend_failure_is_unknown(self):
        with mock.patch.object(V, "_triangle_pair_has_improper_intersection", side_effect=RuntimeError("test failure")):
            report = V.self_intersection_check(tetrahedron(), backend="sweep")
        self.assertEqual(report["status"], "unknown")
        self.assertIsNone(report["intersects"])
        self.assertIn("test failure", report["error"])

    def test_geometry_ambiguity_is_unknown(self):
        with mock.patch.object(V, "_triangle_pair_has_improper_intersection", side_effect=V.GeometryIndeterminate("test ambiguity")):
            report = V.self_intersection_check(tetrahedron(), backend="sweep")
        self.assertEqual(report["reason"], "numerical_ambiguity")
        self.assertIsNone(report["intersects"])

    def test_degenerate_input_is_inconclusive_even_with_no_pairs(self):
        for tri in ([[0, 0, 0], [1, 0, 0], [2, 0, 0]], [[0, 0, 0]] * 3):
            report = V.self_intersection_check(np.asarray([tri], dtype=float))
            self.assertEqual(report["status"], "unknown")
            self.assertEqual(report["invalidTriangleCount"], 1)
            self.assertIsNone(report["intersects"])

    def test_rtree_and_sweep_same_complete_result(self):
        try:
            import rtree  # noqa: F401
        except ImportError:
            self.skipTest("optional rtree not installed")
        for triangles in (tetrahedron(), np.asarray([A, A / 2]), np.asarray([A, A + 100])):
            sweep = V.self_intersection_check(triangles, backend="sweep")
            rtree = V.self_intersection_check(triangles, backend="rtree")
            self.assertEqual(sweep["status"], rtree["status"])
            self.assertEqual(sweep["intersects"], rtree["intersects"])
            self.assertEqual(sweep["searchComplete"], rtree["searchComplete"])
            self.assertEqual(rtree["backend"], "rtree_3d_aabb")

    def test_invalid_resource_limits_rejected(self):
        for timeout in (0, -1, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                V.self_intersection_check(tetrahedron(), timeout_seconds=timeout)
        with self.assertRaises(ValueError):
            V.self_intersection_check(tetrahedron(), max_candidate_pairs=0)


class TopologyTests(unittest.TestCase):
    def analyze(self, triangles):
        return V.analyze(triangles, "mm", .2, self_intersection_backend="sweep")[0]

    def test_closed_outward_tetrahedron(self):
        analysis = self.analyze(tetrahedron())
        metrics, gates = analysis["metrics"], analysis["gates"]
        for field in ("boundaryEdges", "nonManifoldEdges", "nonManifoldVertices", "inconsistentWindingEdges", "duplicateFacets", "zeroAreaFacets"):
            self.assertEqual(metrics[field], 0, field)
        self.assertEqual(metrics["eulerCharacteristic"], 2)
        self.assertAlmostEqual(metrics["signedVolume"], 1 / 6)
        for field in ("watertight", "isVolume", "positiveOutwardOrientation", "selfIntersectionsMeasuredAndAbsent"):
            self.assertTrue(gates[field], field)

    def test_open_tetrahedron(self):
        analysis = self.analyze(tetrahedron()[:-1])
        self.assertEqual(analysis["metrics"]["boundaryEdges"], 3)
        self.assertEqual(analysis["metrics"]["nonManifoldVertices"], 0)
        self.assertIsNone(analysis["metrics"]["signedVolume"])
        self.assertFalse(analysis["gates"]["watertight"])
        self.assertFalse(analysis["gates"]["isVolume"])

    def test_nonmanifold_edge(self):
        extra = np.asarray([[[0, 0, 0], [1, 0, 0], [0, -1, 0]]], dtype=float)
        analysis = self.analyze(np.concatenate((tetrahedron(), extra)))
        self.assertEqual(analysis["metrics"]["nonManifoldEdges"], 1)
        self.assertGreaterEqual(analysis["metrics"]["nonManifoldVertices"], 2)
        self.assertFalse(analysis["gates"]["watertight"])

    def test_pinched_vertex_disconnected_link(self):
        triangles = np.concatenate((tetrahedron(), -tetrahedron()))
        analysis = self.analyze(triangles)
        self.assertEqual(analysis["metrics"]["nonManifoldVertices"], 1)
        self.assertEqual(analysis["metrics"]["connectedComponents"], 2)
        self.assertFalse(analysis["gates"]["noUnintendedIsolatedShells"])

    def test_inverted_orientation_cannot_be_volume_pass(self):
        analysis = self.analyze(tetrahedron()[:, ::-1])
        self.assertAlmostEqual(analysis["metrics"]["signedVolume"], -1 / 6)
        self.assertTrue(analysis["gates"]["watertight"])
        self.assertTrue(analysis["gates"]["windingConsistent"])
        self.assertFalse(analysis["gates"]["positiveOutwardOrientation"])
        self.assertFalse(analysis["gates"]["isVolume"])

    def test_single_flipped_facet(self):
        triangles = tetrahedron()
        triangles[0] = triangles[0, ::-1]
        analysis = self.analyze(triangles)
        self.assertEqual(analysis["metrics"]["inconsistentWindingEdges"], 3)
        self.assertFalse(analysis["gates"]["windingConsistent"])
        self.assertFalse(analysis["gates"]["isVolume"])

    def test_duplicate_facets_fail_even_reversed(self):
        triangles = tetrahedron()
        analysis = self.analyze(np.concatenate((triangles, triangles[:1, ::-1])))
        self.assertEqual(analysis["metrics"]["duplicateFacets"], 1)
        self.assertFalse(analysis["gates"]["watertight"])
        self.assertTrue(analysis["selfIntersections"]["intersects"])

    def test_degenerate_and_collinear_facets(self):
        for tri, repeat_count in (([[0, 0, 0], [0, 0, 0], [1, 0, 0]], 1),
                                  ([[0, 0, 0], [1, 0, 0], [2, 0, 0]], 1)):
            analysis = self.analyze(np.asarray([tri], dtype=float))
            self.assertEqual(analysis["metrics"]["degenerateFacets"], repeat_count)
            self.assertEqual(analysis["metrics"]["zeroAreaFacets"], 1)
            self.assertFalse(analysis["gates"]["watertight"])
            self.assertFalse(analysis["gates"]["selfIntersectionsMeasuredAndAbsent"])

    def test_feature_edge_diagnostic_cannot_pass_acceptance(self):
        analysis = self.analyze(tetrahedron() * 100)
        feature = analysis["metrics"]["minimumFeatureSize"]
        self.assertTrue(feature["edgeLengthDiagnosticMeetsThreshold"])
        self.assertEqual(feature["status"], "not_measured")
        self.assertFalse(feature["accepted"])
        self.assertFalse(feature["passesProxyThreshold"])
        self.assertFalse(analysis["gates"]["minimumFeatureSizeMeasuredAndAccepted"])
        self.assertFalse(analysis["gates"]["controlledUnitsConfirmed"])

    def test_component_accounting_many_separate_tetrahedra(self):
        triangles = np.concatenate([tetrahedron() + np.asarray([3 * i, 0, 0]) for i in range(40)])
        analysis = self.analyze(triangles)
        self.assertEqual(analysis["metrics"]["connectedComponents"], 40)
        for component in analysis["metrics"]["componentSummaries"]:
            self.assertEqual((component["triangleCount"], component["vertexCount"], component["edgeCount"]), (4, 4, 6))
            self.assertEqual(component["eulerCharacteristic"], 2)

    def test_translate_closed_volume(self):
        analysis = self.analyze(tetrahedron() + [1e6, -1e6, 1e6])
        self.assertAlmostEqual(analysis["metrics"]["signedVolume"], 1 / 6)


class CommandLineTests(unittest.TestCase):
    def run_cli(self, directory: Path, *extra):
        stl = directory / "temporary.stl"
        write_ascii_stl(stl, tetrahedron())
        return subprocess.run(
            [sys.executable, str(SCRIPT), str(stl), "--out-dir", str(directory / "out"),
             "--units", "mm", "--min-feature-size", "0.2", *extra],
            check=False, text=True, capture_output=True, timeout=30,
        )

    def test_legacy_cli_missing_manifest_is_incomplete_and_unclassified(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            completed = self.run_cli(directory)
            self.assertEqual(completed.returncode, 2, completed.stderr)
            receipt = json.loads((directory / "out/v04-topology-receipt.json").read_text())
            self.assertEqual(receipt["revision"], "unclassified")
            self.assertEqual(receipt["artifactKind"], "unclassified")
            self.assertFalse(receipt["hardGateChecks"]["sourceManifestPresent"])
            self.assertIn("source_manifest_missing", receipt["pendingRequirements"])
            self.assertTrue(receipt["automatedTopologyPrecheck"]["passed"])
            self.assertFalse(receipt["g2"]["passed"])
            self.assertFalse(receipt["independentApproval"])
            self.assertFalse(receipt["g3Authorized"])

    def test_classified_cli_binds_sources_without_approval(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            source = directory / "source.json"
            source.write_text('{"kind":"unit-test-source-not-approval"}\n')
            completed = self.run_cli(directory, "--source-manifest", str(source),
                                     "--revision", "synthetic-test-r1", "--artifact-kind", "synthetic_regression_fixture",
                                     "--self-intersection-timeout-seconds", "2",
                                     "--self-intersection-max-candidate-pairs", "100", "--self-intersection-backend", "sweep")
            self.assertEqual(completed.returncode, 2, completed.stderr)
            receipt = json.loads((directory / "out/v04-topology-receipt.json").read_text())
            manifest = json.loads((directory / "out/v04-validation-manifest.json").read_text())
            connectivity = json.loads((directory / "out/v04-connectivity-report.json").read_text())
            self.assertEqual(receipt["revision"], "synthetic-test-r1")
            self.assertEqual(receipt["artifactKind"], "synthetic_regression_fixture")
            self.assertEqual(connectivity["revision"], "synthetic-test-r1")
            self.assertEqual(receipt["sourceManifest"]["sha256"], V.sha256_file(source))
            self.assertEqual(receipt["validator"]["sha256"], V.sha256_file(SCRIPT))
            self.assertEqual(manifest["files"]["topologyReceipt"]["sha256"], V.sha256_file(directory / "out/v04-topology-receipt.json"))
            self.assertTrue(receipt["hardGateChecks"]["sourceManifestPresent"])
            self.assertFalse(receipt["hardGateChecks"]["controlledSourceConfirmed"])
            self.assertFalse(receipt["g2"]["passed"])
            for document in (receipt, manifest, connectivity):
                self.assertIs(document["independentApproval"], False)
                self.assertIs(document["g3Authorized"], False)

    def test_cli_bounds_reject_nonfinite_timeout(self):
        with tempfile.TemporaryDirectory() as tmp:
            completed = self.run_cli(Path(tmp), "--self-intersection-timeout-seconds", "nan")
            self.assertNotEqual(completed.returncode, 0)
            self.assertIn("positive and finite", completed.stderr)

    def test_output_overwrite_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            first = self.run_cli(directory)
            self.assertEqual(first.returncode, 2)
            path = directory / "out/v04-topology-receipt.json"
            original = path.read_bytes()
            second = self.run_cli(directory)
            self.assertIn("refusing to overwrite", second.stderr)
            self.assertEqual(path.read_bytes(), original)

    def test_output_containing_input_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            completed = self.run_cli(directory, "--out-dir", str(directory))
            self.assertIn("must not contain", completed.stderr)

    def test_strict_ascii_rejects_vertices_outside_facets(self):
        junk = b"solid junk\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendsolid junk\n"
        self.assertIsNone(V.parse_ascii(junk))

    def test_strict_ascii_rejects_missing_structure_extra_vertex_and_nonfinite_normal(self):
        valid = b"solid x\nfacet normal 0 0 0\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid x\n"
        self.assertEqual(len(V.parse_ascii(valid)), 3)
        for data in (valid.replace(b"outer loop\n", b""), valid.replace(b"endfacet\n", b""),
                     valid.replace(b"endloop", b"vertex 1 1 0\nendloop"),
                     valid + b"vertex 2 2 2\n", valid.replace(b"endsolid x", b"")):
            self.assertIsNone(V.parse_ascii(data))
        with self.assertRaisesRegex(SystemExit, "non-finite facet normal"):
            V.parse_ascii(valid.replace(b"normal 0 0 0", b"normal nan 0 0"))

    def test_load_ascii_and_exact_binary(self):
        with tempfile.TemporaryDirectory() as tmp:
            import struct
            path = Path(tmp) / "mesh.stl"
            original = tetrahedron()
            write_ascii_stl(path, original)
            loaded, encoding = V.load_triangles(path)
            self.assertEqual(encoding, "ascii")
            np.testing.assert_array_equal(loaded, original)
            data = b"binary regression".ljust(80, b" ") + struct.pack("<I", len(original))
            for triangle in original:
                data += struct.pack("<12fH", 0., 0., 0., *triangle.flatten(), 0)
            path.write_bytes(data)
            loaded, encoding = V.load_triangles(path)
            self.assertEqual(encoding, "binary-little-endian")
            np.testing.assert_array_equal(loaded, original)


class SourceBindingTests(unittest.TestCase):
    def test_supported_reconstructed_manifest_verified_but_not_approved(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "geometry").mkdir()
            stl = root / "geometry/mesh.stl"
            write_ascii_stl(stl, tetrahedron())
            source = root / "MANIFEST.json"
            data = {"artifactKind": "reconstructed_study", "revision": "test-r2",
                    "artifacts": {"stl": {"path": "geometry/mesh.stl", "sha256": V.sha256_file(stl), "bytes": stl.stat().st_size}}}
            source.write_text(json.dumps(data))
            binding = V.source_manifest_binding(source, stl, V.sha256_file(stl), "test-r2", "reconstructed_study")
            self.assertTrue(binding["verified"], binding)
            self.assertFalse(binding["controlledSourceConfirmed"])
            for key, invalid in (("sha256", "0" * 64), ("bytes", 1), ("path", "geometry/missing.stl")):
                original = data["artifacts"]["stl"][key]
                data["artifacts"]["stl"][key] = invalid
                source.write_text(json.dumps(data))
                binding = V.source_manifest_binding(source, stl, V.sha256_file(stl), "test-r2", "reconstructed_study")
                self.assertFalse(binding["verified"], (key, binding))
                self.assertEqual(binding["status"], "failed")
                data["artifacts"]["stl"][key] = original
            source.write_text(json.dumps(data))
            binding = V.source_manifest_binding(source, stl, V.sha256_file(stl), "wrong-revision", "reconstructed_study")
            self.assertFalse(binding["verified"])

    def test_missing_unknown_and_invalid_manifest_incomplete_or_failed(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            stl = root / "mesh.stl"
            write_ascii_stl(stl, tetrahedron())
            source = root / "MANIFEST.json"
            source.write_text('{}')
            for path in (None, source):
                binding = V.source_manifest_binding(path, stl, V.sha256_file(stl), "r", "regenerated_study")
                self.assertEqual(binding["status"], "incomplete")
                self.assertFalse(binding["verified"])
            source.write_text('not-json')
            binding = V.source_manifest_binding(source, stl, V.sha256_file(stl), "r", "regenerated_study")
            self.assertEqual(binding["status"], "failed")


class RecoveredFixtureTests(unittest.TestCase):
    def test_hash_pinned_corpus_expectations_when_available(self):
        root = SCRIPT.parent.parent / "server/fixtures/mesh-regression"
        manifest_path = root / "manifest.json"
        if not manifest_path.is_file():
            self.skipTest("separately owned recovered fixture corpus not present")
        manifest = json.loads(manifest_path.read_text())
        mappings = {
            "boundaryEdgeCount": "boundaryEdges",
            "combinatoriallyWatertight": "watertight",
            "consistentlyWound": "windingConsistent",
            "degenerateFacetCount": "degenerateFacets",
            "duplicateFacetCount": "duplicateFacets",
            "edgeConnectedComponentCount": "connectedComponents",
            "edgeCount": "edgeCount", "eulerCharacteristic": "eulerCharacteristic",
            "exactUniqueVertexCount": "exactUniqueVertexCount",
            "nonManifoldEdgeCount": "nonManifoldEdges",
            "nonManifoldVertexCount": "nonManifoldVertices",
            "inconsistentWindingEdgeCount": "inconsistentWindingEdges",
            "signedVolumeRawCubedUnits": "signedVolume", "triangleCount": "triangleCount",
        }
        rejected = measured = 0
        for fixture in manifest["fixtures"]:
            with self.subTest(fixture=fixture["id"]):
                path = root / fixture["path"]
                self.assertEqual(V.sha256_file(path), fixture["sha256"])
                if fixture["expected_rejection"]:
                    with self.assertRaises(SystemExit):
                        V.load_triangles(path)
                    rejected += 1
                    continue
                triangles, encoding = V.load_triangles(path)
                analysis, _ = V.analyze(triangles, "declared-test-units-only", .2, self_intersection_backend="sweep")
                for historical_key, current_key in mappings.items():
                    if historical_key not in fixture["expected_metrics"]:
                        continue
                    expected = fixture["expected_metrics"][historical_key]
                    actual = analysis["gates"].get(current_key, analysis["metrics"].get(current_key))
                    self.assertEqual(actual, expected, historical_key)
                if "encoding" in fixture["expected_metrics"]:
                    self.assertEqual(encoding, fixture["expected_metrics"]["encoding"])
                if "authored_expectations" in fixture:
                    self.assertIs(analysis["selfIntersections"]["intersects"],
                                  fixture["authored_expectations"]["expected_self_intersection_pair_count"] > 0)
                measured += 1
        self.assertEqual(rejected, 5)
        self.assertEqual(measured, 11)


if __name__ == "__main__":
    unittest.main()
