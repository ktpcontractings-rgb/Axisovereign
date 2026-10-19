#!/usr/bin/env python3
"""Execute Kael's bounded v0.3 iso/blend sweep.

This creates a new sweep package. It never overwrites v0.3 or Vault artifacts.
All outputs are internal repair-study evidence; no FEA or qualification occurs.
"""
from __future__ import annotations

import hashlib
import json
import math
import platform
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import trimesh
from scipy import ndimage
from skimage.measure import marching_cubes

OUT = Path("/home/ubuntu/exports/axi-lattice-v0_3-iso-blend-sweep-20261019")
CANDIDATES = OUT / "candidates"
for directory in (OUT, CANDIDATES):
    directory.mkdir(parents=True, exist_ok=True)

WORK_ORDER = "AXI-LATTICE-GEO-20261019-02"
PARENT_REVISION = "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3"
PARENT_STL_SHA = "3105b9e8d0ecd6e976b2289eaab4cef137b706bb42542f96925a3e4ead12db48"
ENVELOPE = (50.0, 50.0, 25.0)
CELL_SIZE = 10.0
RESOLUTION = 0.5
SEED = 20261019
CASES = [
    ("C1", 0.20, 0.5),
    ("C2", 0.25, 0.5),
    ("C3", 0.30, 0.5),
    ("C4", 0.30, 1.0),
    ("C5", 0.35, 1.0),
    ("C6", 0.35, 1.5),
    ("C7", 0.40, 1.5),
    ("C8", 0.45, 2.0),
]


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def metrics(mesh: trimesh.Trimesh) -> dict:
    edges = np.bincount(mesh.edges_unique_inverse)
    boundary = int(np.count_nonzero(edges == 1))
    nonmanifold = int(np.count_nonzero(edges > 2))
    split = mesh.split(only_watertight=False)
    return {
        "vertices": int(len(mesh.vertices)),
        "triangles": int(len(mesh.faces)),
        "boundsMm": [[round(float(v), 6) for v in row] for row in mesh.bounds],
        "watertight": bool(mesh.is_watertight),
        "isVolume": bool(mesh.is_volume),
        "windingConsistent": bool(mesh.is_winding_consistent),
        "boundaryEdges": boundary,
        "nonManifoldEdges": nonmanifold,
        "connectedComponents": len(split),
        "eulerNumber": int(mesh.euler_number),
        "signedVolumeMm3": float(mesh.volume) if mesh.is_volume else None,
        "surfaceAreaMm2": float(mesh.area),
    }


def generate(case_id: str, iso: float, blend_mm: float) -> tuple[trimesh.Trimesh, dict]:
    step = RESOLUTION
    pad = 2.0 * step
    sx, sy, sz = ENVELOPE
    xs = np.arange(-pad, sx + pad + step * 0.5, step, dtype=np.float32)
    ys = np.arange(-pad, sy + pad + step * 0.5, step, dtype=np.float32)
    zs = np.arange(-pad, sz + pad + step * 0.5, step, dtype=np.float32)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")
    scale = 2.0 * math.pi / CELL_SIZE
    field = np.sin(X * scale) * np.cos(Y * scale) + np.sin(Y * scale) * np.cos(Z * scale) + np.sin(Z * scale) * np.cos(X * scale)
    inside = (X >= 0) & (X <= sx) & (Y >= 0) & (Y <= sy) & (Z >= 0) & (Z <= sz)
    mask = inside & (np.abs(field) <= iso)
    # Boundary-blend assumption: deterministic binary closing at the requested
    # radius, expressed in voxel iterations. This is a study post-operation,
    # not proof of geometric equivalence to the historical design.
    iterations = max(1, int(round(blend_mm / step)))
    structure = ndimage.generate_binary_structure(3, 1)
    mask = ndimage.binary_closing(mask, structure=structure, iterations=iterations)
    vertices, faces, normals, values = marching_cubes(mask.astype(np.float32), level=0.5, spacing=(step, step, step), allow_degenerate=False)
    vertices += np.array([-pad, -pad, -pad], dtype=np.float32)
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.remove_unreferenced_vertices()
    return mesh, {"closingIterations": iterations, "field": "canonical gyroid", "resolutionMm": step}


