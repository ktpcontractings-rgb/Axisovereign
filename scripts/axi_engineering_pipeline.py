#!/usr/bin/env python3
"""Axi-Sovereign internal geometry/FEA preparation pipeline.

This tool performs bounded, reproducible engineering preparation only:
- validates and canonicalizes a surface mesh with trimesh/meshio;
- creates a tetrahedral volume mesh with the Gmsh Python API;
- writes an Abaqus/CalculiX input deck from the volume mesh;
- records SHA-256 hashes and an explicit non-qualification boundary.

It does not certify material properties, printability, strength, safety, or
physical performance. CalculiX execution is opt-in (--run-calculix) and its
results remain a study result until independently reviewed and correlated.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import gmsh
import meshio
import numpy as np
import trimesh


SCHEMA_VERSION = 2
PIPELINE_VERSION = "axi-engineering-pipeline-v2"
PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CONTROLS = {
    "material": PROJECT_ROOT / "engineering/ti-6al-4v-study-card-v1.json",
    "mesh": PROJECT_ROOT / "engineering/mesh-acceptance-v1.json",
    "boundary": PROJECT_ROOT / "engineering/compression-boundary-conditions-v1.json",
    "convergence": PROJECT_ROOT / "engineering/mesh-convergence-plan-v1.json",
}


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def load_control(path: Path, expected_status: str | None = None) -> dict[str, Any]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if expected_status and data.get("status") != expected_status:
        raise ValueError(f"{path} must have status {expected_status!r}.")
    return data


def as_mesh(path: Path) -> trimesh.Trimesh:
    loaded = trimesh.load(path, force="mesh", process=False)
    if isinstance(loaded, trimesh.Scene):
        if not loaded.geometry:
            raise ValueError("Input scene contains no geometry.")
        loaded = trimesh.util.concatenate(tuple(loaded.geometry.values()))
    if not isinstance(loaded, trimesh.Trimesh):
        raise TypeError(f"Unsupported mesh type: {type(loaded).__name__}")
    return loaded


def validate_surface(input_path: Path, canonical_path: Path) -> dict[str, Any]:
    mesh = as_mesh(input_path)
    before = {"vertices": len(mesh.vertices), "faces": len(mesh.faces)}
    mesh.process(validate=True)
    mesh.remove_unreferenced_vertices()
    mesh.update_faces(mesh.nondegenerate_faces())
    mesh.update_faces(mesh.unique_faces())
    mesh.remove_infinite_values()
    mesh.export(canonical_path)
    edge_use = np.bincount(mesh.edges_unique_inverse)
    boundary_edges = int(np.count_nonzero(edge_use == 1))
    after = {"vertices": len(mesh.vertices), "faces": len(mesh.faces)}
    bounds = [[float(round(value, 6)) for value in row] for row in mesh.bounds]
    return {
        "source": str(input_path),
        "canonicalSurface": str(canonical_path),
        "before": before,
        "after": after,
        "watertight": bool(mesh.is_watertight),
        "isVolume": bool(mesh.is_volume),
        "eulerNumber": int(mesh.euler_number),
        "windingConsistent": bool(mesh.is_winding_consistent),
        "bounds": bounds,
        "surfaceArea": float(mesh.area),
        "boundaryEdges": boundary_edges,
        "status": "ready-for-volume-meshing" if mesh.is_watertight and mesh.is_volume else "blocked-open-or-invalid-surface",
    }


def canonicalize_with_meshio(stl_path: Path, output_path: Path) -> dict[str, Any]:
    """Round-trip the canonical surface through meshio for a second parser boundary."""
    surface = meshio.read(stl_path)
    meshio.write(output_path, surface, file_format="stl")
    return {
        "input": str(stl_path),
        "output": str(output_path),
        "points": int(len(surface.points)),
        "cells": {block.type: int(len(block.data)) for block in surface.cells},
    }


def generate_volume_mesh(stl_path: Path, msh_path: Path, mesh_size: float) -> dict[str, Any]:
    """Create a tetrahedral mesh from a watertight STL using Gmsh's API."""
    gmsh.initialize(["-no_popup"])
    try:
        gmsh.model.add("axi_internal_volume")
        gmsh.merge(str(stl_path))
        gmsh.model.mesh.classifySurfaces(math.radians(40), True, True, math.pi)
        gmsh.model.mesh.createGeometry()
        surfaces = [tag for dimension, tag in gmsh.model.getEntities(2) if dimension == 2]
        if not surfaces:
            raise RuntimeError("Gmsh reconstructed no surfaces from the input STL.")
        loop = gmsh.model.geo.addSurfaceLoop(surfaces)
        gmsh.model.geo.addVolume([loop])
        gmsh.model.geo.synchronize()
        gmsh.option.setNumber("Mesh.MeshSizeMin", mesh_size)
        gmsh.option.setNumber("Mesh.MeshSizeMax", mesh_size)
        gmsh.model.mesh.generate(3)
        gmsh.write(str(msh_path))
        node_tags, _, _ = gmsh.model.mesh.getNodes()
        element_types, element_tags, _ = gmsh.model.mesh.getElements(3)
        tetra_count = 0
        for element_type, tags in zip(element_types, element_tags):
            if element_type in (4, 11, 29, 30):
                tetra_count += len(tags)
        return {"nodes": int(len(node_tags)), "volumeElements": int(tetra_count), "meshSize": mesh_size}
    finally:
        gmsh.finalize()


