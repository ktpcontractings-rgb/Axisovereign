#!/usr/bin/env python3
"""INTERNAL study reconstruction, not recovery of missing v0.4 bytes.

Build on the preserved v0.3 binary gyroid-band sampling, retain the largest
6-connected sampled solid region, and intersect its closed marching-cubes
surface with the exact study envelope using Manifold. Never writes a baseline,
performs FEA, edits the MER, or grants an engineering gate.
"""
from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import math
import platform
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import trimesh
import shapely  # Required by trimesh's uncapped clipping helper; preflight at import.
import manifold3d
from scipy import ndimage, sparse
from scipy.sparse.csgraph import connected_components
from skimage.measure import marching_cubes

REPO = Path(__file__).resolve().parents[1]
REVISION = "v0.4-reconstructed-study-20261202-r2"
SOURCE_COMMIT = "e9b2d6dbb9b81fa68b913b69bac02ae82285f151"
SOURCE_FILE = "scripts/generate-v03-repair-study-20261019.py"
SOURCE_SHA = "3811bf00f75635ab153934543bf8966264ce0c8b8bd7bf796e243432a8ed98b3"
INSTRUCTION_FILE = "scripts/instruct-kael-envelope-connectivity-20261019.ts"
LABEL = "Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data."
PACKAGES = ("numpy", "scipy", "scikit-image", "trimesh", "manifold3d", "shapely", "meshio", "rtree", "pymeshlab")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def now():
    return datetime.now(timezone.utc).isoformat()


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def git_bytes(path):
    return subprocess.check_output(["git", "show", f"{SOURCE_COMMIT}:{path}"], cwd=REPO)


def exact_index(mesh):
    """Analysis indexing only: no rounding, tolerance welding, or face changes."""
    if len(mesh.faces) == 0:
        return trimesh.Trimesh(vertices=np.empty((0, 3)), faces=np.empty((0, 3), dtype=np.int64), process=False)
    vertices, inv = np.unique(np.asarray(mesh.vertices)[np.asarray(mesh.faces)].reshape(-1, 3), axis=0, return_inverse=True)
    return trimesh.Trimesh(vertices=vertices, faces=inv.reshape(-1, 3), process=False)


def metrics(mesh):
    mesh = exact_index(mesh)
    count = len(mesh.faces)
    if count == 0:
        return {"triangles": 0, "vertices": 0, "edges": 0, "boundaryEdges": 0,
                "nonManifoldEdges": 0, "edgeConnectedSurfaceComponents": 0,
                "combinatoriallyWatertight": False, "windingConsistent": False,
                "boundsMm": None, "surfaceAreaMm2": 0.0, "algebraicSignedVolumeDiagnosticMm3": 0.0,
                "closedSurfaceVolumeCandidateMm3": None, "selfIntersections": "not_assessed"}
    uses = np.bincount(mesh.edges_unique_inverse)
    adj = mesh.face_adjacency
    graph = sparse.coo_matrix((np.ones(len(adj)), (adj[:, 0], adj[:, 1])), shape=(count, count))
    n, labels = connected_components(graph, directed=False)
    groups = np.bincount(labels)
    area = mesh.area_faces
    deg = int(np.count_nonzero(area <= 1e-14))
    volume = float(mesh.volume)
    candidate = bool(mesh.is_watertight and mesh.is_winding_consistent and volume > 0 and deg == 0)
    return {"triangles": count, "vertices": len(mesh.vertices), "edges": len(uses),
            "boundaryEdges": int(np.count_nonzero(uses == 1)),
            "nonManifoldEdges": int(np.count_nonzero(uses > 2)),
            "edgeConnectedSurfaceComponents": int(n), "surfaceComponentFaceCounts": sorted(groups.tolist(), reverse=True),
            "combinatoriallyWatertight": bool(mesh.is_watertight), "windingConsistent": bool(mesh.is_winding_consistent),
            "zeroOrNearZeroAreaTriangles": deg, "eulerNumber": int(mesh.euler_number),
            "boundsMm": mesh.bounds.tolist(), "surfaceAreaMm2": float(mesh.area),
            "algebraicSignedVolumeDiagnosticMm3": volume,
            "closedSurfaceVolumeCandidateMm3": volume if candidate else None,
            "selfIntersections": "not_assessed_by_generator; see independent validator receipt",
            "isVolumeValidated": False}


