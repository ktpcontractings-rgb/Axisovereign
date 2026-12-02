#!/usr/bin/env python3
"""Measure an STL without repair and produce a fail-closed internal receipt.

Required legacy arguments remain: STL --out-dir DIR --units UNITS
--min-feature-size NUMBER. Use --revision and --artifact-kind to identify the
actual input; no historic revision or engineering approval is inferred.

The intersection backend is an optional Rtree AABB index (not a geometry oracle),
with a bounded sweep fallback. Narrow phase uses plane sections and explicit
coplanar 2D clipping. Only intersection confined to an exact shared simplex is
excluded. Exhausted bounds, degenerate input, or numerical ambiguity are UNKNOWN,
never measured absence. Wall/strut metrology and controlled acceptance are not
implemented; edge lengths cannot pass the minimum-feature gate.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import struct
import time
from collections import Counter, defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, NoReturn

import numpy as np

SCHEMA_VERSION = "axi-v04-topology-receipt/1.1.0"
REVISION = "unclassified"  # Compatibility symbol; deliberately not a historic v0.4 label.
ARTIFACT_KINDS = ("unclassified", "synthetic_regression_fixture", "regenerated_study", "reconstructed_study")
DEFAULT_INTERSECTION_TIMEOUT = 120.0
DEFAULT_MAX_CANDIDATE_PAIRS = 5_000_000
INTERSECTION_METHOD = "aabb_broadphase_plane_sections_coplanar_2d_clipping_shared_simplex"


class GeometryIndeterminate(RuntimeError):
    """The floating-point geometry cannot support a definitive absence claim."""


class ResourceBound(RuntimeError):
    """A declared resource bound was reached before the search completed."""


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def fail(message: str) -> NoReturn:
    raise SystemExit(f"ERROR: {message}")


def parse_ascii(data: bytes) -> list[np.ndarray] | None:
    try:
        text = data.decode("ascii")
    except UnicodeDecodeError:
        return None
    lines = [line.strip().split() for line in text.splitlines() if line.strip()]
    if len(lines) < 2 or not lines[0] or lines[0][0].lower() != "solid":
        return None
    rows: list[np.ndarray] = []
    i = 1
    while i < len(lines) and lines[i][0].lower() != "endsolid":
        # Strict line-oriented STL grammar. No vertex extraction from junk,
        # missing facet headers, extra vertices, or unterminated loops.
        if i + 6 >= len(lines):
            return None
        header = lines[i]
        if len(header) != 5 or [v.lower() for v in header[:2]] != ["facet", "normal"]:
            return None
        try:
            normal = np.asarray([float(v) for v in header[2:]], dtype=float)
        except ValueError:
            return None
        if not np.all(np.isfinite(normal)):
            fail("ASCII STL contains a non-finite facet normal.")
        if [v.lower() for v in lines[i + 1]] != ["outer", "loop"]:
            return None
        for fields in lines[i + 2:i + 5]:
            if len(fields) != 4 or fields[0].lower() != "vertex":
                return None
            try:
                xyz = np.asarray([float(v) for v in fields[1:]], dtype=float)
            except ValueError:
                return None
            if not np.all(np.isfinite(xyz)):
                fail("STL contains non-finite vertex coordinates.")
            rows.append(xyz)
        if [v.lower() for v in lines[i + 5]] != ["endloop"] or [v.lower() for v in lines[i + 6]] != ["endfacet"]:
            return None
        i += 7
    if not rows or i != len(lines) - 1 or lines[i][0].lower() != "endsolid":
        return None
    return rows


def parse_binary(data: bytes) -> list[np.ndarray] | None:
    if len(data) < 84:
        return None
    count = struct.unpack_from("<I", data, 80)[0]
    if 84 + count * 50 != len(data) or count == 0:
        return None
    rows: list[np.ndarray] = []
    for i in range(count):
        values = struct.unpack_from("<9f", data, 84 + i * 50 + 12)
        for j in range(0, 9, 3):
            xyz = np.asarray(values[j:j + 3], dtype=float)
            if not np.all(np.isfinite(xyz)):
                fail("STL contains non-finite vertex coordinates.")
            rows.append(xyz)
    return rows


def load_triangles(path: Path) -> tuple[np.ndarray, str]:
    data = path.read_bytes()
    rows = parse_binary(data)
    encoding = "binary-little-endian"
    if rows is None:
        rows = parse_ascii(data)
        encoding = "ascii"
    if rows is None:
        fail("Could not parse STL as exact-length binary or supported ASCII STL.")
    return np.asarray(rows, dtype=float).reshape((-1, 3, 3)), encoding


def vertex_key(v: np.ndarray) -> tuple[float, float, float]:
    # Exact identity only. The intersection tolerance is NOT a welding tolerance.
    return tuple(0.0 if x == 0 else float(x) for x in v)


def edge_key(a: int, b: int) -> tuple[int, int]:
    return (a, b) if a < b else (b, a)


def connected_components(faces: list[tuple[int, int, int]], edges: dict[tuple[int, int], list[int]]) -> list[list[int]]:
    """O(F + E) face connectivity, including highly nonmanifold edges.

    A star suffices to connect an edge's incident faces; no quadratic clique.
    """
    adjacency: list[list[int]] = [[] for _ in faces]
    for linked in edges.values():
        if linked:
            first = linked[0]
            for other in linked[1:]:
                if other != first:
                    adjacency[first].append(other)
                    adjacency[other].append(first)
    seen = bytearray(len(faces))
    components: list[list[int]] = []
    for start in range(len(faces)):
        if seen[start]:
            continue
        group: list[int] = []
        q = deque([start])
        seen[start] = 1
        while q:
            current = q.popleft()
            group.append(current)
            for nxt in adjacency[current]:
                if not seen[nxt]:
                    seen[nxt] = 1
                    q.append(nxt)
        components.append(group)
    return sorted(components, key=len, reverse=True)


def geometry_tolerance(triangles: np.ndarray) -> float:
    """Coordinate-distance tolerance: size term plus floating-point roundoff.

    Translation does not inflate the relative-size term; the roundoff floor
    honestly reflects precision lost at very large absolute coordinates.
    """
    flat = triangles.reshape((-1, 3))
    size = float(np.max(np.ptp(flat, axis=0))) if len(flat) else 0.0
    absolute = float(np.max(np.abs(flat))) if len(flat) else 0.0
    return max(1e-12, 1e-9 * size, 32 * np.finfo(float).eps * absolute)


def _cross2(a: np.ndarray, b: np.ndarray) -> float:
    return float(a[0] * b[1] - a[1] * b[0])


def _coplanar_intersection(first: np.ndarray, second: np.ndarray, normal: np.ndarray, tolerance: float) -> list[np.ndarray]:
    """Clip a triangle against the other's 2D halfplanes, keeping 3D witnesses.

    Dropping the dominant normal coordinate avoids ill-conditioned projection.
    Signed side distances (length units) within tolerance are snapped to zero;
    collinear contact and points are retained. Unlike 3D edge-cross SAT alone,
    these in-plane constraints distinguish disjoint coplanar triangles.
    """
    drop = int(np.argmax(np.abs(normal)))
    keep = [i for i in range(3) if i != drop]
    first2 = first[:, keep]
    second2 = second[:, keep]
    orientation = _cross2(second2[1] - second2[0], second2[2] - second2[0])
    if orientation == 0:
        raise GeometryIndeterminate("coplanar projection collapsed")
    sign = 1.0 if orientation > 0 else -1.0
    polygon = [(p.copy(), p2.copy()) for p, p2 in zip(first, first2)]
    for i in range(3):
        a, b = second2[i], second2[(i + 1) % 3]
        edge = b - a
        length = float(np.linalg.norm(edge))
        if length <= tolerance:
            raise GeometryIndeterminate("coplanar edge below tolerance")

        def distance(p: np.ndarray) -> float:
            d = sign * _cross2(edge, p - a) / length
            return 0.0 if abs(d) <= tolerance else d

        if not polygon:
            break
        output: list[tuple[np.ndarray, np.ndarray]] = []
        previous, previous2 = polygon[-1]
        dp = distance(previous2)
        for current, current2 in polygon:
            dc = distance(current2)
            if (dp >= 0) != (dc >= 0):
                denominator = dp - dc
                if denominator == 0:
                    raise GeometryIndeterminate("coplanar clipping denominator vanished")
                t = dp / denominator
                output.append((previous + t * (current - previous), previous2 + t * (current2 - previous2)))
            if dc >= 0:
                output.append((current, current2))
            previous, previous2, dp = current, current2, dc
        polygon = output
    return [p for p, _ in polygon]


def _plane_section(triangle: np.ndarray, distances: np.ndarray, tolerance: float) -> list[np.ndarray]:
    distances = distances.copy()
    distances[np.abs(distances) <= tolerance] = 0.0
    points = [triangle[i] for i in range(3) if distances[i] == 0]
    for i, j in ((0, 1), (1, 2), (2, 0)):
        if (distances[i] < 0 < distances[j]) or (distances[j] < 0 < distances[i]):
            t = distances[i] / (distances[i] - distances[j])
            points.append(triangle[i] + t * (triangle[j] - triangle[i]))
    return points


def _intersection_witnesses(first: np.ndarray, second: np.ndarray, tolerance: float) -> list[np.ndarray]:
    """Return endpoints/vertices spanning the convex triangle intersection.

    Local coordinates mitigate cancellation. Degenerate/ill-conditioned cases
    raise, allowing callers to emit UNKNOWN rather than claim absent.
    """
    origin = first[0]
    a, b = first - origin, second - origin
    ea, eb = a[1:] - a[0], b[1:] - b[0]
    na, nb = np.cross(ea[0], ea[1]), np.cross(eb[0], eb[1])
    la, lb = float(np.linalg.norm(na)), float(np.linalg.norm(nb))
    sa = max(float(np.linalg.norm(ea[0])), float(np.linalg.norm(ea[1])), float(np.linalg.norm(a[2] - a[1])))
    sb = max(float(np.linalg.norm(eb[0])), float(np.linalg.norm(eb[1])), float(np.linalg.norm(b[2] - b[1])))
    if la <= tolerance * sa or lb <= tolerance * sb:
        raise GeometryIndeterminate("degenerate or sub-tolerance-altitude triangle")
    na, nb = na / la, nb / lb
    da = (a - b[0]) @ nb
    db = b @ na
    if (np.all(da > tolerance) or np.all(da < -tolerance)
            or np.all(db > tolerance) or np.all(db < -tolerance)):
        return []
    if np.all(np.abs(da) <= tolerance) and np.all(np.abs(db) <= tolerance):
        # For near-coplanar triangles, project to the first plane. No exact
        # geometric separation smaller than the declared tolerance is claimed.
        b_projected = b - np.outer(db, na)
        return [p + origin for p in _coplanar_intersection(a, b_projected, na, tolerance)]
    direction = np.cross(na, nb)
    norm = float(np.linalg.norm(direction))
    if norm <= 64 * np.finfo(float).eps:
        raise GeometryIndeterminate("nearly parallel planes outside coplanar tolerance")
    direction /= norm
    section_a = _plane_section(a, da, tolerance)
    section_b = _plane_section(b, db, tolerance)
    if not section_a or not section_b:
        return []
    pa, pb = np.asarray(section_a) @ direction, np.asarray(section_b) @ direction
    low, high = max(float(np.min(pa)), float(np.min(pb))), min(float(np.max(pa)), float(np.max(pb)))
    if high < low - tolerance:
        return []
    if high < low:
        low = high = (low + high) / 2
    anchor = section_a[0]
    offset = float(np.dot(anchor, direction))
    return [anchor + (v - offset) * direction + origin for v in (low, high)]


def _triangle_pair_intersects(first: np.ndarray, second: np.ndarray, tolerance: float) -> bool:
    """Closed-triangle intersection, including valid shared adjacency contacts."""
    return bool(_intersection_witnesses(np.asarray(first, dtype=float), np.asarray(second, dtype=float), tolerance))


def _point_on_shared_simplex(point: np.ndarray, shared: list[np.ndarray], tolerance: float) -> bool:
    if len(shared) == 1:
        return float(np.linalg.norm(point - shared[0])) <= tolerance
    if len(shared) == 2:
        edge = shared[1] - shared[0]
        length2 = float(np.dot(edge, edge))
        if length2 == 0:
            return float(np.linalg.norm(point - shared[0])) <= tolerance
        t = max(0.0, min(1.0, float(np.dot(point - shared[0], edge)) / length2))
        return float(np.linalg.norm(point - (shared[0] + t * edge))) <= tolerance
    return False  # Duplicate triangles are not valid adjacency.


def _triangle_pair_has_improper_intersection(first: np.ndarray, second: np.ndarray, tolerance: float) -> bool:
    shared = [p for p in first if any(np.array_equal(p, q) for q in second)]
    if len(shared) == 3:
        return True
    witnesses = _intersection_witnesses(first, second, tolerance)
    if not witnesses:
        return False
    # Intersection of convex triangles is convex: all its spanning vertices
    # lying in a shared point/segment implies the entire intersection lies there.
    # Four distance tolerances account for projection and clipping roundoff.
    return not (shared and all(_point_on_shared_simplex(p, shared, 4 * tolerance) for p in witnesses))


def self_intersection_check(
    triangles: np.ndarray,
    timeout_seconds: float = DEFAULT_INTERSECTION_TIMEOUT,
    max_candidate_pairs: int = DEFAULT_MAX_CANDIDATE_PAIRS,
    *,
    backend: str = "auto",
) -> dict[str, Any]:
    """Bounded complete broadphase; early presence witness or honest UNKNOWN.

    Rtree is only an AABB candidate source; all geometry is checked here. The
    dependency-free sweep fallback is also bounded, including rejected scans.
    Time is a cooperative wall-clock limit, checked during index build/queries
    and every pair; a single native call is not forcibly preempted.
    """
    started = time.monotonic()
    triangles = np.asarray(triangles, dtype=float)
    if triangles.ndim != 3 or triangles.shape[1:] != (3, 3) or not np.all(np.isfinite(triangles)):
        raise ValueError("triangles must be a finite (N,3,3) array")
    if not math.isfinite(timeout_seconds) or timeout_seconds <= 0 or max_candidate_pairs < 1:
        raise ValueError("intersection resource bounds must be positive and finite")
    if backend not in ("auto", "rtree", "sweep"):
        raise ValueError("backend must be auto, rtree or sweep")
    tolerance = geometry_tolerance(triangles)
    report: dict[str, Any] = {
        "status": "unknown", "intersects": None, "intersectingPair": None,
        "searchComplete": False, "candidatePairs": 0, "testedPairs": 0,
        "excludedSharedSimplexPairs": 0, "broadphaseComparisons": 0,
        "aabbQueriesCompleted": 0, "triangleCount": len(triangles),
        "method": INTERSECTION_METHOD, "backend": "not_selected",
        "timeoutSeconds": timeout_seconds, "maxCandidatePairs": max_candidate_pairs,
        "tolerance": tolerance, "toleranceUnits": "declared coordinate units",
        "tolerancePolicy": "max(1e-12, 1e-9*maximum_extent, 32*float64_epsilon*maximum_absolute_coordinate); exact identity for shared simplices",
        "claim": "Floating-point geometric screening within declared tolerance; not exact-arithmetic certification.",
        "sharedSimplexRoundoffTolerance": 4 * tolerance,
        "phase": "preprocessing",
    }

    def finish(reason: str, *, intersects: bool | None = None, complete: bool = False) -> dict[str, Any]:
        report.update(status="measured" if intersects is not None else "unknown",
                      intersects=intersects, searchComplete=complete, reason=reason,
                      elapsedSeconds=time.monotonic() - started)
        return report

    def check_time() -> None:
        if time.monotonic() - started >= timeout_seconds:
            raise ResourceBound("timeout")

    def check_pair(i: int, j: int) -> bool:
        check_time()
        if report["candidatePairs"] >= max_candidate_pairs:
            raise ResourceBound("candidate_pair_limit")
        report["candidatePairs"] += 1
        report["testedPairs"] += 1
        intersects = _triangle_pair_has_improper_intersection(triangles[i], triangles[j], tolerance)
        if not intersects:
            # Count only actual shared-simplex exclusions, not all disjoint pairs.
            if any(np.array_equal(a, b) for a in triangles[i] for b in triangles[j]):
                report["excludedSharedSimplexPairs"] += 1
        else:
            report["intersectingPair"] = [int(i), int(j)]
        return intersects

    index = None
    try:
        check_time()
        if len(triangles) == 0:
            return finish("empty_input")
        spans = triangles[:, 1:] - triangles[:, :1]
        area2 = np.linalg.norm(np.cross(spans[:, 0], spans[:, 1]), axis=1)
        longest = np.maximum(np.linalg.norm(spans[:, 0], axis=1), np.linalg.norm(spans[:, 1], axis=1))
        longest = np.maximum(longest, np.linalg.norm(triangles[:, 2] - triangles[:, 1], axis=1))
        invalid = area2 <= tolerance * longest
        if np.any(invalid):
            report["invalidTriangleCount"] = int(np.count_nonzero(invalid))
            report["invalidTriangleExamples"] = np.flatnonzero(invalid)[:20].tolist()
            return finish("degenerate_or_sub_tolerance_altitude_input")
        if len(triangles) < 2:
            return finish("complete_search", intersects=False, complete=True)
        lower, upper = np.min(triangles, axis=1), np.max(triangles, axis=1)
        check_time()
        rtree_index = None
        if backend != "sweep":
            try:
                from rtree import index as rtree_index
            except ImportError:
                if backend == "rtree":
                    return finish("requested_rtree_backend_unavailable")
                report["backendFallbackReason"] = "rtree_unavailable"
        if rtree_index is not None:
            report["backend"] = "rtree_3d_aabb"
            properties = rtree_index.Property()
            properties.dimension = 3
            report["phase"] = "index_build"

            def entries():
                for i in range(len(triangles)):
                    if i % 256 == 0:
                        check_time()
                    yield i, (*lower[i], *upper[i]), None

            try:
                index = rtree_index.Index(entries(), properties=properties)
            except Exception as exc:
                # libspatialindex can replace an exception from the stream's
                # first item with an "empty stream" error. Preserve the bound.
                if time.monotonic() - started >= timeout_seconds:
                    raise ResourceBound("timeout") from exc
                raise
            check_time()
            report["phase"] = "pair_traversal"
            for i in range(len(triangles)):
                check_time()
                # Expand one query only, matching the sweep's distance tolerance.
                for j in index.intersection((* (lower[i] - tolerance), * (upper[i] + tolerance))):
                    check_time()
                    report["broadphaseComparisons"] += 1
                    if j > i and check_pair(i, j):
                        return finish("intersection_witness_found", intersects=True)
                report["aabbQueriesCompleted"] += 1
        else:
            report["backend"] = "bounded_aabb_sweep"
            # Sweep the widest dimension to reduce typical active-list size.
            report["phase"] = "pair_traversal"
            axis = int(np.argmax(np.ptp(triangles.reshape((-1, 3)), axis=0)))
            report["sweepAxis"] = axis
            order = np.argsort(lower[:, axis], kind="stable")
            active: list[int] = []
            for raw_i in order:
                check_time()
                i = int(raw_i)
                still_active = []
                for j in active:
                    check_time()
                    report["broadphaseComparisons"] += 1
                    if upper[j, axis] < lower[i, axis] - tolerance:
                        continue
                    still_active.append(j)
                    if (np.all(lower[i] <= upper[j] + tolerance)
                            and np.all(lower[j] <= upper[i] + tolerance)
                            and check_pair(j, i)):
                        return finish("intersection_witness_found", intersects=True)
                still_active.append(i)
                active = still_active
                report["aabbQueriesCompleted"] += 1
        check_time()
        return finish("complete_search", intersects=False, complete=True)
    except ResourceBound as exc:
        return finish(str(exc))
    except GeometryIndeterminate as exc:
        report["numericalDetail"] = str(exc)
        return finish("numerical_ambiguity")
    except Exception as exc:
        # Native-index failures and unexpected geometry errors never become a
        # measured absence. The receipt retains the precise failure diagnostic.
        report["error"] = f"{type(exc).__name__}: {exc}"
        return finish("backend_or_geometry_error")
    finally:
        if index is not None:
            index.close()


def _nonmanifold_vertex_count(faces: list[tuple[int, int, int]], vertex_count: int) -> int:
    """Build each vertex's link once: a connected cycle or boundary path.

    Total link edges are 3F, not V scans over all mesh edges. Link multiplicity,
    degree >2, disconnected links, and malformed faces are rejected.
    """
    links: list[list[tuple[int, int]]] = [[] for _ in range(vertex_count)]
    malformed: set[int] = set()
    for a, b, c in faces:
        if len({a, b, c}) != 3:
            malformed.update((a, b, c))
            continue
        links[a].append(edge_key(b, c))
        links[b].append(edge_key(c, a))
        links[c].append(edge_key(a, b))
    invalid = 0
    for vertex, link in enumerate(links):
        if vertex in malformed or len(set(link)) != len(link) or not link:
            invalid += 1
            continue
        adjacency: dict[int, list[int]] = defaultdict(list)
        for a, b in link:
            adjacency[a].append(b)
            adjacency[b].append(a)
        degrees = [len(neighbors) for neighbors in adjacency.values()]
        if any(d > 2 for d in degrees) or sum(d == 1 for d in degrees) not in (0, 2):
            invalid += 1
            continue
        seen = set()
        q = [next(iter(adjacency))]
        while q:
            current = q.pop()
            if current not in seen:
                seen.add(current)
                q.extend(n for n in adjacency[current] if n not in seen)
        if len(seen) != len(adjacency):
            invalid += 1
    return invalid


def analyze(
    triangles: np.ndarray, units: str, min_feature_size: float, *,
    revision: str = REVISION, artifact_kind: str = "unclassified",
    self_intersection_timeout_seconds: float = DEFAULT_INTERSECTION_TIMEOUT,
    self_intersection_max_candidate_pairs: int = DEFAULT_MAX_CANDIDATE_PAIRS,
    self_intersection_backend: str = "auto",
) -> tuple[dict[str, Any], dict[str, Any]]:
    triangles = np.asarray(triangles, dtype=float)
    if triangles.ndim != 3 or triangles.shape[1:] != (3, 3) or not len(triangles) or not np.all(np.isfinite(triangles)):
        raise ValueError("analysis requires a nonempty finite (N,3,3) triangle array")
    if not units.strip() or min_feature_size <= 0 or not math.isfinite(min_feature_size):
        raise ValueError("units and a positive finite feature threshold are required")
    vertex_ids: dict[tuple[float, float, float], int] = {}
    vertices: list[np.ndarray] = []
    faces: list[tuple[int, int, int]] = []
    for tri in triangles:
        ids = []
        for vertex in tri:
            key = vertex_key(vertex)
            if key not in vertex_ids:
                vertex_ids[key] = len(vertices)
                vertices.append(vertex)
            ids.append(vertex_ids[key])
        faces.append(tuple(ids))

    edges: dict[tuple[int, int], list[int]] = defaultdict(list)
    directed: dict[tuple[int, int], list[int]] = defaultdict(list)
    canonical_faces: set[tuple[int, int, int]] = set()
    duplicate_count = degenerate_count = zero_area_count = 0
    signed_volume_by_face: list[float] = []
    # A nearby reference reduces signed-volume cancellation under translation.
    volume_origin = np.mean(np.asarray(vertices), axis=0)
    for fi, (a, b, c) in enumerate(faces):
        canonical = tuple(sorted((a, b, c)))
        duplicate_count += canonical in canonical_faces
        canonical_faces.add(canonical)
        va, vb, vc = vertices[a], vertices[b], vertices[c]
        area2 = float(np.linalg.norm(np.cross(vb - va, vc - va)))
        degenerate_count += len({a, b, c}) < 3 or area2 == 0
        zero_area_count += area2 == 0
        signed_volume_by_face.append(float(np.dot(va - volume_origin, np.cross(vb - volume_origin, vc - volume_origin)) / 6.0))
        for x, y in ((a, b), (b, c), (c, a)):
            key = edge_key(x, y)
            edges[key].append(fi)
            directed[key].append(1 if (x, y) == key else -1)

    boundary_edges = sum(len(v) == 1 for v in edges.values())
    non_manifold_edges = sum(len(v) > 2 for v in edges.values())
    inconsistent_winding = sum(len(v) == 2 and v[0] == v[1] for v in directed.values())
    components = connected_components(faces, edges)
    face_component = np.empty(len(faces), dtype=np.int64)
    comp_vertex_sets: list[set[int]] = []
    comp_volumes = []
    for ci, component in enumerate(components):
        face_component[component] = ci
        comp_vertex_sets.append({v for fi in component for v in faces[fi]})
        comp_volumes.append(math.fsum(signed_volume_by_face[fi] for fi in component))
    comp_edge_counts = Counter()
    comp_boundary_counts = Counter()
    comp_nonmanifold_counts = Counter()
    comp_winding_counts = Counter()
    # Every edge belongs to one face component; count it in exactly one pass.
    for edge, linked in edges.items():
        ci = int(face_component[linked[0]])
        comp_edge_counts[ci] += 1
        comp_boundary_counts[ci] += len(linked) == 1
        comp_nonmanifold_counts[ci] += len(linked) > 2
        signs = directed[edge]
        comp_winding_counts[ci] += len(signs) == 2 and signs[0] == signs[1]
    component_details = []
    for ci, component in enumerate(components):
        closed_oriented = comp_boundary_counts[ci] == 0 and comp_nonmanifold_counts[ci] == 0 and comp_winding_counts[ci] == 0
        component_details.append({
            "triangleCount": len(component), "vertexCount": len(comp_vertex_sets[ci]),
            "edgeCount": comp_edge_counts[ci],
            "eulerCharacteristic": len(comp_vertex_sets[ci]) - comp_edge_counts[ci] + len(component),
            "boundaryEdges": comp_boundary_counts[ci], "nonManifoldEdges": comp_nonmanifold_counts[ci],
            "inconsistentWindingEdges": comp_winding_counts[ci],
            "signedVolume": comp_volumes[ci] if closed_oriented else None,
            "positiveSignedVolume": closed_oriented and comp_volumes[ci] > 0,
        })
    non_manifold_vertices = _nonmanifold_vertex_count(faces, len(vertices))
    self_intersections = self_intersection_check(
        triangles, self_intersection_timeout_seconds, self_intersection_max_candidate_pairs,
        backend=self_intersection_backend,
    )
    array_vertices = np.asarray(vertices)
    min_edge = min((float(np.linalg.norm(vertices[a] - vertices[b])) for a, b in edges), default=0.0)
    minimum_feature = {
        "status": "not_measured", "threshold": min_feature_size,
        "thresholdAuthority": "pending_controlled_requirement_confirmation",
        "minimumUniqueEdgeLength": min_edge,
        "edgeLengthDiagnosticMeetsThreshold": min_edge >= min_feature_size,
        "edgeLengthIsAcceptanceEvidence": False,
        "passesProxyThreshold": False,  # Retained compatibility key, never an acceptance proxy.
        "accepted": False,
        "limitation": "Triangle edge length is a tessellation diagnostic only. No wall/strut thickness metrology or controlled process-specific acceptance is provided.",
    }
    absent = self_intersections["status"] == "measured" and self_intersections["intersects"] is False and self_intersections["searchComplete"]
    unintended_shells = len(components) != 1
    watertight = (boundary_edges == non_manifold_edges == non_manifold_vertices == 0
                  and degenerate_count == zero_area_count == duplicate_count == 0)
    positive_orientation = all(c["positiveSignedVolume"] for c in component_details)
    metrics = {
        "triangleCount": len(faces), "exactUniqueVertexCount": len(vertices), "edgeCount": len(edges),
        "boundaryEdges": boundary_edges, "nonManifoldEdges": non_manifold_edges,
        "nonManifoldVertices": non_manifold_vertices, "inconsistentWindingEdges": inconsistent_winding,
        "duplicateFacets": duplicate_count, "degenerateFacets": degenerate_count,
        "zeroAreaFacets": zero_area_count, "connectedComponents": len(components),
        "componentSummaries": component_details,
        "eulerCharacteristic": len(vertices) - len(edges) + len(faces),
        "signedVolume": math.fsum(comp_volumes) if watertight and inconsistent_winding == 0 else None,
        "bounds": {"min": array_vertices.min(axis=0).tolist(), "max": array_vertices.max(axis=0).tolist(), "extent": np.ptp(array_vertices, axis=0).tolist()},
        "units": units, "unitsAuthority": "declared_only_pending_controlled_confirmation",
        "minimumFeatureSize": minimum_feature,
    }
    gates = {
        "boundaryEdgesZero": boundary_edges == 0, "nonManifoldEdgesZero": non_manifold_edges == 0,
        "nonManifoldVerticesZero": non_manifold_vertices == 0, "duplicateFacetsZero": duplicate_count == 0,
        "degenerateAndZeroAreaFacetsZero": degenerate_count == zero_area_count == 0,
        "watertight": watertight, "windingConsistent": inconsistent_winding == 0,
        "positiveOutwardOrientation": watertight and inconsistent_winding == 0 and positive_orientation,
        "isVolume": watertight and inconsistent_winding == 0 and positive_orientation and absent,
        "selfIntersectionsMeasuredAndAbsent": absent,
        "noUnintendedIsolatedShells": not unintended_shells,
        "unitsDeclared": bool(units.strip()), "controlledUnitsConfirmed": False,
        "minimumFeatureSizeMeasuredAndAccepted": False,
    }
    connectivity = {
        "schemaVersion": "axi-v04-connectivity-report/1.1.0", "createdAt": utc_now(),
        "revision": revision, "artifactKind": artifact_kind,
        "method": "exact-coordinate identity; linear edge/component accounting and vertex-link cycle/path checks; no geometry modification",
        "prePost": {"preRepair": metrics, "postRepair": None}, "components": component_details,
        "unintendedIsolatedShells": unintended_shells,
        "connectivityGate": gates["noUnintendedIsolatedShells"],
        "disposition": "PASS_COMPONENT_CONNECTIVITY" if not unintended_shells else "FAIL_ISOLATED_OR_DISCONNECTED_COMPONENTS",
        "independentApproval": False, "g3Authorized": False,
    }
    return {"metrics": metrics, "gates": gates, "selfIntersections": self_intersections}, connectivity


def source_manifest_binding(
    manifest_path: Path | None, stl: Path, input_hash: str, revision: str, artifact_kind: str,
) -> dict[str, Any]:
    """Verify byte/path binding, NOT source authority or engineering approval.

    Supported reconstructed-study layout is artifacts.stl.{path,bytes,sha256}.
    Unknown historical layouts remain incomplete rather than being guessed.
    """
    result: dict[str, Any] = {"status": "incomplete", "verified": False,
                              "controlledSourceConfirmed": False, "checks": {}}
    if manifest_path is None:
        result["reason"] = "source_manifest_missing"
        return result
    try:
        data = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (ValueError, OSError, UnicodeError) as exc:
        result.update(status="failed", reason="manifest_json_invalid", detail=str(exc))
        return result
    if not isinstance(data, dict):
        result.update(status="failed", reason="manifest_root_not_object")
        return result
    artifacts = data.get("artifacts")
    artifact = artifacts.get("stl") if isinstance(artifacts, dict) else None
    if not isinstance(artifact, dict) or not all(k in artifact for k in ("path", "bytes", "sha256")):
        result["reason"] = "supported_artifacts_stl_binding_fields_missing"
        return result
    path_text = artifact["path"]
    if not isinstance(path_text, str) or not path_text or Path(path_text).is_absolute():
        result.update(status="failed", reason="manifest_stl_path_must_be_relative")
        return result
    actual = (manifest_path.parent / path_text).resolve()
    checks = result["checks"]
    checks["relativeArtifactExists"] = actual.is_file()
    checks["relativeArtifactIsInput"] = actual == stl.resolve()
    checks["declaredHashMatchesInput"] = isinstance(artifact["sha256"], str) and artifact["sha256"] == input_hash
    checks["declaredBytesMatchInput"] = type(artifact["bytes"]) is int and artifact["bytes"] == stl.stat().st_size
    checks["relativeArtifactHashMatchesInput"] = actual.is_file() and sha256_file(actual) == input_hash
    checks["relativeArtifactBytesMatchInput"] = actual.is_file() and actual.stat().st_size == stl.stat().st_size
    # Do not infer or silently overwrite CLI classifications from a manifest.
    if "revision" in data:
        checks["declaredRevisionMatchesCLI"] = data["revision"] == revision
    if "artifactKind" in data:
        checks["declaredArtifactKindMatchesCLI"] = data["artifactKind"] == artifact_kind
    result["resolvedArtifactPath"] = str(actual)
    result["verified"] = all(checks.values())
    result["status"] = "verified_byte_binding_only" if result["verified"] else "failed"
    result["reason"] = "byte_path_binding_verified_not_source_authority" if result["verified"] else "manifest_artifact_binding_mismatch"
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("stl", type=Path)
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--units", required=True, help="Declared units only; STL cannot establish authoritative units.")
    parser.add_argument("--min-feature-size", type=float, required=True, help="Declared threshold; not evidence of measured wall/strut size.")
    parser.add_argument("--source-manifest", type=Path, help="Source/change manifest to hash and bind; absence keeps the receipt incomplete.")
    parser.add_argument("--revision", default=REVISION, help="Actual input revision; default unclassified, not historic v0.4.")
    parser.add_argument("--artifact-kind", choices=ARTIFACT_KINDS, default="unclassified")
    parser.add_argument("--self-intersection-timeout-seconds", type=float, default=DEFAULT_INTERSECTION_TIMEOUT)
    parser.add_argument("--self-intersection-max-candidate-pairs", type=int, default=DEFAULT_MAX_CANDIDATE_PAIRS)
    parser.add_argument("--self-intersection-backend", choices=("auto", "rtree", "sweep"), default="auto")
    args = parser.parse_args()
    if not args.stl.is_file():
        fail(f"STL does not exist: {args.stl}")
    if not args.units.strip():
        fail("Units must be explicitly declared; STL metadata is not authoritative.")
    if args.min_feature_size <= 0 or not math.isfinite(args.min_feature_size):
        fail("--min-feature-size must be a positive finite number.")
    if not args.revision.strip():
        fail("--revision cannot be blank.")
    if args.source_manifest and not args.source_manifest.is_file():
        fail(f"Source manifest does not exist: {args.source_manifest}")
    if args.self_intersection_timeout_seconds <= 0 or not math.isfinite(args.self_intersection_timeout_seconds):
        fail("--self-intersection-timeout-seconds must be positive and finite.")
    if args.self_intersection_max_candidate_pairs < 1:
        fail("--self-intersection-max-candidate-pairs must be positive.")

    output_root = args.out_dir.resolve()
    protected_inputs = [args.stl.resolve()]
    if args.source_manifest:
        protected_inputs.append(args.source_manifest.resolve())
    if any(path == output_root or output_root in path.parents for path in protected_inputs):
        fail("--out-dir must not contain the input STL or source manifest.")
    if args.out_dir.exists() and (not args.out_dir.is_dir() or any(args.out_dir.iterdir())):
        fail("--out-dir must be absent or empty; refusing to overwrite existing artifacts.")

    # Bind hashes before analysis; reject if the source changes while measured.
    input_hash = sha256_file(args.stl)
    source = {"path": str(args.source_manifest), "sha256": sha256_file(args.source_manifest)} if args.source_manifest else None
    source_binding = source_manifest_binding(args.source_manifest, args.stl, input_hash, args.revision, args.artifact_kind)
    triangles, encoding = load_triangles(args.stl)
    analysis, connectivity = analyze(
        triangles, args.units, args.min_feature_size, revision=args.revision, artifact_kind=args.artifact_kind,
        self_intersection_timeout_seconds=args.self_intersection_timeout_seconds,
        self_intersection_max_candidate_pairs=args.self_intersection_max_candidate_pairs,
        self_intersection_backend=args.self_intersection_backend,
    )
    if sha256_file(args.stl) != input_hash or (source and sha256_file(args.source_manifest) != source["sha256"]):
        fail("Input or source manifest changed during validation; no receipt emitted.")
    args.out_dir.mkdir(parents=True, exist_ok=True)
    receipt_path = args.out_dir / "v04-topology-receipt.json"
    connectivity_path = args.out_dir / "v04-connectivity-report.json"
    manifest_path = args.out_dir / "v04-validation-manifest.json"
    analysis["gates"].update(sourceManifestPresent=source is not None, controlledSourceConfirmed=False,
                             sourceManifestArtifactBindingVerified=source_binding["verified"],
                             artifactClassified=args.artifact_kind != "unclassified", revisionDeclared=args.revision != REVISION)
    topology_gate_names = (
        "boundaryEdgesZero", "nonManifoldEdgesZero", "nonManifoldVerticesZero", "duplicateFacetsZero",
        "degenerateAndZeroAreaFacetsZero", "watertight", "windingConsistent", "positiveOutwardOrientation",
        "isVolume", "selfIntersectionsMeasuredAndAbsent", "noUnintendedIsolatedShells",
    )
    topology_passed = all(analysis["gates"][name] for name in topology_gate_names)
    automated_topology = {
        "passed": topology_passed,
        "status": "AUTOMATED_TOPOLOGY_PRECHECK_PASS" if topology_passed else "AUTOMATED_TOPOLOGY_PRECHECK_FAILED_OR_INCOMPLETE",
        "checks": list(topology_gate_names),
        "scope": "Topology screening only; excludes controlled source/units, feature-size acceptance and independent approval.",
    }
    pending = ["independent_review", "controlled_source_confirmation", "controlled_units_confirmation",
               "wall_strut_feature_metrology_and_controlled_acceptance"]
    if source is None:
        pending.append("source_manifest_missing")
    if not source_binding["verified"]:
        pending.append("source_manifest_artifact_binding_unverified")
    if args.artifact_kind == "unclassified":
        pending.append("artifact_kind_unclassified")
    if args.revision == REVISION:
        pending.append("revision_unclassified")
    if analysis["selfIntersections"]["status"] != "measured":
        pending.append("self_intersection_assessment_inconclusive")
    validator_hash = sha256_file(Path(__file__))
    receipt = {
        "schemaVersion": SCHEMA_VERSION, "createdAt": utc_now(), "classification": "internal-only",
        "revision": args.revision, "artifactKind": args.artifact_kind,
        "input": {"path": str(args.stl), "sha256": input_hash, "byteSize": args.stl.stat().st_size, "encoding": encoding},
        "sourceManifest": source, "sourceManifestBinding": source_binding,
        "sourceManifestAuthority": "hashed_only_not_controlled_or_independently_approved" if source else "missing",
        "validator": {"path": str(Path(__file__).resolve()), "sha256": validator_hash, "numpyVersion": np.__version__},
        "topology": analysis["metrics"], "selfIntersections": analysis["selfIntersections"],
        "hardGateChecks": analysis["gates"], "pendingRequirements": pending,
        "automatedTopologyPrecheck": automated_topology,
        "g2": {"passed": False, "status": "G2_FAILED_OR_INCOMPLETE", "reviewer": None,
               "independentApproval": False, "g3Authorized": False},
        "independentApproval": False, "g3Authorized": False,
        "outputs": {"connectivityReport": str(connectivity_path), "validationManifest": str(manifest_path)},
        "boundaries": [
            "No repair, capping, welding, scaling, component union, DB write, FEA, or engineering approval performed.",
            "An automated receipt is not independent approval and does not authorize G3, FEA, manufacturing, qualification, or release.",
            "Edge length is diagnostic only; wall/strut metrology and controlled requirements remain pending.",
            "Revision and artifact kind are caller declarations, not proof of historic source identity.",
            "Measured absence requires a completed bounded search; resource exhaustion is unknown.",
        ],
    }
    connectivity["input"] = {"path": str(args.stl), "sha256": input_hash}
    # Exclusive creation also protects against a race after the early check.
    with receipt_path.open("x", encoding="utf-8") as stream:
        stream.write(json.dumps(receipt, indent=2, allow_nan=False) + "\n")
    with connectivity_path.open("x", encoding="utf-8") as stream:
        stream.write(json.dumps(connectivity, indent=2, allow_nan=False) + "\n")
    manifest = {
        "schemaVersion": "axi-v04-validation-manifest/1.1.0", "createdAt": utc_now(),
        "revision": args.revision, "artifactKind": args.artifact_kind,
        "files": {
            "inputStl": {"path": str(args.stl), "sha256": input_hash}, "sourceManifest": source,
            "validator": {"path": str(Path(__file__).resolve()), "sha256": validator_hash},
            "topologyReceipt": {"path": str(receipt_path), "sha256": sha256_file(receipt_path)},
            "connectivityReport": {"path": str(connectivity_path), "sha256": sha256_file(connectivity_path)},
        },
        "g2Status": receipt["g2"]["status"], "independentApproval": False, "g3Authorized": False,
        "nextAction": "Resolve failed/unknown measurements and controlled source/units/feature requirements; obtain independent review. Keep G3/FEA blocked.",
    }
    with manifest_path.open("x", encoding="utf-8") as stream:
        stream.write(json.dumps(manifest, indent=2, allow_nan=False) + "\n")
    print(json.dumps({"receipt": str(receipt_path), "connectivityReport": str(connectivity_path),
                      "manifest": str(manifest_path), "g2": receipt["g2"]}, indent=2))
    return 2  # Measurement completion is not independent G2 acceptance.


if __name__ == "__main__":
    raise SystemExit(main())