def tetra_cells(volume: meshio.Mesh) -> tuple[list[list[float]], list[list[int]]]:
    points = volume.points[:, :3].tolist()
    for block in volume.cells:
        if block.type == "tetra":
            return points, block.data.tolist()
    raise ValueError("The Gmsh output contains no tetrahedral cell block.")


def evaluate_mesh_quality(msh_path: Path, acceptance: dict[str, Any], surface_boundary_edges: int) -> dict[str, Any]:
    volume = meshio.read(msh_path)
    points, tetrahedra = tetra_cells(volume)
    xyz = np.asarray(points, dtype=float)
    zero_volume = 0
    negative_volume = 0
    min_scaled_jacobian = 1.0
    max_aspect_ratio = 0.0
    used_nodes: set[int] = set()
    for tet in tetrahedra:
        used_nodes.update(int(node) for node in tet)
        p = xyz[np.asarray(tet, dtype=int)]
        a, b, c, d = p
        signed_volume = float(np.linalg.det(np.stack((b - a, c - a, d - a), axis=1)) / 6.0)
        if abs(signed_volume) < 1e-14:
            zero_volume += 1
        elif signed_volume < 0:
            negative_volume += 1
        edges = [float(np.linalg.norm(p[i] - p[j])) for i, j in ((0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 3))]
        positive_edges = [edge for edge in edges if edge > 0]
        if positive_edges:
            max_aspect_ratio = max(max_aspect_ratio, max(positive_edges) / min(positive_edges))
        corner_quality = []
        for i, j, k, l in ((0, 1, 2, 3), (1, 0, 2, 3), (2, 0, 1, 3), (3, 0, 1, 2)):
            vectors = (p[j] - p[i], p[k] - p[i], p[l] - p[i])
            denominator = float(np.prod([np.linalg.norm(vector) for vector in vectors]))
            corner_quality.append(abs(float(np.linalg.det(np.stack(vectors, axis=1)))) / denominator if denominator else 0.0)
        min_scaled_jacobian = min(min_scaled_jacobian, min(corner_quality))
    gates = acceptance["hardGates"]
    orphan_nodes = len(points) - len(used_nodes)
    duplicate_element_ids = len(tetrahedra) - len(set(range(len(tetrahedra))))
    checks = {
        "volumeElementsMinimum": len(tetrahedra) >= gates["volumeElementsMinimum"],
        "zeroVolumeElementsMaximum": zero_volume <= gates["zeroVolumeElementsMaximum"],
        "negativeVolumeElementsMaximum": negative_volume <= gates["negativeVolumeElementsMaximum"],
        "duplicateElementIdsMaximum": duplicate_element_ids <= gates["duplicateElementIdsMaximum"],
        "orphanNodesMaximum": orphan_nodes <= gates["orphanNodesMaximum"],
        "minScaledJacobianMinimum": min_scaled_jacobian >= gates["minScaledJacobianMinimum"],
        "maxAspectRatioMaximum": max_aspect_ratio <= gates["maxAspectRatioMaximum"],
        "surfaceBoundaryEdgesMaximum": surface_boundary_edges <= gates["surfaceBoundaryEdgesMaximum"],
    }
    return {
        "accepted": all(checks.values()),
        "checks": checks,
        "metrics": {
            "volumeElements": len(tetrahedra),
            "zeroVolumeElements": zero_volume,
            "negativeVolumeElements": negative_volume,
            "duplicateElementIds": duplicate_element_ids,
            "orphanNodes": orphan_nodes,
            "surfaceBoundaryEdges": surface_boundary_edges,
            "minScaledJacobian": min_scaled_jacobian,
            "maxAspectRatio": max_aspect_ratio,
        },
        "thresholds": gates,
    }