def label_regions(mask, step):
    labels, count = ndimage.label(mask, structure=ndimage.generate_binary_structure(3, 1))
    sizes = np.bincount(labels.ravel())
    regions = []
    for label in range(1, count + 1):
        flat = np.flatnonzero(labels.ravel() == label)
        xyz = np.array(np.unravel_index(flat, labels.shape)).T
        regions.append({"label": label, "samples": int(sizes[label]), "firstFlatIndex": int(flat[0]),
                        "sampleIndexBounds": [xyz.min(axis=0).tolist(), xyz.max(axis=0).tolist()],
                        "sampleCountTimesStepCubedDiagnosticMm3": float(sizes[label] * step ** 3)})
    if not regions:
        raise ValueError("No sampled solid region")
    winner = min(regions, key=lambda r: (-r["samples"], r["firstFlatIndex"]))["label"]
    return labels, labels == winner, regions, winner


def surface(mask, step, origin):
    vertices, faces, _, _ = marching_cubes(mask.astype(np.float32), level=0.5,
                                           spacing=(step, step, step), allow_degenerate=False)
    vertices += np.asarray(origin, dtype=np.float32)
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.remove_unreferenced_vertices()
    original_volume = float(mesh.volume)
    flipped = bool(original_volume < 0)
    if flipped:
        mesh.faces = np.fliplr(mesh.faces)
    return mesh, {"originalAlgebraicSignedVolumeMm3": original_volume,
                  "globalFaceWindingReversed": flipped, "reversedFaces": len(faces) if flipped else 0,
                  "reason": "Orient closed extracted surface outward before boolean; no vertex movement"}


def clip_closed(mesh, envelope):
    box = trimesh.creation.box(extents=envelope, transform=trimesh.transformations.translation_matrix(np.asarray(envelope) / 2))
    return trimesh.boolean.intersection([mesh, box], engine="manifold", check_volume=True)


def retessellate(mesh, tolerance=1e-7):
    mesh = exact_index(mesh)
    solid = manifold3d.Manifold(manifold3d.Mesh64(np.asarray(mesh.vertices), np.asarray(mesh.faces, dtype=np.uint64)))
    if solid.status() != manifold3d.Error.NoError:
        raise ValueError(f"Manifold input failed: {solid.status()}")
    reduced = solid.simplify(tolerance)
    if reduced.status() != manifold3d.Error.NoError:
        raise ValueError(f"Manifold retessellation failed: {reduced.status()}")
    raw = reduced.to_mesh64()
    result = trimesh.Trimesh(vertices=np.asarray(raw.vert_properties)[:, :3], faces=np.asarray(raw.tri_verts), process=False)
    prior = set(map(tuple, np.asarray(mesh.vertices)))
    new_vertex_count = sum(tuple(v) not in prior for v in np.asarray(result.vertices))
    record = {"method": "Manifold simplify(tolerance), then Mesh64 extraction",
              "toleranceMm": tolerance, "preFaces": len(mesh.faces), "postFaces": len(result.faces),
              "preVertices": len(mesh.vertices), "postVertices": len(result.vertices),
              "outputVerticesNotExactlyPresentInInput": new_vertex_count,
              "signedVolumeDeltaBeforeSTLExportMm3": float(result.volume - mesh.volume),
              "surfaceAreaDeltaBeforeSTLExportMm2": float(result.area - mesh.area),
              "surfaceDisplacementBound": "Manifold API contract less than tolerance; no independent Hausdorff measurement",
              "voidFillOrSolidUnionPerformed": False, "geometryAcceptance": "pending_independent_review"}
    return result, record


def clip_open(mesh, envelope):
    result = mesh.copy()
    for axis in range(3):
        for value, sign in ((0.0, 1), (envelope[axis], -1)):
            normal = np.zeros(3); normal[axis] = sign
            origin = np.zeros(3); origin[axis] = value
            result = trimesh.intersections.slice_mesh_plane(result, plane_normal=normal, plane_origin=origin, cap=False)
    return exact_index(result)


def caps(mesh, envelope):
    triangles = mesh.triangles
    areas = mesh.area_faces
    records = []
    for axis, axis_name in enumerate("xyz"):
        for value, side in ((0.0, "min"), (envelope[axis], "max")):
            on_plane = np.all(np.abs(triangles[:, :, axis] - value) <= 1e-7, axis=1)
            records.append({"face": axis_name + side, "axis": axis_name, "coordinateMm": value,
                            "coplanarityToleranceMm": 1e-7, "triangles": int(on_plane.sum()),
                            "areaMm2": float(areas[on_plane].sum()),
                            "classification": "final triangles coplanar with exact clipping plane; includes any preexisting coplanar triangles"})
    return records


