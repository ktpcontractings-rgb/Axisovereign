#!/usr/bin/env python3
"""Export the controlled coupled-contact model to STL.

This produces:
  1. A raw single-surface STL for geometry inspection.
  2. A closed, thickened coupon STL for slicer/printability inspection.

The closed coupon is a bounded visualization/test specimen, not a qualified
lattice, FEA result, or pressure-rated engineering article.
"""
from __future__ import annotations

import hashlib
import json
import math
import struct
from dataclasses import asdict, dataclass
from pathlib import Path


@dataclass(frozen=True)
class Params:
    width: float = 0.05
    height: float = 0.025
    depth: float = 0.05
    resolution: int = 64
    cell_count: int = 2
    dovetail_angle_deg: float = 15.0
    clearance: float = 0.0005
    interlock_depth: float = 0.003
    compression: float = 0.0002
    coupon_thickness: float = 0.003
    normal_stiffness: float = 1_000_000.0
    tangential_stiffness: float = 250_000.0
    friction_coefficient: float = 0.35
    coupling_shear: float = 0.001


def base_contact_point(u: float, v: float, p: Params) -> tuple[float, float, float]:
    angle = math.radians(p.dovetail_angle_deg)
    phase = 2.0 * math.pi * p.cell_count * (u + v)
    flank = 2.0 * math.pi * p.cell_count * (u - v)
    profile = 0.5 * (1.0 + math.cos(phase))
    engagement = p.interlock_depth * profile * math.cos(angle)
    signed_gap = p.clearance - p.compression - engagement
    penetration = max(0.0, -signed_gap)
    normal_force = p.normal_stiffness * penetration

    # Dimension-aware base surface frame.
    su, sv = math.sin(math.pi * u), math.sin(math.pi * v)
    cu, cv = math.cos(math.pi * u), math.cos(math.pi * v)
    tu = (p.width, -p.height * math.pi * cu * sv, 0.0)
    tv = (0.0, -p.height * math.pi * su * cv, p.depth)
    nx = tu[1] * tv[2]
    ny = -tu[0] * tv[2]
    nz = tu[0] * tv[1]
    nlen = math.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / nlen, ny / nlen, nz / nlen
    if ny < 0.0:
        nx, ny, nz = -nx, -ny, -nz

    tnorm = math.sqrt((tu[0] + tv[0]) ** 2 + (tu[1] + tv[1]) ** 2 + (tu[2] + tv[2]) ** 2)
    tx, ty, tz = ((tu[0] + tv[0]) / tnorm, (tu[1] + tv[1]) / tnorm, (tu[2] + tv[2]) / tnorm)
    trial = p.tangential_stiffness * p.coupling_shear * math.sin(flank) * math.sin(angle)
    limit = p.friction_coefficient * normal_force
    traction = max(-limit, min(limit, trial))
    normal_offset = -p.compression + 0.5 * penetration
    tangential_offset = traction / p.tangential_stiffness if p.tangential_stiffness else 0.0

    x = (u - 0.5) * p.width + nx * normal_offset + tx * tangential_offset
    y = -max(0.0, su * sv) * p.height + ny * normal_offset + ty * tangential_offset
    z = (v - 0.5) * p.depth + nz * normal_offset + tz * tangential_offset
    return x, y, z


def unit_normal(a, b, c):
    ux, uy, uz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    vx, vy, vz = c[0] - a[0], c[1] - a[1], c[2] - a[2]
    nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
    length = math.sqrt(nx * nx + ny * ny + nz * nz)
    if length == 0.0:
        return 0.0, 0.0, 0.0
    return nx / length, ny / length, nz / length


def write_binary_stl(path: Path, triangles, header: str):
    with path.open("wb") as f:
        h = header.encode("ascii", errors="replace")[:80].ljust(80, b" ")
        f.write(h)
        f.write(struct.pack("<I", len(triangles)))
        for a, b, c in triangles:
            n = unit_normal(a, b, c)
            f.write(struct.pack("<3f", *n))
            f.write(struct.pack("<9f", *(a + b + c)))
            f.write(struct.pack("<H", 0))


