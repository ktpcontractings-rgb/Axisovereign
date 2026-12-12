# Order #150001 — new-design lattice definition contract

**Specification ID:** `AXI-150001-LATTICE-DEFINITION-SPEC`
**Revision:** `0.2`
**Revision date:** `2026-12-12`
**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Baseline revision:** `INTAKE-0.2`
**Status:** `CONTROLLED_PLANNING_CONTRACT`
**Parent:** `axi-150001-new-design-lattice-definition-spec-v0.1-20261211.md`
**EOSPRINT:** deferred
**Geometry generation:** not performed
**Fabrication:** not authorized

## Purpose

This revision finalizes the document-level contract for the new-design lattice lane. It fixes the condition identifiers, field names, density semantics, orientation notation, manifest requirements, review dispositions, and evidence-state vocabulary used for later work.

It does not select a final topology. It does not establish a qualified gyroid or TPMS design. It does not provide machine, material, process, FEA, physical-test, qualification, safety, patent, or production evidence.

## Controlled status vocabulary

Every field in a future record shall use one of these states:

| State | Meaning |
|---|---|
| `OPEN` | Required information has not been supplied or accepted. |
| `PROPOSED` | A candidate value is offered for review. |
| `ASSUMPTION` | A planning value is being used to structure work. |
| `SOURCE_REPORTED` | A value is transcribed from a named source, without independent verification. |
| `VERIFIED_METADATA` | Identity, bytes, hash, or custody metadata has been independently checked. |
| `MEASURED` | A value comes from a recorded measurement with method, instrument, calibration, and raw-data link. |
| `QUALIFIED` | A value or process has passed the applicable approved qualification decision. |

A planning value shall never be promoted by copying it into a higher-status field.

## Study conditions

The controlled comparison set contains six condition IDs:

| Condition ID | Density target | Orientation | Status |
|---|---:|---|---|
| `RD-L-O1` | 20% nominal design target | `O-1` | `PROPOSED` |
| `RD-L-O2` | 20% nominal design target | `O-2` | `PROPOSED` |
| `RD-M-O1` | 35% nominal design target | `O-1` | `PROPOSED` |
| `RD-M-O2` | 35% nominal design target | `O-2` | `PROPOSED` |
| `RD-H-O1` | 50% nominal design target | `O-1` | `PROPOSED` |
| `RD-H-O2` | 50% nominal design target | `O-2` | `PROPOSED` |

These percentages are design targets for study organization. They are not achieved density values, measured density values, or acceptance limits.

## Candidate families

The lane retains two separate candidate families:

- `strut_based`: a declared graph, cross-section, node-transition rule, trimming rule, and Boolean-union rule.
- `wall_based`: a declared scalar field, domain, phase, level-set rule, wall parameter, and periodic clipping rule.

The family records shall remain separate. A strut candidate shall not be labeled a wall or TPMS candidate. A wall candidate shall not be labeled a gyroid until its complete field definition and topology identity are supplied and reviewed.

The following family fields are fixed as required fields but remain `OPEN`:

| Field group | Required fields |
|---|---|
| Identity | `family_id`, `topology_id`, specification ID, revision, condition ID |
| Geometry basis | cell period, unit system, envelope, cell count, datum, boundary rule |
| Definition | graph and edge list, or complete field equation and domain |
| Density | reference volume, solid-region rule, density-control parameter, calculation method |
| Features | minimum local feature, node/wall rule, transition rule, mesh tolerance |
| Reproducibility | generator/construction method, version, environment, input manifest |
| Output | file type, byte count, SHA-256, generation timestamp, reviewer, limitations |

## Density contract

The design-density field shall be recorded as:

```text
rho_design = V_solid_design / V_reference
```

Each record shall name the calculation basis:

1. continuous mathematical definition;
2. tessellated CAD or mesh geometry; or
3. clipped specimen evaluation volume.

The reference volume, boundary treatment, caps, interface regions, and surface skins shall be stated in the same record. Numerical calibration tolerance shall be recorded separately from any as-built measurement tolerance.

The measured-density field shall be recorded separately:

```text
rho_measured = V_solid_measured / V_reference_measured
```