def export_stage(out, name, mesh):
    path = out / "geometry" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    # Binary STL imposes float32 coordinates. Check the actual exported bytes.
    mesh.export(path, file_type="stl")
    loaded = exact_index(trimesh.load(path, force="mesh", process=False))
    return {"path": str(path.relative_to(out)), "bytes": path.stat().st_size,
            "sha256": sha(path.read_bytes()), "exportEncoding": "binary-STL-float32",
            "metricsFromExportedSTL": metrics(loaded)}, loaded


def self_test():
    mask = np.zeros((9, 9, 9), dtype=bool)
    mask[2:7, 2:7, 2:7] = True
    mesh, orient = surface(mask, 0.5, [-1, -1, -1])
    result = clip_closed(mesh, [2.0, 2.0, 2.0])
    m = metrics(result)
    assert m["boundaryEdges"] == 0 and m["nonManifoldEdges"] == 0
    assert m["edgeConnectedSurfaceComponents"] == 1 and m["windingConsistent"]
    assert abs(m["closedSurfaceVolumeCandidateMm3"] - 8) < 1e-6
    assert all(r["triangles"] > 0 and abs(r["areaMm2"] - 4) < 1e-6 for r in caps(result, [2, 2, 2]))
    simplified, reduction = retessellate(result)
    assert metrics(simplified)["zeroOrNearZeroAreaTriangles"] == 0
    assert abs(float(simplified.volume) - 8) < 1e-6
    regions = np.zeros((6, 6, 6), dtype=bool); regions[1:3, 1:3, 1:3] = True; regions[4, 4, 4] = True
    _, selected, records, winner = label_regions(regions, 0.5)
    assert len(records) == 2 and int(selected.sum()) == 8
    tie = np.zeros((5, 5, 5), dtype=bool); tie[1, 1, 1] = True; tie[3, 3, 3] = True
    _, selected, _, _ = label_regions(tie, 0.5)
    assert selected[1, 1, 1] and selected.sum() == 1
    print("PASS: exact six-plane caps, closed cube volume/bounds, retessellation, isolated-solid removal, deterministic tie selection", flush=True)
    return {"tests": 5, "passed": 5, "cubeVolumeMm3": 8.0,
            "scope": "small synthetic operation tests only, not qualification of the lattice"}


