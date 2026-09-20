# TDA Sequence Analysis for Drone, Bridge, and Weld Inspection

## Purpose

The owner-supplied `dynamic_root.py` module is integrated as a **server-side TDA/sequence-analysis layer** for research and inspection workflows. It generates bounded numeric sequences and computes metrics including entropy, recurrence-style proxies, topological-data-analysis persistence proxies, and chi-square outputs. The module is not the engineering Dynamic Root implementation and does not generate geometry or G-code.

## Supported workstreams

The agent tool accepts the following explicit workstream labels:

| Workstream | Intended use | Required interpretation |
|---|---|---|
| `drone` | Analyze sequences derived from drone observations or mission telemetry | Research evidence only; no flight-control commands are produced. |
| `infrastructure` | Analyze bounded infrastructure-condition signals | Requires attributable source data and qualified engineering interpretation. |
| `drone-infrastructure` | Combine drone-derived observations with infrastructure analysis | Supports comparison and anomaly-screening research, not structural certification. |
| `bridge-inspection` | Analyze sequences derived from bridge scans or inspection observations | Point-cloud registration, calibration, and engineering acceptance remain separate steps. |
| `weld-inspection` | Analyze sequences derived from weld-inspection observations | This does not replace qualified NDE, weld acceptance criteria, or inspector sign-off. |
| `metal-inspection` | Analyze sequences derived from the materials/metal agent’s surface, weld, or metal-condition observations | Research screening only; it does not certify material condition or replace qualified metallurgical/NDE review. |

## Surface-resolution target

The tool carries `surfaceResolutionMicrons` as metadata. The default target is **0.5 microns**, reflecting the current bridge/weld surface-inspection requirement. The module reports this as `target-only-not-measured-by-this-module`. It does not prove that a scanner, microscope, LiDAR system, or point-cloud pipeline achieved 0.5-micron accuracy.

A qualified inspection pipeline must independently establish calibration, sampling density, uncertainty, registration error, environmental controls, and traceable reference artifacts before any micron-level measurement is accepted.

## Digital-twin boundary

The analyzer can operate on a bounded numeric representation derived from an inspection pipeline. It does not ingest raw point clouds, control a scanner, register a model, create a CAD/BIM twin, or certify a bridge or weld condition. A future digital-twin adapter must preserve source identifiers, coordinate frames, timestamps, calibration records, transformation history, and integrity hashes while keeping raw protected artifacts server-side.

## Safety and evidence status

Every result is marked review-only and includes the supplied module digest, input parameters, and execution provenance. The result explicitly reports that scanner control, digital-twin generation, weld acceptance, structural validation, engineering validation, physical validation, machine control, and flight control were not performed. Metrics must be routed to a qualified drone, infrastructure, materials, or NDE specialist before they are used in an engineering decision.

## Existing DOT weld-inspection workflow integration

The proxy is directly available to **Dr. Kaelen Morrow** through the `molecular-engineer` agent profile. Her workflow instruction routes attributable DOT weld and metal observations through the `weld-inspection` or `metal-inspection` workstream and preserves inspection identifiers and provenance for qualified NDE and metallurgical review. The tool is restricted to the materials, lattice, continuity, and chain-of-custody agent set; unrelated agents cannot invoke it.

This integration extends the existing workflow rather than creating a replacement weld database. The current recovery project contains historical weld-related Boardroom records and technical-package evidence, but no separately restored current table named `weld_inspections` or DOT-specific inspection route was found. Any historical DOT inspection schema or workflow not present in the current project must be recovered from the attributable archive before it can be recreated as a current database structure.

The received module is stored server-side with SHA-256 `c10cb3e5560742c526c5586d243334a00a1ae7d0e411768208c89300dbb07db7`. This differs from the separately supplied 2,402-byte Dynamic Root digest and is therefore not connected to the protected engineering Root route.
