#!/usr/bin/env python3
"""Create an internal-only v0.2 repair-study candidate.

This is a new candidate generated from an explicitly versioned parametric study
source. It is not an authoritative reconstruction, is not a repair of the
original STL, and must remain blocked until qualified review and mesh gates pass.
"""
from __future__ import annotations

import hashlib
import json
import math
import shutil
from pathlib import Path

OUT = Path("/home/ubuntu/exports/axi-lattice-v0_2-repair-study-20261019")
BASE = Path("/home/ubuntu/exports/axi-internal-lattice-concept-2026-10-18")
PROJECT = Path("/home/ubuntu/hive-cc-recovery")
STL = OUT / "geometry" / "axi_lattice_coupon_v0_2_repair_study_candidate.stl"

PARAMETERS = {
    "packageId": "AXI-LATTICE-REPAIR-STUDY-20261019-v0.2",
    "workOrderId": "AXI-LATTICE-GEO-20261019-01",
    "classification": "internal-only",
    "status": "repair-study-candidate_pending_independent_review",
    "parentBaselineVaultIds": [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009],
    "dimensionsMm": {"x": 50.0, "y": 50.0, "z": 25.0},
    "cellSizeMm": 10.0,
    "gridResolution": {"x": 48, "y": 48, "z": 28},
    "implicitSurface": "gyroid-study: sin(X)cos(Y)+sin(Y)cos(Z)+sin(Z)cos(X)",
    "isoThreshold": 0.35,
    "units": "millimetres for study coordinates; not yet qualified",
    "sourceAuthority": "newly-authored-study-source; not recovered production source",
    "engineeringQualification": False,
    "manufacturingRelease": False,
    "externalReleaseAuthorized": False,
}


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def field(x: float, y: float, z: float) -> float:
    return math.sin(x) * math.cos(y) + math.sin(y) * math.cos(z) + math.sin(z) * math.cos(x)


def interpolate(a, va, b, vb, iso):
    t = 0.5 if abs(vb - va) < 1e-12 else (iso - va) / (vb - va)
    t = max(0.0, min(1.0, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def triangles_for_tet(points, values, iso):
    hits = []
    for a, b in ((0, 1), (1, 2), (2, 0), (0, 3), (1, 3), (2, 3)):
        if (values[a] < iso) != (values[b] < iso):
            hits.append(interpolate(points[a], values[a], points[b], values[b], iso))
    if len(hits) == 3:
        return [(hits[0], hits[1], hits[2])]
    if len(hits) == 4:
        return [(hits[0], hits[1], hits[2]), (hits[0], hits[2], hits[3])]
    return []


def write_stl() -> int:
    nx, ny, nz = PARAMETERS["gridResolution"].values()
    sx, sy, sz = PARAMETERS["dimensionsMm"].values()
    cell = PARAMETERS["cellSizeMm"]
    iso = PARAMETERS["isoThreshold"]
    dx, dy, dz = sx / (nx - 1), sy / (ny - 1), sz / (nz - 1)
    tets = ((0, 1, 3, 4), (1, 2, 3, 6), (1, 3, 4, 6), (1, 4, 5, 6), (3, 4, 6, 7), (3, 6, 7, 4))
    triangles = []
    for iz in range(nz - 1):
        for iy in range(ny - 1):
            for ix in range(nx - 1):
                cube = []
                for ox, oy, oz in ((0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)):
                    px, py, pz = (ix + ox) * dx, (iy + oy) * dy, (iz + oz) * dz
                    cube.append(((px, py, pz), field(px / cell * 2 * math.pi, py / cell * 2 * math.pi, pz / cell * 2 * math.pi)))
                for tet in tets:
                    triangles.extend(triangles_for_tet([cube[i][0] for i in tet], [cube[i][1] for i in tet], iso))
    STL.parent.mkdir(parents=True, exist_ok=True)
    with STL.open("w", encoding="ascii") as handle:
        handle.write("solid axi_lattice_coupon_v0_2_repair_study_candidate\n")
        for a, b, c in triangles:
            ux, uy, uz = (b[i] - a[i] for i in range(3))
            vx, vy, vz = (c[i] - a[i] for i in range(3))
            nxv, nyv, nzv = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
            norm = math.sqrt(nxv * nxv + nyv * nyv + nzv * nzv) or 1.0
            handle.write(f"  facet normal {nxv/norm:.7g} {nyv/norm:.7g} {nzv/norm:.7g}\n    outer loop\n")
            for point in (a, b, c):
                handle.write(f"      vertex {point[0]:.7g} {point[1]:.7g} {point[2]:.7g}\n")
            handle.write("    endloop\n  endfacet\n")
        handle.write("endsolid axi_lattice_coupon_v0_2_repair_study_candidate\n")
    return len(triangles)


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    triangle_count = write_stl()
    (OUT / "source").mkdir(parents=True)
    (OUT / "review").mkdir(parents=True)
    (OUT / "source" / "parameters.json").write_text(json.dumps({**PARAMETERS, "triangleCount": triangle_count}, indent=2) + "\n")
    shutil.copyfile(Path(__file__), OUT / "source" / "generator.py")
    (OUT / "review" / "REPAIR_STUDY.md").write_text("""# v0.2 Controlled Repair Study Candidate\n\nThis package is a separately generated study candidate. It does not overwrite or repair Vault 3930003 and is not an authoritative production geometry. It exists to test whether a newly authored parametric study source can produce a topology suitable for independent review.\n\nThe original v0.1 STL, SCAD wrapper, FEA template, and control records remain unchanged. The candidate must pass independent topology and mesh-acceptance gates before any volume mesh or solver deck is treated as evidence.\n\nNo professional qualification, manufacturing release, 15,000 PSI result, or external release is claimed.\n""", encoding="utf-8")
    manifest = {
        **PARAMETERS,
        "candidateStl": {"path": str(STL.relative_to(OUT)), "bytes": STL.stat().st_size, "sha256": sha(STL.read_bytes())},
        "sourceGenerator": {"path": "source/generator.py", "sha256": sha((OUT / "source" / "generator.py").read_bytes())},
        "baselinePreserved": True,
        "repairPerformedOnBaseline": False,
        "topologyReview": "pending",
        "meshAcceptance": "blocked_until_topology_review",
        "solverRun": False,
        "physicalCorrelation": False,
    }
    (OUT / "MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    members = []
    for path in sorted(OUT.rglob("*")):
        if path.is_file() and path.name != "SHA256SUMS.txt":
            members.append(f"{sha(path.read_bytes())}  {path.relative_to(OUT)}\n")
    (OUT / "SHA256SUMS.txt").write_text("".join(members), encoding="utf-8")
    print(json.dumps({"output": str(OUT), "triangleCount": triangle_count, "stlSha256": manifest["candidateStl"]["sha256"], "status": PARAMETERS["status"]}, indent=2))


if __name__ == "__main__":
    main()
