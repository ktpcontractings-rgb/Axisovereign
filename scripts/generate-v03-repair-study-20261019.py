#!/usr/bin/env python3
"""Generate an internal-only v0.3 gyroid repair-study candidate.

This is a separately authored study revision, not a reconstruction or replacement
of the preserved Vault 3930003 baseline. It performs no FEA or manufacturing
validation.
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
from skimage.measure import marching_cubes

OUT = Path("/home/ubuntu/exports/axi-lattice-v0_3-repair-study-20261019")
GEOMETRY = OUT / "geometry"
SOURCE = OUT / "source"
REVIEW = OUT / "review"
for directory in (GEOMETRY, SOURCE, REVIEW):
    directory.mkdir(parents=True, exist_ok=True)

PARAMETERS = {
    "revision": "v0.3",
    "packageId": "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3",
    "workOrderId": "AXI-LATTICE-GEO-20261019-02",
    "parentVaultId": 3930003,
    "parentSha256": "117b43931a8aaad427ab1ca691affedf8c5dab362ba5f8b06242a0705b8eabb0",
    "units": "mm",
    "envelopeMm": [50.0, 50.0, 25.0],
    "unitCellType": "gyroid_implicit",
    "cellSizeMm": 10.0,
    "isoThreshold": 0.35,
    "samplingResolutionTargetMm": 0.2,
    "samplingResolutionActualMm": 0.5,
    "targetMinFeatureSizeMm": 0.05,
    "boundaryBlendRadiusMm": 1.0,
    "seed": 20261019,
    "fieldDefinition": "abs(sin(X)+sin(Y)+sin(Z))? no; canonical gyroid: sin(X)cos(Y)+sin(Y)cos(Z)+sin(Z)cos(X), solid where abs(F)<=isoThreshold",
    "boundaryTreatment": "closed rectangular envelope; implicit surface is clipped/capped at the declared envelope for study purposes",
    "status": "internal_repair_study_candidate_pending_independent_topology_and_mesh_review",
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def generate_mesh() -> trimesh.Trimesh:
    sx, sy, sz = PARAMETERS["envelopeMm"]
    step = PARAMETERS["samplingResolutionActualMm"]
    # One-cell padding keeps the marching-cubes boundary away from the array edge.
    pad = 2.0 * step
    xs = np.arange(-pad, sx + pad + step * 0.5, step, dtype=np.float32)
    ys = np.arange(-pad, sy + pad + step * 0.5, step, dtype=np.float32)
    zs = np.arange(-pad, sz + pad + step * 0.5, step, dtype=np.float32)
    X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")
    scale = 2.0 * math.pi / PARAMETERS["cellSizeMm"]
    F = np.sin(X * scale) * np.cos(Y * scale) + np.sin(Y * scale) * np.cos(Z * scale) + np.sin(Z * scale) * np.cos(X * scale)
    # Extract a padded binary solid mask rather than an un-capped implicit
    # surface. The false-valued padding creates a closed study envelope around
    # every retained solid component; this is still only a repair-study mesh.
    inside = (X >= 0) & (X <= sx) & (Y >= 0) & (Y <= sy) & (Z >= 0) & (Z <= sz)
    solid_mask = inside & (np.abs(F) <= PARAMETERS["isoThreshold"])
    vertices, faces, normals, values = marching_cubes(solid_mask.astype(np.float32), level=0.5, spacing=(step, step, step), allow_degenerate=False)
    vertices += np.array([-pad, -pad, -pad], dtype=np.float32)
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    mesh.remove_unreferenced_vertices()
    return mesh


def main() -> int:
    source_text = f'''// AXI internal repair-study source — not authoritative production CAD\n// Work order: {PARAMETERS["workOrderId"]}\n// Parent Vault: {PARAMETERS["parentVaultId"]}\n// Parent SHA-256: {PARAMETERS["parentSha256"]}\n// Units: mm (authorized study assumption; not recovered from parent STL)\n// Revision: {PARAMETERS["revision"]}\n// This SCAD-style parameter record documents the generator inputs. It is not\n// an executable OpenSCAD reconstruction of the historical source.\n\nunit_cell_type = "gyroid_implicit";\ncell_size_mm = 10.0;\niso_threshold = 0.35;\nenvelope_mm = [50.0, 50.0, 25.0];\nsampling_resolution_target_mm = 0.2;\nsampling_resolution_actual_mm = 0.5;\ntarget_min_feature_size_mm = 0.05;\nboundary_blend_radius_mm = 1.0;\nseed = 20261019;\n\n// Canonical field: sin(X)cos(Y) + sin(Y)cos(Z) + sin(Z)cos(X).\n// Solid band: abs(field) <= iso_threshold.\n// The generated STL is a clipped repair-study candidate, not a qualification result.\n'''
    source_path = SOURCE / "axi_lattice_coupon_v0_1_repair-study_v0_3.scad"
    source_path.write_text(source_text, encoding="utf-8")
    (SOURCE / "parameters.json").write_text(json.dumps(PARAMETERS, indent=2) + "\n", encoding="utf-8")

    mesh = generate_mesh()
    stl_path = GEOMETRY / "axi_lattice_coupon_v0_1_repair-study_v0_3_preview.stl"
    mesh.export(stl_path, file_type="stl_ascii")
    # Reload the exported bytes for the actual receipt, not only in-memory values.
    checked = trimesh.load(stl_path, force="mesh", process=False)
    if not isinstance(checked, trimesh.Trimesh):
        raise TypeError("Generated STL did not reload as a mesh")
    edge_use = np.bincount(checked.edges_unique_inverse)
    boundary_edges = int(np.count_nonzero(edge_use == 1))
    nonmanifold_edges = int(np.count_nonzero(edge_use > 2))
    bounds = checked.bounds.tolist()
    topology = {
        "generatedAt": utc_now(),
        "packageId": PARAMETERS["packageId"],
        "stl": stl_path.name,
        "vertices": int(len(checked.vertices)),
        "triangles": int(len(checked.faces)),
        "boundsMm": [[round(float(v), 6) for v in row] for row in bounds],
        "watertight": bool(checked.is_watertight),
        "isVolume": bool(checked.is_volume),
        "windingConsistent": bool(checked.is_winding_consistent),
        "boundaryEdges": boundary_edges,
        "nonManifoldEdges": nonmanifold_edges,
        "connectedComponents": len(checked.split(only_watertight=False)),
        "eulerNumber": int(checked.euler_number),
        "signedVolumeMm3": float(checked.volume) if checked.is_volume else None,
        "surfaceAreaMm2": float(checked.area),
        "units": "mm (study assumption)",
        "selfIntersectionTest": "not_run_by_this receipt; independent geometric review required",
        "minimumFeatureSize": "not measured by this receipt; independent process-specific review required",
        "status": "topology_pass_candidate" if checked.is_watertight and checked.is_volume and boundary_edges == 0 and nonmanifold_edges == 0 else "topology_gate_failed",
        "interpretation": "Byte-integrity and parser/topology metrics only; no FEA, physical test, manufacturability, qualification, or performance claim.",
    }
    topology_path = REVIEW / "topology-receipt-v0_3.json"
    topology_path.write_text(json.dumps(topology, indent=2) + "\n", encoding="utf-8")
    manifest = {
        **PARAMETERS,
        "generatedAt": utc_now(),
        "generator": "generate-v03-repair-study-20261019.py",
        "python": sys.version,
        "platform": platform.platform(),
        "artifacts": {
            "source": {"path": str(source_path.relative_to(OUT)), "sha256": sha256(source_path)},
            "parameters": {"path": "source/parameters.json", "sha256": sha256(SOURCE / "parameters.json")},
            "stl": {"path": str(stl_path.relative_to(OUT)), "sha256": sha256(stl_path)},
            "topologyReceipt": {"path": str(topology_path.relative_to(OUT)), "sha256": sha256(topology_path)},
        },
        "baselinePreserved": True,
        "technicalClaimsValidated": False,
        "engineeringQualification": False,
        "manufacturingRelease": False,
        "externalReleaseAuthorized": False,
        "feaStatus": "blocked_until_independent_topology_mesh_material_review",
    }
    manifest_path = OUT / "MANIFEST-v0_3.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (REVIEW / "REPAIR_STUDY.md").write_text(
        f"""# AXI-LATTICE v0.3 Repair-Study Candidate\n\n"
        f"This is a newly authored, internal-only repair-study candidate for `{PARAMETERS['workOrderId']}`. It does not replace Vault 3930003 or the v0.2 candidate.\n\n"
        f"The authorized assumptions are recorded in `source/parameters.json`. The generated STL is a clipped implicit gyroid study surface with a target sampling resolution of 0.2 mm and actual generation resolution of 0.5 mm for this first preview.\n\n"
        f"The topology receipt reports parser-level metrics only. Independent metrology/QA review, self-intersection testing, process-specific minimum-feature review, material binding, volumetric meshing, FEA, convergence, and physical correlation remain required.\n\n"
        f"No professional qualification, manufacturing release, external release, or 15,000 PSI result is claimed.\n""",
        encoding="utf-8",
    )
    sums = []
    for path in (source_path, SOURCE / "parameters.json", stl_path, topology_path, manifest_path):
        sums.append(f"{sha256(path)}  {path.relative_to(OUT)}")
    (OUT / "SHA256SUMS.txt").write_text("\n".join(sums) + "\n", encoding="utf-8")
    print(json.dumps({"package": str(OUT), "manifest": str(manifest_path), "topology": topology}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