def run(out):
    if out.exists():
        raise FileExistsError(f"Refusing any existing output directory: {out}")
    raw = git_bytes(SOURCE_FILE)
    if sha(raw) != SOURCE_SHA:
        raise RuntimeError("Preserved v0.3 source hash does not match expected identity")
    out.mkdir(parents=True)
    (out / "source").mkdir()
    (out / "source" / Path(SOURCE_FILE).name).write_bytes(raw)
    (out / "source" / Path(INSTRUCTION_FILE).name).write_bytes(git_bytes(INSTRUCTION_FILE))
    (out / "source" / Path(__file__).name).write_bytes(Path(__file__).read_bytes())
    test = self_test()
    dump(out / "review" / "generator-operation-tests.json", test)
    envelope = [50.0, 50.0, 25.0]; step = 0.5; pad = 2.0 * step
    params = {"revision": REVISION, "workOrderId": "AXI-LATTICE-GEO-20261019-02", "artifactKind": "reconstructed_study",
              "units": "mm", "unitsAuthority": "authorized study assumption; not recovered from baseline STL",
              "envelopeMm": envelope, "cellSizeMm": 10.0, "isoThreshold": 0.35,
              "samplingResolutionActualMm": step, "samplingResolutionTargetMmNotExecuted": 0.2,
              "fieldDefinition": "F=sin(X)cos(Y)+sin(Y)cos(Z)+sin(Z)cos(X); solid where abs(F)<=0.35",
              "fieldCoordinateScale": "2*pi/cellSizeMm", "fieldDtype": "float32", "paddingMm": pad,
              "targetMinFeatureSizeMmNotValidated": 0.05,
              "historicalBoundaryBlendRadiusMmNotApplied": 1.0, "boundaryBlendApplied": False,
              "seedRecordedByHistoricalSource": 20261019, "randomSamplingUsed": False,
              "connectivity": "6-neighbor face adjacency on sampled binary solid before surface extraction",
              "retentionRule": "largest sample count; ties use smallest flattened C-order sample index",
              "unionPerformed": False, "voidFillPerformed": False, "smoothingPerformed": False,
              "capping": "exact closed solid intersection of retained marching-cubes surface and axis-aligned 50x50x25 box using Manifold",
              "postCappingRetessellation": "Manifold simplify; tolerance 0.0000001 mm; no minimum-feature acceptance inferred",
              "supersedesStudyCandidate": "v0.4-reconstructed-study-20261202 had 243 exact-collinear exported facets; preserved unchanged",
              "preCapDefinition": "same retained surface clipped by six inward planes without caps; exported open surface for topology comparison",
              "sourceAuthority": "new study implementation derived from preserved v0.3; not authoritative recovered production CAD"}
    dump(out / "source" / "parameters.json", params)
    print("Sampling preserved gyroid field and labeling solid regions", flush=True)
    axes = [np.arange(-pad, size + pad + step * 0.5, step, dtype=np.float32) for size in envelope]
    X, Y, Z = np.meshgrid(*axes, indexing="ij")
    scale = 2.0 * math.pi / params["cellSizeMm"]
    F = np.sin(X * scale) * np.cos(Y * scale) + np.sin(Y * scale) * np.cos(Z * scale) + np.sin(Z * scale) * np.cos(X * scale)
    inside = (X >= 0) & (X <= envelope[0]) & (Y >= 0) & (Y <= envelope[1]) & (Z >= 0) & (Z <= envelope[2])
    mask = inside & (np.abs(F) <= params["isoThreshold"])
    labels, retained, regions, winner = label_regions(mask, step)
    np.savez_compressed(out / "source" / "sampled-solid-regions.npz", labels=labels, retainedLabel=np.array(winner), stepMm=np.array(step), originMm=np.array([-pad] * 3))
    connectivity = {"method": params["connectivity"], "tieBreak": params["retentionRule"], "gridShape": list(mask.shape),
                    "preComponents": len(regions), "postComponents": int(ndimage.label(retained)[1]),
                    "regions": regions, "retainedLabel": winner, "retainedSamples": int(retained.sum()),
                    "removedSamples": int(mask.sum() - retained.sum()), "removedLabels": [r["label"] for r in regions if r["label"] != winner],
                    "removedSolidNotVoidFilling": True, "bridgesAdded": 0, "intendedVoidFillOperations": 0,
                    "sampleCountVolumeIsDiagnosticNotIntegratedSurfaceVolume": True,
                    "engineeringRetentionRuleApproval": "pending_independent_review"}
    print(f"Retained label {winner}: {connectivity['preComponents']} -> {connectivity['postComponents']} regions; removed {connectivity['removedSamples']} samples", flush=True)
    pre, pre_orientation = surface(mask, step, [-pad] * 3)
    selected, selected_orientation = surface(retained, step, [-pad] * 3)
    print("Exporting pre-connectivity and retained closed intermediate surfaces", flush=True)
    pre_art, _ = export_stage(out, "01-before-connectivity.stl", pre)
    sel_art, _ = export_stage(out, "02-retained-before-exact-envelope.stl", selected)
    print("Clipping to six planes without caps for pre-cap evidence", flush=True)
    open_mesh = clip_open(selected, envelope)
    open_art, _ = export_stage(out, "03-pre-cap-open-envelope.stl", open_mesh)
    print("Computing closed Manifold intersection with exact envelope", flush=True)
    clipped = clip_closed(selected, envelope)
    if not isinstance(clipped, trimesh.Trimesh) or len(clipped.faces) == 0:
        raise RuntimeError("Closed intersection returned no mesh")
    closed_art, closed_loaded = export_stage(out, "04-closed-cap-before-retessellation.stl", clipped)
    print("Retessellating closed clipped export at explicit 1e-7 mm tolerance", flush=True)
    simplified, reduction = retessellate(closed_loaded)
    final_art, final_loaded = export_stage(out, f"axi_lattice_coupon_{REVISION}.stl", simplified)
    reduction["preExportedSTL"] = closed_art
    reduction["postExportedSTL"] = final_art
    dump(out / "review" / "retessellation-report.json", reduction)
    cap_records = caps(final_loaded, envelope)
    volumes = {"preConnectivityMm3": pre_art["metricsFromExportedSTL"]["closedSurfaceVolumeCandidateMm3"],
               "postConnectivityPreClipMm3": sel_art["metricsFromExportedSTL"]["closedSurfaceVolumeCandidateMm3"],
               "postClosedClipMm3": final_art["metricsFromExportedSTL"]["closedSurfaceVolumeCandidateMm3"],
               "caveat": "oriented closed-surface integrals, not certified physical volumes or proof of absence of self-intersection; no valid pre-cap open-surface volume"}
    for name, before, after in (("connectivityDeltaMm3", "preConnectivityMm3", "postConnectivityPreClipMm3"),
                                ("closedEnvelopeClipDeltaMm3", "postConnectivityPreClipMm3", "postClosedClipMm3")):
        volumes[name] = volumes[after] - volumes[before] if volumes[after] is not None and volumes[before] is not None else None
    connectivity["surfaceComponentsAfterClipping"] = final_art["metricsFromExportedSTL"]["edgeConnectedSurfaceComponents"]
    dump(out / "review" / "connectivity-report.json", connectivity)
    dump(out / "review" / "capping-report.json", {"method": params["capping"], "capClassification": cap_records,
         "preCap": open_art, "postCap": final_art,
         "allSixPlanesHaveSolidCaps": all(x["triangles"] > 0 for x in cap_records),
         "volumeChanges": volumes, "orientationOperations": {"preConnectivity": pre_orientation, "retained": selected_orientation},
         "capChangeMethod": "open and closed results are separate operations on the same retained precursor, not post-hoc filling of arbitrary STL holes"})
    packages = {name: importlib.metadata.version(name) for name in PACKAGES}
    dump(out / "source" / "toolchain.json", {"python": sys.version, "platform": platform.platform(), "packages": packages})
    freeze = subprocess.check_output([sys.executable, "-m", "pip", "freeze"], text=True)
    (out / "source" / "requirements.lock.txt").write_text(freeze, encoding="utf-8")
    manifest = {"schema": "axi-reconstructed-study-provenance/1.0", "revision": REVISION,
                "createdAt": now(), "classification": "internal-only", "artifactKind": "reconstructed_study",
                "evidenceLabel": LABEL, "sourceCommit": SOURCE_COMMIT,
                "sourceGenerator": {"path": SOURCE_FILE, "sha256": sha(raw), "blob": subprocess.check_output(["git", "rev-parse", f"{SOURCE_COMMIT}:{SOURCE_FILE}"], cwd=REPO, text=True).strip()},
                "reconstructionGeneratorSha256": sha(Path(__file__).read_bytes()), "parameters": params,
                "adaptations": ["Preserved binary field, envelope inclusion, padding, spacing, and float32 math from v0.3",
                                "6-connected sampled-solid labeling and deterministic largest-region selection before surface extraction",
                                "Reverse global triangle winding only if extracted closed signed volume is negative; explicitly recorded",
                                "Retain uncapped six-plane clipping result separately, and use closed Manifold intersection with exact box for final caps",
                                "Retessellate actual closed-clip export at explicitly recorded 1e-7 mm tolerance to eliminate exact-collinear facets; retain pre-retessellation STL",
                                "New binary STL export with independent reload and exact coordinate indexing; no tolerance welding"],
                "artifacts": {"preConnectivity": pre_art, "retainedPreClip": sel_art, "preCap": open_art,
                              "closedCapBeforeRetessellation": closed_art, "stl": final_art},
                "historicalByteRecovery": False, "historicV04DigestAvailable": False, "baselineVaultsModified": False,
                "minimumFeatureValidated": False, "independentReviewer": None, "g2Approved": False,
                "g3Authorized": False, "feaRun": False, "physicalValidation": False,
                "manufacturingRelease": False, "licensingAuthorized": False, "externalReleaseAuthorized": False}
    dump(out / "MANIFEST.json", manifest)
    sums = []
    for file in sorted(out.rglob("*")):
        if file.is_file() and file.name != "SHA256SUMS.txt":
            sums.append(f"{sha(file.read_bytes())}  {file.relative_to(out)}")
    (out / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")
    print(json.dumps({"output": str(out), "finalStl": final_art, "volumeChanges": volumes,
                      "g2Approved": False, "g3Authorized": False}, indent=2), flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out-dir", type=Path, default=Path("/home/ubuntu/exports/axi-lattice-reconstruction-20261202") / REVISION)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    if args.self_test:
        self_test()
    else:
        run(args.out_dir.resolve())


if __name__ == "__main__":
    main()