A measured-density record requires specimen ID, method, instrument, calibration record, uncertainty, raw-data reference, and hash. No measured-density record exists in this revision.

The current planning seeds remain labeled `ASSUMPTION`:

| Density level | Radius seed | Status |
|---|---:|---|
| `RD-L` | 0.30 mm | `ASSUMPTION` |
| `RD-M` | 0.35 mm | `ASSUMPTION` |
| `RD-H` | 0.42 mm | `ASSUMPTION` |

These seeds have not been solved against a geometry definition and do not represent achieved density.

## Orientation contract

The specimen frame is right-handed. The planning orientation records are:

```text
O-1:
  rotation_definition: R_y(0 degrees)
  rotation_frame: specimen_frame
  build_vector_specimen: (0, 0, 1)
  rotation_center: OPEN
  machine_frame_transform: OPEN
  fixture_offsets: OPEN
  load_direction: OPEN
  status: PROPOSED

O-2:
  rotation_definition: R_y(+45 degrees), right-hand convention
  rotation_frame: specimen_frame
  build_vector_specimen: (0.7071, 0, 0.7071)
  rotation_center: OPEN
  machine_frame_transform: OPEN
  fixture_offsets: OPEN
  load_direction: OPEN
  status: PROPOSED
```

The build vectors are specimen-frame planning values. They are not machine placement instructions. Machine-frame transforms, Z-zero method, plate offset, fixture offsets, and sign conventions remain `OPEN`.

## Machine-independent screening contract

The worksheet v0.2 planning screens are retained as `ASSUMPTION` or `PROPOSED` values for later specialist review:

- minimum local solid diameter: 0.60 mm;
- minimum nominal strut diameter: 0.60 mm;
- minimum node-neck diameter: 0.75 mm;
- minimum connected powder/access passage: 1.00 mm;
- support-removal access gap: 1.50 mm;
- unsupported projected span screen: 1.00 mm;
- provisional recoater/plate clearance screen: 1.00 mm;
- computational density tolerance proposal: plus or minus 1 percentage point.

These values are planning screens. They are not measured capability limits, machine limits, manufacturing acceptance criteria, or qualification criteria.

## Required future artifact manifest

Every generated geometry or analysis artifact shall have a companion manifest with:

- artifact ID and condition ID;
- family and topology identity;
- specification ID and revision;
- baseline ID and revision;
- all input parameters and units;
- density method and reference volume;
- orientation record and transform status;
- generator or construction method and version;
- execution environment;
- output file name, type, byte count, and SHA-256;
- generation timestamp;
- reviewer and disposition;
- known limitations;
- linked source and evidence-record IDs.

A file hash proves byte identity. It does not prove engineering validity.

## Gate register

| Gate | Requirement | Current status |
|---|---|---|
| `L0` definition completeness | Complete topology/field, parameters, units, boundary rules, and reproducible construction method | `OPEN` |
| `L1` density mapping | Solved parameters, calculated densities, error, feature checks, and reviewed tolerance | `OPEN` |
| `L2` orientation traceability | Rotation center, transforms, offsets, build vector, load direction, support and powder access | `OPEN` |
| `L3` analysis readiness | Geometry hash, material model, loads, mesh, convergence, and reproducible inputs | `OPEN` |
| `MM` machine/material basis | Machine, recoater, laser, powder, thermal, and process records | `OPEN` |
| `V` physical validation | Specimen, test method, calibrated measurement, raw data, and review | `OPEN` |
| `Q` qualification/release | Approved qualification decision and release record | `OPEN` |

## Authorized next bounded work

The next non-machine-dependent work may prepare field-complete templates, condition registers, source-recovery requests, review packets, and deterministic calculation specifications. It may not generate geometry, solve radii, calibrate density, create an EOSPRINT job, run FEA, fabricate, operate a machine, or declare qualification.

The EOSPRINT gate remains `OPEN`. Geometry, FEA, fabrication, physical validation, manufacturing qualification, and release remain blocked.

## Review disposition

This revision is ready for field-level specialist review as a controlled planning contract. It is not a geometry release and does not change the status of the prior worksheet, historical artifacts, or machine/material evidence.