def write_calculix_deck(msh_path: Path, deck_path: Path, material: dict[str, Any], boundary: dict[str, Any]) -> dict[str, Any]:
    volume = meshio.read(msh_path)
    points, tetrahedra = tetra_cells(volume)
    z_values = [point[2] for point in points]
    z_min, z_max = min(z_values), max(z_values)
    tolerance = max((z_max - z_min) * 1e-6, 1e-7)
    fixed = [index + 1 for index, point in enumerate(points) if abs(point[2] - z_min) <= tolerance]
    loaded = [index + 1 for index, point in enumerate(points) if abs(point[2] - z_max) <= tolerance]
    if not fixed or not loaded:
        raise ValueError("Could not identify non-empty top/bottom node sets for the study deck.")

    lines = [
        "*HEADING",
        "AXI INTERNAL STUDY DECK — NOT AN ACCEPTANCE RESULT",
        "** Generated by axi_engineering_pipeline.py",
        "** Material card is controlled internal study input, not certified Ti-6Al-4V data.",
        f"** Boundary specification: {boundary['boundaryConditionId']} revision {boundary['revision']}.",
        "*NODE",
    ]
    lines.extend(f"{index}, {x:.12g}, {y:.12g}, {z:.12g}" for index, (x, y, z) in enumerate(points, start=1))
    lines.append("*ELEMENT, TYPE=C3D4, ELSET=EALL")
    lines.extend(f"{index}, {', '.join(str(node + 1) for node in element)}" for index, element in enumerate(tetrahedra, start=1))
    lines.append("*NSET, NSET=FIXED")
    lines.extend(", ".join(str(node) for node in fixed[index:index + 16]) for index in range(0, len(fixed), 16))
    lines.append("*NSET, NSET=LOAD_TOP")
    lines.extend(", ".join(str(node) for node in loaded[index:index + 16]) for index in range(0, len(loaded), 16))
    lines.extend([
        "*MATERIAL, NAME=TI6AL4V_STUDY_INPUT",
        "*ELASTIC",
        f"{material['elastic']['youngsModulusMPa']:.12g}, {material['elastic']['poissonsRatio']:.12g}",
        "*DENSITY",
        f"{material['elastic']['densityTonnesPerMm3']:.12g}",
        "*SOLID SECTION, ELSET=EALL, MATERIAL=TI6AL4V_STUDY_INPUT",
        ",",
        "*STEP, NLGEOM=YES",
        "*STATIC",
        "0.01, 1.0, 1e-08, 0.05",
        "*BOUNDARY",
        "FIXED, 1, 3, 0.",
        "LOAD_TOP, 1, 1, 0.",
        "LOAD_TOP, 2, 2, 0.",
        f"LOAD_TOP, 3, 3, {-float(boundary['topFace']['displacementMm']):.12g}",
        "*NODE FILE",
        "U, RF",
        "*EL FILE",
        "S, E",
        "*END STEP",
        "** STATUS: study deck only; no solver result or engineering acceptance is implied.",
    ])
    deck_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return {"nodes": len(points), "tetrahedra": len(tetrahedra), "fixedNodes": len(fixed), "loadedNodes": len(loaded)}


