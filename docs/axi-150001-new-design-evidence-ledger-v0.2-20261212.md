# Order #150001 — new-design evidence ledger

**Ledger ID:** `AXI-150001-NEW-DESIGN-EVIDENCE-LEDGER`
**Revision:** `0.2`
**Prepared:** 2026-12-12
**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Baseline revision:** `INTAKE-0.2`
**Status:** `CONTROLLED_PLANNING_LEDGER`
**Scope:** New-design lattice definition and evidence closure

## Ledger purpose

This ledger separates historical source material, owner-controlled planning records, metadata verification, engineering measurements, and qualification decisions. It records what is available for the new-design lane and what remains open.

The ledger does not promote planning material into engineering evidence. It does not establish a qualified lattice, a 15,000-psi result, a manufacturing process, a patent conclusion, or a production release.

## Evidence-state vocabulary

| State | Use |
|---|---|
| `OPEN` | Required evidence or decision is absent. |
| `PROPOSED` | Candidate value or method is submitted for review. |
| `ASSUMPTION` | Planning value used to structure work. |
| `SOURCE_REPORTED` | Value transcribed from a named source. |
| `VERIFIED_METADATA` | Identity, bytes, hash, or custody metadata independently checked. |
| `MEASURED` | Calibrated measurement with method and raw-data linkage. |
| `QUALIFIED` | Approved qualification decision supported by the required record set. |

## Record register

| ID | Record | Status | Current disposition |
|---|---|---|---|
| `EL-001` | Historical June lattice source text, Vault `3150001` | `SOURCE_REPORTED` / `VERIFIED_METADATA` for recovered text bytes | Historical draft. Not a controlling design. |
| `EL-002` | Historical August lattice source text, Vault `3150002` | `SOURCE_REPORTED` / `VERIFIED_METADATA` for recovered text bytes | Historical draft with unresolved fields. Does not supersede `EL-001`. |
| `EL-003` | Prior binary STL, Vault `2730001` | `VERIFIED_METADATA` for recorded object identity | Recorded topology and unit issues remain unresolved. Not a qualified geometry. |
| `EL-004` | Six-row staging matrix | `PROPOSED` / `ASSUMPTION` | Planning rows only. SHA-256 remains `082e50e9374e6879f3fd14d33412e15960519b2e7d74e87094439170623be831`. |
| `EL-005` | Density provenance record | `PROPOSED` / `ASSUMPTION` | Planning assignments only. SHA-256 remains `99560bd2e3240f73150c18548b4d3eb6b8a48a9a421a25b6bbdd74f47f323843`. |
| `EL-006` | Planning baseline manifest | `VERIFIED_METADATA` for recorded local hashes | Establishes planning baseline custody, not engineering validity. |
| `EL-007` | Controlled worksheet v0.2 | `PROPOSED` / `ASSUMPTION` | Machine-independent screens and radius seeds for review. No geometry generated. |
| `EL-008` | Definition contract v0.2 | `PROPOSED` | Field and status contract for later work. No topology selected. |
| `EL-009` | Machine/material specification template | `PROPOSED` | Evidence-capture form. Required machine, laser, recoater, powder, and process fields remain open. |
| `EL-010` | EOS M290 specialist review | `SOURCE_REPORTED` | Final gate `OPEN`; machine, material, process, transform, and evidence fields unresolved. |

## Definition fields

| Field | Required evidence | Status | Closure owner/lane |
|---|---|---|---|
| Family identity | Stable `strut_based` or `wall_based` identifier | `OPEN` | Lattice engineering |
| Topology identity | Graph/edge list or complete scalar field | `OPEN` | Lattice engineering |
| Cell period | Declared value, units, and rationale | `ASSUMPTION` at 4.000 mm; acceptance `OPEN` | Lattice engineering |
| Envelope | Specimen dimensions and datum planes | `ASSUMPTION` at 20 mm cube; acceptance `OPEN` | Lattice engineering |
| Boundary rule | Clipping, caps, interface, and periodic join behavior | `PROPOSED` | Lattice engineering |
| Density basis | Reference volume and solid-volume rule | `PROPOSED` | Lattice engineering |
| Density mapping | Solved parameter for RD-L/M/H | `OPEN` | Lattice engineering |
| Density tolerance | Reviewed computational tolerance and separate measured tolerance | `PROPOSED` at ±1 percentage point for calculation only | Lattice engineering + AM |
| Minimum features | Local diameter, node neck, wall, passage, and transition rules | `PROPOSED` / `ASSUMPTION` | Lattice engineering + AM |
| Construction method | Reproducible generator/CAD/mesh method and version | `OPEN` | Lattice engineering |
| Geometry output | File, bytes, hash, manifest, and reviewer | `OPEN` | Lattice engineering |

