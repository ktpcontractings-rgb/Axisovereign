# EOS M290 / EOSPRINT reviewer pre-read

**Review scope:** Proposed lattice build matrix and manual EOSPRINT preparation workflow

**Reviewers:** Hive Lattice Engineer and Process Development specialist

**Baseline:** `AXI-150001-NEW-DESIGN-001`, revision `INTAKE-0.1`

**Matrix artifact:** `8a74834f1aac11f1d254d542264794d5a46805b2ea315a9128a7d0e2df71cf25`

**Status:** Internal exploration; review only

## Review objective

The reviewers are evaluating whether the proposed six-cell matrix and manual-entry procedure are internally coherent and complete enough for a later, separately authorized EOSPRINT job-preparation activity.

The review does not select final geometry, qualify either orientation, validate EOS M 290 process parameters, authorize fabrication, or establish a 15,000-PSI result.

## Matrix structure

The current matrix contains six primary conditions:

```text
3 relative-density levels × 2 build orientations = 6 condition cells
```

| Condition family | Identifier | Current state |
|---|---|---|
| Low density | `RD-L` | Numeric value open |
| Mid density | `RD-M` | Numeric value open; historical approximately 35% is context only |
| High density | `RD-H` | Numeric value open |
| Baseline orientation | `O-1` | Proposed `0°` about specimen `Y` |
| Tilted orientation | `O-2` | Proposed `+45°` about specimen `Y` |

The CSV contains one row for each combination of these factors. It does not set specimen count, repeat builds, material condition, post-processing, or acceptance criteria.

## Proposed orientation parameters

The staging file uses a right-handed specimen frame. The build vector points from the build plate into the growing part and is expressed in specimen coordinates.

| Orientation | Rotation | Build vector | Interpretation |
|---|---:|---|---|
| `O-1` | `Rᵧ(0°)` | `(0, 0, 1)` | Machine build direction aligned with specimen `Z` |
| `O-2` | `Rᵧ(+45°)` | `(0.7071, 0, 0.7071)` | Specimen tilted 45° about specimen `Y` using the right-hand rule |

The reviewers must confirm that the specimen frame, sign convention, machine-frame transform, and intended load direction are all explicit. The vector in the CSV is a verification value. It is not assumed to be a native EOSPRINT input token.

## What the CSV contains

The staging CSV has 19 columns. Its fields fall into four groups.

### Experiment identifiers

- `condition_id`
- `baseline_id`
- `baseline_revision`
- `relative_density_level`
- `orientation_id`
- `source_artifact`

These fields preserve the Axi-Sovereign evidence and experiment identity. They are not EOSPRINT process parameters.

### Orientation records

- `rotation_axis`
- `rotation_angle_deg`
- `build_vector_x`
- `build_vector_y`
- `build_vector_z`
- `vector_frame`
- `build_vector_direction`

These fields describe and verify the proposed transform. The actual transform must be applied and checked through EOSPRINT or an approved CAD/CAM placement workflow.

### Workflow metadata

- `machine_target`
- `post_processing_state`
- `eosprint_import_status`
- `review_status`
- `notes`

These fields support review and evidence custody. They do not constitute an EOSPRINT job file.

### Unresolved design value

- `planned_relative_density_percent`

This field is intentionally blank. The three density values must be selected in the new-design revision with a definition, unit, calculation method, tolerance, rationale, and reviewer.

## EOSPRINT workflow facts used by the procedure

The procedure assumes that the operator will use the native EOSPRINT workflow for:

1. opening the authorized new-design geometry;
2. selecting the EOS M 290 target;
3. selecting the approved Ti-6Al-4V material set;
4. selecting the reviewed process-parameter set;
5. applying and verifying the placement transform;
6. reviewing supports and build-envelope clearance; and
7. saving a reviewable native job record.

The CSV does not provide the values for the native machine, material, or process selections.

## Native parameters still required

The following entries must come from approved EOSPRINT, EOSYSTEM, material-set, or process-development records:

- EOSPRINT version;
- EOSYSTEM version;
- EOS M 290 machine or machine-connection identity;
- material-set name and version;
- layer thickness;
- laser power;
- scan speed;
- hatch spacing;
- exposure strategy;
- contour, upskin, and downskin settings;
- scan rotation or direction settings;
- support-generation settings;
- build-plate placement;
- powder lot and reuse state; and
- calibration status.

No value should be copied from a default merely because it appears in EOSPRINT. Each selected value needs a source, unit, revision, rationale, and reviewer.

## Support and thermal review focus

The Lattice Engineer should review the geometry-dependent questions:

- Which orientation exposes large down-facing regions?
- Can supports be reached and removed without damaging lattice members?
- Are internal supports or powder trapped?
- Does the orientation change the intended load direction?
- Does the orientation preserve dimensional and CT inspection access?

The Process Development specialist should review the machine-dependent questions:

- Does the proposed transform map correctly into the EOS M 290 machine frame?
- Does either orientation create large or abrupt scanned layer areas?
- Are heat-transfer paths to the build plate adequate for review?
- Are recoater forces and support stiffness addressed?
- Are the support and post-processing assumptions compatible with the actual EOSPRINT workflow?
- Which values belong in the material or process set rather than manual job entry?

## Reviewer decisions requested

Each reviewer should return a written disposition for the following items:

| Decision | Required disposition |
|---|---|
| Coordinate frame | `PASS`, `FAIL`, or `OPEN` |
| O-1 definition | `PASS`, `FAIL`, or `OPEN` |
| O-2 definition | `PASS`, `FAIL`, or `OPEN` |
| Machine-frame transform | `PASS`, `FAIL`, or `OPEN` |
| Support-access assumptions | `PASS`, `FAIL`, or `OPEN` |
| EOSPRINT workflow steps | `PASS`, `FAIL`, or `OPEN` |
| Native parameter completeness | `PASS`, `FAIL`, or `OPEN` |
| CSV-to-workflow mapping | `PASS`, `FAIL`, or `OPEN` |
| Required next action | One bounded action with an owner |

A `PASS` means only that the reviewed definition or procedure is internally acceptable for the next review stage. It does not authorize fabrication or qualify the design.

## Known schema limitation

The reviewed public EOS documentation does not provide a native EOSPRINT CSV header specification for importing a build matrix, rotations, build vectors, process parameters, or job creation. The CSV is therefore a staging manifest. The native EOSPRINT job must be created or exported through the installed EOSPRINT or approved CAD/CAM workflow.

## Required review outputs

Each specialist should update the review packet with:

- reviewer identity and date;
- field-level dispositions;
- source references or calculations;
- machine-specific observations;
- disagreements with the other specialist;
- missing inputs;
- one recommended next action; and
- a final `PASS`, `FAIL`, or `OPEN` disposition.

SIGMA will reconcile the written reviews and preserve unresolved disagreement. Checkpoint A remains `PENDING / NOT PASSED` until its separate requirements are met.

## Source documents

- `axi-150001-eos-m290-build-matrix-orientations.csv`
- `axi-150001-eos-m290-eosprint-schema-mapping-20261211.md`
- `axi-150001-eos-m290-eosprint-manual-entry-procedure-20261211.md`
- `axi-150001-eos-m290-specialist-review-packet-template-20261211.md`