def main() -> int:
    started = now()
    rows = []
    for case_id, iso, blend in CASES:
        case_dir = CANDIDATES / case_id
        case_dir.mkdir(parents=True, exist_ok=True)
        mesh, generation = generate(case_id, iso, blend)
        stl = case_dir / f"axi_lattice_coupon_v0_3_{case_id}_iso{iso:.2f}_blend{blend:.1f}mm.stl"
        mesh.export(stl)
        reloaded = trimesh.load(stl, force="mesh", process=False)
        if not isinstance(reloaded, trimesh.Trimesh):
            raise TypeError(f"{case_id} did not reload as a mesh")
        m = metrics(reloaded)
        hard = {
            "boundaryEdgesZero": m["boundaryEdges"] == 0,
            "nonManifoldEdgesZero": m["nonManifoldEdges"] == 0,
            "watertight": m["watertight"],
            "isVolume": m["isVolume"],
            "windingConsistent": m["windingConsistent"],
            "selfIntersectionReview": False,
        }
        disposition = "retain" if all(hard.values()) else "revise" if m["boundaryEdges"] == 0 else "reject"
        params = {
            "caseId": case_id,
            "workOrderId": WORK_ORDER,
            "parentRevision": PARENT_REVISION,
            "parentStlSha256": PARENT_STL_SHA,
            "units": "mm (authorized study assumption)",
            "envelopeMm": list(ENVELOPE),
            "unitCellType": "gyroid_implicit",
            "cellSizeMm": CELL_SIZE,
            "isoThreshold": iso,
            "boundaryBlendRadiusMm": blend,
            "samplingResolutionMm": RESOLUTION,
            "seed": SEED,
            "generation": generation,
            "generatedAt": now(),
        }
        parameter_path = case_dir / "parameters.json"
        parameter_path.write_text(json.dumps(params, indent=2) + "\n", encoding="utf-8")
        receipt = {
            **params,
            "stl": stl.name,
            "metrics": m,
            "hardGates": hard,
            "selfIntersectionStatus": "not_run; independent geometric review required",
            "minimumFeatureSizeStatus": "not_measured; process-specific review required",
            "disposition": disposition,
            "interpretation": "Internal topology study only; no FEA, physical correlation, qualification, manufacturing release, or performance claim.",
        }
        receipt_path = case_dir / "topology-receipt.json"
        receipt_path.write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
        row = {
            "caseId": case_id,
            "isoThreshold": iso,
            "boundaryBlendRadiusMm": blend,
            "stl": str(stl.relative_to(OUT)),
            "parameterReceipt": str(parameter_path.relative_to(OUT)),
            "topologyReceipt": str(receipt_path.relative_to(OUT)),
            "sha256": {"stl": sha256(stl), "parameters": sha256(parameter_path), "topologyReceipt": sha256(receipt_path)},
            "metrics": m,
            "hardGates": hard,
            "disposition": disposition,
        }
        rows.append(row)
        print(json.dumps({"caseId": case_id, "disposition": disposition, "metrics": m}, separators=(",", ":")))

    summary = {
        "packageId": "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3-ISO-BLEND-SWEEP",
        "workOrderId": WORK_ORDER,
        "parentRevision": PARENT_REVISION,
        "parentStlSha256": PARENT_STL_SHA,
        "startedAt": started,
        "completedAt": now(),
        "generator": "execute-v03-iso-blend-sweep-20261019.py",
        "python": sys.version,
        "platform": platform.platform(),
        "toolchain": {"numpy": np.__version__, "resolutionMm": RESOLUTION, "marchingCubes": "skimage.measure.marching_cubes", "postOperation": "scipy.ndimage.binary_closing"},
        "authorizedCases": [{"caseId": c, "isoThreshold": i, "boundaryBlendRadiusMm": b} for c, i, b in CASES],
        "results": rows,
        "summary": {"total": len(rows), "retain": sum(r["disposition"] == "retain" for r in rows), "revise": sum(r["disposition"] == "revise" for r in rows), "reject": sum(r["disposition"] == "reject" for r in rows)},
        "baselinePreserved": True,
        "v03Preserved": True,
        "feaAuthorized": False,
        "externalReleaseAuthorized": False,
    }
    summary_path = OUT / "SWEEP-MANIFEST.json"
    summary_path.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    sums = [f"{sha256(summary_path)}  {summary_path.relative_to(OUT)}"]
    for row in rows:
        for key in ("stl", "parameterReceipt", "topologyReceipt"):
            p = OUT / row[key]
            sums.append(f"{sha256(p)}  {p.relative_to(OUT)}")
    (OUT / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")
    print(json.dumps({"summaryPath": str(summary_path), "summary": summary["summary"], "manifestSha256": sha256(summary_path)}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