## Orientation and load fields

| Field | O-1 | O-2 | Status |
|---|---|---|---|
| Rotation definition | `R_y(0°)` | `R_y(+45°)` right-hand | `PROPOSED` |
| Specimen-frame build vector | `(0,0,1)` | `(0.7071,0,0.7071)` | `PROPOSED` |
| Rotation center | `OPEN` | `OPEN` | `OPEN` |
| Machine-frame transform | `OPEN` | `OPEN` | `OPEN` |
| Fixture offsets | `OPEN` | `OPEN` | `OPEN` |
| Z-zero/build-plate datum | `OPEN` | `OPEN` | `OPEN` |
| Load direction and fixture relationship | `OPEN` | `OPEN` | `OPEN` |
| Down-facing geometry | `OPEN` | `OPEN` | `OPEN` |
| Support and powder-access path | `OPEN` | `OPEN` | `OPEN` |

## Machine, recoater, laser, and process fields

All fields in this section are `OPEN` unless a later source record supplies them. Generic EOS M290 values shall not be used to close them.

| Group | Required fields |
|---|---|
| Machine identity | machine model, serial, asset/device ID, EOSYSTEM ID, firmware/software version and hash |
| Recoater identity | blade/roller/other, manufacturer/model, material, installed component ID |
| Recoater operation | speed, direction, acceleration/load limits, deposition mode, bed preparation |
| Recoater geometry | sweep plane, dimensions, edge geometry, clearance envelope, plate datum, offsets, transform |
| Recoater controls | collision criterion, guard zones, alarms, thresholds, monitoring, maintenance, calibration |
| Laser identity | count, module IDs, manufacturer/model, wavelength, optics, focus, spot diameter |
| Laser calibration | rated power, operating range, power calibration, certificate, date, method, uncertainty |
| Exposure parameters | power, speed, hatch, layer thickness, contour settings, strategy, rotation, remelt, skywriting |
| Environment | gas type/flow, oxygen limit, preheat, dwell/cooling, thermal and melt-pool monitoring |
| Build linkage | machine/job ID, operator, build date, witness-coupon mapping, raw logs and hashes |

## Material and validation fields

| Field | Status |
|---|---|
| Exact alloy designation, including Grade 5 versus Ti-6Al-4V-ELI | `OPEN` |
| Powder supplier, product ID, lot, certificate, and storage history | `OPEN` |
| O/N/H chemistry and particle-size distribution | `OPEN` |
| Powder density, flowability, morphology, and recycling history | `OPEN` |
| Stress relief, HIP/no-HIP basis, and thermal record | `OPEN` |
| Surface-finish and dimensional criteria | `OPEN` |
| Witness-coupon placement and test mapping | `OPEN` |
| Calibrated physical-test method and raw results | `OPEN` |
| FEA solver, model, mesh, loads, convergence, and result hash | `OPEN` |
| Qualification decision and release record | `OPEN` |

## Gate disposition

| Gate | Status | Reason |
|---|---|---|
| Definition contract | `CONTROLLED_PLANNING_CONTRACT` | Document fields and status semantics fixed; candidate topology fields remain open. |
| Evidence ledger | `CONTROLLED_PLANNING_LEDGER` | Planning and evidence states separated; source gaps registered. |
| L0 definition completeness | `OPEN` | No complete topology/field and reproducible construction record. |
| L1 density mapping | `OPEN` | No solved geometry mapping or accepted density record. |
| L2 orientation traceability | `OPEN` | No rotation center, machine transform, fixture offset, or load relationship. |
| L3 analysis readiness | `OPEN` | No geometry hash, material model, analysis inputs, or convergence record. |
| Machine/material basis | `OPEN` | Required source fields are absent. |
| EOSPRINT | `DEFERRED` / `OPEN` | Native job creation remains blocked. |
| FEA | `NOT RUN` | No analysis execution occurred. |
| Fabrication | `NOT AUTHORIZED` | No machine operation or build occurred. |
| Qualification/release | `OPEN` | No validation or qualification evidence exists. |

## Next non-machine-dependent actions

1. Have the Lattice Engineer review the definition contract field by field.
2. Have the Additive Manufacturing specialist review the machine-independent screens and identify process dependencies.
3. Record each specialist disposition as `PASS`, `FAIL`, or `OPEN` against a field ID.
4. Reconcile disagreements through SIGMA without overwriting specialist findings.
5. Prepare a deterministic, review-only calculation specification for a later authorized offline pass.
6. Keep all machine, geometry-generation, FEA, fabrication, qualification, and release gates open.

## Evidence boundary

This ledger is an internal planning and traceability record. It records byte and metadata status where stated. It does not validate technical claims, establish manufacturing capability, prove strength, establish clinical safety, determine patentability, or authorize external filing or release.