def repair_closed_coupon_winding(path: Path):
    """Merge STL vertices and orient the already-closed coupon consistently."""
    import trimesh

    mesh = trimesh.load_mesh(path, file_type="stl", process=True)
    trimesh.repair.fix_winding(mesh)
    if not mesh.is_watertight:
        raise RuntimeError("closed coupon lost watertightness during winding repair")
    mesh.export(path, file_type="stl")


def build_mesh(p: Params):
    r = p.resolution
    top = [base_contact_point(x / (r - 1), z / (r - 1), p) for z in range(r) for x in range(r)]
    bottom_y = min(q[1] for q in top) - p.coupon_thickness
    bottom = [(q[0], bottom_y, q[2]) for q in top]

    raw = []
    closed = []
    for z in range(r - 1):
        for x in range(r - 1):
            a, b, c, d = z * r + x, z * r + x + 1, (z + 1) * r + x, (z + 1) * r + x + 1
            # Top outward is +Y; bottom outward is -Y.
            raw.extend([(top[a], top[c], top[b]), (top[b], top[c], top[d])])
            closed.extend([(top[a], top[c], top[b]), (top[b], top[c], top[d])])
            closed.extend([(bottom[a], bottom[b], bottom[c]), (bottom[b], bottom[d], bottom[c])])

    # Four boundary strips, oriented outward around the closed coupon.
    for x in range(r - 1):
        # v = 0 (front)
        a, b = x, x + 1
        closed.extend([(top[a], bottom[a], top[b]), (top[b], bottom[a], bottom[b])])
        # v = 1 (back)
        a, b = (r - 1) * r + x, (r - 1) * r + x + 1
        closed.extend([(top[a], top[b], bottom[a]), (top[b], bottom[b], bottom[a])])
    for z in range(r - 1):
        # u = 0 (left)
        a, b = z * r, (z + 1) * r
        closed.extend([(top[a], top[b], bottom[a]), (top[b], bottom[b], bottom[a])])
        # u = 1 (right)
        a, b = z * r + r - 1, (z + 1) * r + r - 1
        closed.extend([(top[a], bottom[a], top[b]), (top[b], bottom[a], bottom[b])])
    return top, raw, closed, bottom_y


def main():
    root = Path("/home/ubuntu/exports/axi-lattice-coupled-contact-20261028")
    root.mkdir(parents=True, exist_ok=True)
    p = Params()
    top, raw, closed, bottom_y = build_mesh(p)
    raw_path = root / "coupled_contact_surface_raw.stl"
    coupon_path = root / "coupled_contact_print_test_coupon_closed.stl"
    write_binary_stl(raw_path, raw, "AXI COUPLED CONTACT RAW SURFACE; NOT WATERTIGHT")
    write_binary_stl(coupon_path, closed, "AXI COUPLED CONTACT CLOSED COUPON; INTERNAL TEST SPECIMEN")
    repair_closed_coupon_winding(coupon_path)

    def digest(path):
        h = hashlib.sha256()
        with path.open("rb") as f:
            for block in iter(lambda: f.read(1024 * 1024), b""):
                h.update(block)
        return h.hexdigest()

    manifest = {
        "artifactType": "controlled_coupled_contact_stl_export",
        "source": "PolyhedraCoupledContact.tsx",
        "sourceStatus": "historical source preserved; new internal model",
        "parameters": asdict(p),
        "coordinateUnits": "meters",
        "rawSurface": {
            "filename": raw_path.name,
            "triangles": len(raw),
            "watertight": False,
            "printable": False,
            "sha256": digest(raw_path),
        },
        "closedPrintTestCoupon": {
            "filename": coupon_path.name,
            "triangles": len(closed),
            "topVertices": len(top),
            "bottomPlaneY": bottom_y,
            "closedByConstruction": True,
            "intendedUse": "slicer inspection and bounded internal physical specimen",
            "sha256": digest(coupon_path),
        },
        "claimsBoundary": "No FEA, pressure rating, manufacturing qualification, or physical performance claim is established by this export.",
    }
    manifest_path = root / "MANIFEST.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    manifest["manifestSha256"] = digest(manifest_path)
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
