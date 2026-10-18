#!/usr/bin/env python3
"""Generate a deterministic concept lattice coupon and non-solver-ready FEA scaffold.

This creates design-study artifacts only. It does not claim printability, strength,
mesh convergence, material validity, or production readiness.
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
from pathlib import Path

OUT = Path("/home/ubuntu/exports/axi-internal-lattice-concept-2026-10-18")
SRC = OUT / "source"
FEA = OUT / "fea"
STL = OUT / "geometry" / "axi_lattice_coupon_v0_1_concept.stl"

PARAMETERS = {
    "packageId": "AXI-INTERNAL-LATTICE-CONCEPT-20261018-v0.1",
    "classification": "internal-only",
    "status": "concept-only_pending_engineering_review",
    "purpose": "Non-production geometry and FEA setup scaffold to replace the absence of a current CAD/FEA artifact with a reproducible starting point.",
    "dimensionsMm": {"x": 50.0, "y": 50.0, "z": 25.0},
    "cellSizeMm": 10.0,
    "gridResolution": {"x": 36, "y": 36, "z": 20},
    "implicitSurface": "gyroid: sin(X)cos(Y)+sin(Y)cos(Z)+sin(Z)cos(X)",
    "solidRegion": "g >= 0.35",
    "isoThreshold": 0.35,
    "units": "millimetres; solver units must be chosen and documented before analysis",
    "material": "UNSPECIFIED_PLACEHOLDER_Ti-6Al-4V_NOT_ASSIGNED",
    "loadTargetPsi": 15000,
    "loadTargetStatus": "test objective only; not an expected or established result",
    "sourceBytesExecuted": False,
    "engineeringQualification": False,
    "externalReleaseAuthorized": False,
}


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def field(x: float, y: float, z: float) -> float:
    # Coordinates are in radians over one cell period per cell.
    return math.sin(x) * math.cos(y) + math.sin(y) * math.cos(z) + math.sin(z) * math.cos(x)


def interpolate(a: tuple[float, float, float], va: float, b: tuple[float, float, float], vb: float, iso: float) -> tuple[float, float, float]:
    if abs(vb - va) < 1e-12:
        t = 0.5
    else:
        t = (iso - va) / (vb - va)
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def triangles_for_tet(points: list[tuple[float, float, float]], values: list[float], iso: float) -> list[tuple[tuple[float, float, float], ...]]:
    edges = ((0, 1), (1, 2), (2, 0), (0, 3), (1, 3), (2, 3))
    hits = []
    for a, b in edges:
        va, vb = values[a], values[b]
        if (va < iso) != (vb < iso):
            hits.append(interpolate(points[a], va, points[b], vb, iso))
    if len(hits) == 3:
        return [(hits[0], hits[1], hits[2])]
    if len(hits) == 4:
        return [(hits[0], hits[1], hits[2]), (hits[0], hits[2], hits[3])]
    return []


def write_stl(path: Path) -> int:
    nx, ny, nz = PARAMETERS["gridResolution"].values()
    sx, sy, sz = PARAMETERS["dimensionsMm"].values()
    cell = PARAMETERS["cellSizeMm"]
    iso = PARAMETERS["isoThreshold"]
    dx, dy, dz = sx / (nx - 1), sy / (ny - 1), sz / (nz - 1)
    # Six tetrahedra around each cube diagonal. This is deterministic and avoids
    # requiring a heavyweight CAD package in the recovery environment.
    tets = ((0, 1, 3, 4), (1, 2, 3, 6), (1, 3, 4, 6), (1, 4, 5, 6), (3, 4, 6, 7), (3, 6, 7, 4))
    triangles = []
    for iz in range(nz - 1):
        for iy in range(ny - 1):
            for ix in range(nx - 1):
                cube = []
                for ox, oy, oz in ((0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)):
                    px, py, pz = (ix + ox) * dx, (iy + oy) * dy, (iz + oz) * dz
                    u, v, w = px / cell * 2 * math.pi, py / cell * 2 * math.pi, pz / cell * 2 * math.pi
                    cube.append(((px, py, pz), field(u, v, w)))
                for tet in tets:
                    points = [cube[i][0] for i in tet]
                    values = [cube[i][1] for i in tet]
                    triangles.extend(triangles_for_tet(points, values, iso))
    with path.open("w", encoding="ascii") as f:
        f.write("solid axi_lattice_coupon_v0_1_concept\n")
        for tri in triangles:
            a, b, c = tri
            ux, uy, uz = (b[i] - a[i] for i in range(3))
            vx, vy, vz = (c[i] - a[i] for i in range(3))
            nxv, nyv, nzv = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            norm = math.sqrt(nxv * nxv + nyv * nyv + nzv * nzv) or 1.0
            f.write(f"  facet normal {nxv/norm:.7g} {nyv/norm:.7g} {nzv/norm:.7g}\n    outer loop\n")
            for p in tri:
                f.write(f"      vertex {p[0]:.7g} {p[1]:.7g} {p[2]:.7g}\n")
            f.write("    endloop\n  endfacet\n")
        f.write("endsolid axi_lattice_coupon_v0_1_concept\n")
    return len(triangles)


def write_package(triangle_count: int) -> None:
    for folder in (SRC, FEA, STL.parent):
        folder.mkdir(parents=True, exist_ok=True)
    (SRC / "parameters.json").write_text(json.dumps({**PARAMETERS, "triangleCount": triangle_count}, indent=2) + "\n")
    shutil.copyfile(Path(__file__), SRC / "generator.py")
    (SRC / "README.md").write_text("""# AXI internal lattice concept v0.1\n\nThis is a **concept-only, internal engineering starting point** generated to replace a missing current CAD/FEA artifact with a reproducible baseline. It is not a recovered original, not a production design, not print-ready, and not evidence of 15,000 PSI performance.\n\nThe geometry is a clipped implicit gyroid-like surface over a 50 × 50 × 25 mm coupon envelope. The material is intentionally unassigned. Cell count, threshold, boundary treatment, surface quality, manufacturability, and load response require review by the lattice engineer, AM/process engineer, FEA engineer, and metrology/QA.\n\nThe 15,000 PSI value is preserved only as a **test objective** in the FEA scaffold. No result, safety factor, mesh convergence, or acceptance decision is supplied.\n""")
    (SRC / "axi_lattice_coupon_v0_1.scad").write_text("""// AXI internal lattice concept v0.1 — CAD review wrapper
// This is a parametric CAD entry point for review, not a production model.
// The STL is an imported concept surface; it must be inspected, repaired,
// and independently re-meshed before any manufacturing or analysis use.
concept_x = 50;
concept_y = 50;
concept_z = 25;
cell_size = 10;
iso_threshold = 0.35;

// No supports, offsets, tolerances, or process parameters are defined.
import("../geometry/axi_lattice_coupon_v0_1_concept.stl", convexity=10);
""")
    (SRC / "CAD_HANDOFF.md").write_text("""# CAD handoff boundary

Included: deterministic concept STL, parameter JSON, and an OpenSCAD review wrapper.
Not included: native parametric solid CAD, tolerances, wall-thickness certification, build orientation, supports, G-code, or manufacturing approval.

The wrapper is intended to let an engineer inspect the concept envelope and imported surface while preserving the distinction between generated concept geometry and recovered production geometry.
""")
    (FEA / "FEA_INPUT_TEMPLATE.inp").write_text("""** AXI internal lattice concept v0.1 — NON-SOLVER-READY TEMPLATE\n** This file is a review scaffold, not a valid analysis deck.\n** No mesh, material card, boundary condition, load case, convergence study,\n** solver output, or acceptance result is present. Do not run as evidence.\n**\n** Required before analysis:\n** 1. Import and inspect the concept STL; repair only under controlled revision.\n** 2. Generate a volumetric mesh and document element quality.\n** 3. Select a verified Ti-6Al-4V material model from certified data.\n** 4. Define platen/contact/friction assumptions and compression load cases.\n** 5. Run mesh convergence and record solver/version/provenance.\n** 6. Compare against calibrated test data; do not infer strength from FEA alone.\n**\n*HEADING\nAXI_INTERNAL_LATTICE_CONCEPT_V0_1\n** TARGET_OBJECTIVE_PSI=15000 (NOT AN ACCEPTED RESULT)\n** GEOMETRY=../geometry/axi_lattice_coupon_v0_1_concept.stl\n** MATERIAL=UNSPECIFIED_PLACEHOLDER\n** STATUS=CONCEPT_ONLY_PENDING_ENGINEERING_REVIEW\n""")
    (FEA / "analysis-plan.json").write_text(json.dumps({
        "status": "not_run",
        "solver": "unspecified",
        "mesh": {"status": "not_generated", "convergence": "not_performed"},
        "loads": [{"name": "uniaxial_compression_objective", "targetPsi": 15000, "status": "test_objective_only"}],
        "boundaryConditions": "to be defined and reviewed",
        "materialModel": "to be selected from certified material data",
        "acceptance": "No acceptance until independent test correlation and engineering sign-off",
        "prohibitedInterpretations": ["strength proof", "production qualification", "printability approval", "safety certification"],
    }, indent=2) + "\n")
    members = []
    for path in sorted(OUT.rglob("*")):
        if path.is_file() and path.name not in {"MANIFEST.json", "SHA256SUMS.txt"}:
            data = path.read_bytes()
            members.append({"path": str(path.relative_to(OUT)), "bytes": len(data), "sha256": sha(data)})
    manifest = {"schemaVersion": 1, "packageId": PARAMETERS["packageId"], "classification": "internal-only", "status": PARAMETERS["status"], "sourceBytesExecuted": False, "engineeringQualification": False, "externalReleaseAuthorized": False, "members": members}
    (OUT / "MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n")
    sums = [{"path": "MANIFEST.json", "bytes": (OUT / "MANIFEST.json").stat().st_size, "sha256": sha((OUT / "MANIFEST.json").read_bytes())}] + members
    (OUT / "SHA256SUMS.txt").write_text("".join(f"{item['sha256']}  {item['path']}\n" for item in sums))
    shutil.copyfile(SRC / "parameters.json", Path("/home/ubuntu/hive-cc-recovery/docs/internal-lattice-concept-parameters.json"))


if __name__ == "__main__":
    if OUT.exists():
        shutil.rmtree(OUT)
    STL.parent.mkdir(parents=True, exist_ok=True)
    count = write_stl(STL)
    write_package(count)
    print(json.dumps({"output": str(OUT), "triangleCount": count, "stlSha256": sha(STL.read_bytes()), "packageStatus": PARAMETERS["status"]}, indent=2))