def run_calculix(deck_path: Path, workdir: Path) -> dict[str, Any]:
    if shutil.which("ccx") is None:
        raise RuntimeError("CalculiX executable 'ccx' is not available on PATH.")
    job = deck_path.stem
    completed = subprocess.run(["ccx", job], cwd=workdir, text=True, capture_output=True, timeout=300, check=False)
    return {"returnCode": completed.returncode, "stdoutTail": completed.stdout[-2000:], "stderrTail": completed.stderr[-2000:]}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="Input STL/OBJ surface mesh")
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--mesh-size", type=float, default=2.0)
    parser.add_argument("--material-card", type=Path, default=DEFAULT_CONTROLS["material"])
    parser.add_argument("--mesh-acceptance", type=Path, default=DEFAULT_CONTROLS["mesh"])
    parser.add_argument("--boundary-conditions", type=Path, default=DEFAULT_CONTROLS["boundary"])
    parser.add_argument("--convergence-plan", type=Path, default=DEFAULT_CONTROLS["convergence"])
    parser.add_argument("--allow-open", action="store_true", help="Write validation evidence but do not attempt volume meshing")
    parser.add_argument("--run-calculix", action="store_true", help="Opt-in execution of the generated study deck")
    args = parser.parse_args()
    if not args.input.exists():
        raise SystemExit(f"Input mesh does not exist: {args.input}")
    if args.mesh_size <= 0:
        raise SystemExit("Mesh size must be positive.")

    material = load_control(args.material_card, "controlled_internal_study_input")
    mesh_acceptance = load_control(args.mesh_acceptance, "approved_for_internal_study")
    boundary = load_control(args.boundary_conditions, "approved_for_internal_study")
    convergence = load_control(args.convergence_plan, "approved_for_internal_study")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    canonical = args.out_dir / "canonical_surface.stl"
    meshio_surface = args.out_dir / "canonical_surface_meshio.stl"
    msh = args.out_dir / "volume_mesh.msh"
    deck = args.out_dir / "calculix_study.inp"
    validation = validate_surface(args.input, canonical)
    meshio_report = canonicalize_with_meshio(canonical, meshio_surface)
    receipt: dict[str, Any] = {
        "schemaVersion": SCHEMA_VERSION,
        "pipeline": PIPELINE_VERSION,
        "createdAt": utc_now(),
        "classification": "internal-only",
        "status": "not-qualified",
        "input": {"path": str(args.input), "sha256": sha256_file(args.input)},
        "validation": validation,
        "meshioRoundTrip": meshio_report,
        "controls": {
            "materialCard": {"path": str(args.material_card), "sha256": sha256_file(args.material_card), "id": material["materialId"], "revision": material["revision"]},
            "meshAcceptance": {"path": str(args.mesh_acceptance), "sha256": sha256_file(args.mesh_acceptance), "id": mesh_acceptance["acceptanceId"], "revision": mesh_acceptance["revision"]},
            "boundaryConditions": {"path": str(args.boundary_conditions), "sha256": sha256_file(args.boundary_conditions), "id": boundary["boundaryConditionId"], "revision": boundary["revision"]},
            "convergencePlan": {"path": str(args.convergence_plan), "sha256": sha256_file(args.convergence_plan), "id": convergence["planId"], "revision": convergence["revision"]},
        },
        "outputs": {},
        "boundaries": [
            "No manufacturing, safety, strength, or 15,000 PSI claim is made.",
            "The material card is a controlled elastic study input; lot/process/orientation strength data are absent.",
            "CalculiX execution is blocked unless mesh gates and the approved control files are present.",
            "A CalculiX result, if requested, is not independent engineering acceptance.",
            "No external transfer or machine execution is performed by this script.",
        ],
    }
    receipt["outputs"]["canonicalSurface"] = {"path": str(canonical), "sha256": sha256_file(canonical)}
    receipt["outputs"]["meshioSurface"] = {"path": str(meshio_surface), "sha256": sha256_file(meshio_surface)}

    if not validation["watertight"] or not validation["isVolume"]:
        receipt["status"] = "blocked-open-or-invalid-surface"
        receipt["nextAction"] = "Repair and independently review the surface before volume meshing."
        (args.out_dir / "pipeline-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(receipt, indent=2))
        return 2 if not args.allow_open else 0

    receipt["volumeMesh"] = generate_volume_mesh(canonical, msh, args.mesh_size)
    receipt["outputs"]["volumeMesh"] = {"path": str(msh), "sha256": sha256_file(msh)}
    receipt["meshQuality"] = evaluate_mesh_quality(msh, mesh_acceptance, validation["boundaryEdges"])
    if not receipt["meshQuality"]["accepted"]:
        receipt["status"] = "blocked-mesh-quality-gates"
        receipt["nextAction"] = "Repair or refine the mesh, then repeat the acceptance checks before deck generation or solver execution."
        (args.out_dir / "pipeline-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(receipt, indent=2))
        return 3
    receipt["calculixDeck"] = write_calculix_deck(msh, deck, material, boundary)
    receipt["outputs"]["calculixDeck"] = {"path": str(deck), "sha256": sha256_file(deck)}
    if args.run_calculix:
        receipt["calculixRun"] = run_calculix(deck, args.out_dir)
        receipt["status"] = "study-run-requires-independent-review" if receipt["calculixRun"]["returnCode"] == 0 else "study-run-failed"
    else:
        receipt["status"] = "volume-mesh-and-study-deck-generated"
        receipt["nextAction"] = "Run CalculiX only after engineering review of mesh, material inputs, and boundary conditions."
    (args.out_dir / "pipeline-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(receipt, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
