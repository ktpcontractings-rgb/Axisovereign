# EOSPRINT manual parameter-entry procedure

**Target workflow:** EOSPRINT 2 with an EOS M 290

**Source mapping:** `axi-150001-eos-m290-eosprint-schema-mapping-20261211.md`

**Staging manifest:** `axi-150001-eos-m290-build-matrix-orientations.csv`

**Status:** Draft operator procedure; review and job preparation only

**Build authorization:** Not granted by this document

## Purpose

This procedure explains how an operator would manually transfer one approved matrix row into EOSPRINT after the design baseline, geometry artifact, machine identity, material set, and process parameters have been separately approved.

The procedure does not create geometry, select missing engineering values, generate a production build file, send a job to an EOS machine, or authorize fabrication. EOSPRINT menu names and available controls may vary by installed version and license. Use the equivalent control in the installed release and record the exact version.

## Inputs required before starting

Do not begin manual entry until the preparation record contains all required values.

| Input | Required record |
|---|---|
| Matrix row | One `condition_id`, such as `RD-M/O-1` |
| Baseline | Baseline ID, revision, and owner disposition |
| Geometry | Authorized new-design artifact, file name, byte count, and SHA-256 |
| EOSPRINT | Installed version and license identity |
| EOSYSTEM | Connected or target EOSYSTEM version, if applicable |
| Machine | EOS M 290 machine or machine-connection identity |
| Material | Approved Ti-6Al-4V material-set name and version |
| Process parameters | Layer thickness, exposure strategy, laser power, scan speed, hatch, contours, upskin/downskin, and other required values with source and reviewer |
| Support plan | Approved support strategy, parameters, access assumptions, and reviewer |
| Orientation | `O-1` or `O-2` definition and transform record |
| Reviewers | Named technical and Quality/Metrology reviewers |
| Disposition | Permission to prepare a reviewable job, distinct from permission to build |

If any input is missing, stop and record the field as `OPEN`. Do not use an EOSPRINT default as a substitute for an approved value.

## Orientation definitions for this draft

The staging manifest uses a right-handed specimen frame. The build vector points from the build plate into the growing part and is expressed in specimen coordinates.

| Orientation | Rotation | Build vector in specimen frame | Use |
|---|---:|---|---|
| `O-1` | `0°` about specimen `Y` | `(0, 0, 1)` | Identity-orientation baseline |
| `O-2` | `+45°` about specimen `Y` | `(0.7071, 0, 0.7071)` | Tilted comparison orientation |

These are proposed planning inputs. Confirm the sign convention, machine axes, specimen axes, and resulting platform transform in the installed EOSPRINT or approved CAD/CAM workflow before accepting the placement.

## Procedure

### 1. Create the preparation record

1. Copy the selected row from the staging CSV into the preparation record.
2. Record the operator, date, EOSPRINT version, EOSYSTEM version, and target EOS M 290 identity.
3. Record the baseline ID and revision exactly as supplied.
4. Record the source artifact digest and geometry artifact digest separately.
5. Set the preparation state to `REVIEW_ONLY`.
6. Confirm that the state is not `BUILD_AUTHORIZED`.

The preparation record must retain the original CSV row. Do not overwrite the staging file with EOSPRINT values.

### 2. Open the approved geometry

1. Launch EOSPRINT or the approved CAD/CAM integration.
2. Create a new job or equivalent review workspace.
3. Import the authorized new-design geometry using the supported geometry workflow.
4. Confirm the imported file name and geometry revision.
5. Record the geometry import result and any repair, healing, or mesh-warning message.
6. Stop if EOSPRINT modifies, repairs, closes, or otherwise changes the geometry without a separately reviewed instruction.
7. Confirm that the geometry is not the historical STL and is not being presented as a recovered historical artifact.

### 3. Select the target machine

1. Select the EOS M 290 target in the machine or system selector.
2. Confirm the connected or target EOSYSTEM compatibility.
3. Record the machine identity and software version.
4. Confirm the available build envelope and platform reference.
5. Record any machine, license, or material-set warning.
6. Stop if the selected machine, EOSYSTEM, or license does not match the approved preparation record.

The machine selection must be made inside the native EOSPRINT workflow. The `machine_target` CSV field is a planning reference, not a native import token.

### 4. Select the material set

1. Open the material or process selection control.
2. Select the approved Ti-6Al-4V material set by its exact EOS name and version.
3. Confirm the material-set compatibility with the selected EOS M 290.
4. Record the material-set identity, version, layer-thickness options, and any restrictions shown by EOSPRINT.
5. Do not create or edit a material set unless a separate process-development authorization covers that action.
6. Stop if the approved material-set identity is unavailable or ambiguous.

The CSV does not supply a material set. It only records the matrix condition and target machine.

### 5. Enter or select process parameters

1. Open the EOSPRINT parameter or process editor.
2. Select the reviewed parameter-set identity supplied by the process owner.
3. Confirm layer thickness.
4. Confirm laser power, scan speed, hatch spacing, exposure strategy, contour settings, upskin settings, and downskin settings.
5. Confirm stripe, chess, flow-optimized, or other exposure pattern only when the approved parameter set names it.
6. Confirm scan rotation or direction settings when they are part of the approved process record.
7. Record every entered value with its unit, source, parameter-set revision, and reviewer.
8. Do not infer a process window from relative density, orientation, or the historical 15,000-PSI target.
9. Do not accept an unreviewed EOSPRINT default as an engineering selection.

EOSPRINT provides an open parameter-editing workflow, but openness does not replace process qualification. The process record remains separate from the experiment-cell identity.

### 6. Apply the orientation transform

1. Open the part placement or orientation control.
2. Confirm the specimen coordinate convention used by the geometry artifact.
3. For `O-1`, apply the identity transform: `Rᵧ(0°)`.
4. For `O-2`, apply a right-hand `+45°` rotation about specimen `Y`: `Rᵧ(+45°)`.
5. Confirm that the resulting build vector in specimen coordinates is `(0, 0, 1)` for `O-1` or `(0.7071, 0, 0.7071)` for `O-2`.
6. Confirm that the machine-view placement agrees with the intended direction from the build plate into the growing part.
7. Record the displayed Euler angles or equivalent transform produced by EOSPRINT.
8. Record any machine-frame transform, axis permutation, or sign change.
9. Stop if the displayed transform cannot be reconciled to the specimen-frame definition.

The vector in the staging CSV is a verification value. It is not a claim that EOSPRINT accepts vector components as direct input.

### 7. Check the build envelope and placement

1. Confirm that the oriented part fits within the EOS M 290 build envelope.
2. Confirm platform clearance and recoater clearance.
3. Record the part origin, platform coordinates, and any placement offsets.
4. Confirm that the placement does not alter the intended matrix factor.
5. Record whether the part is duplicated, mirrored, scaled, or otherwise transformed.
6. Stop if scaling, mirroring, or automatic repair changes the baseline definition.

### 8. Enter or review supports

1. Open the support-generation or support-editing control.
2. Load the approved support strategy for the selected condition.
3. Review down-facing surfaces, support contact regions, thermal paths, recoater exposure, and removal access.
4. Confirm that internal lattice supports are not trapped or inaccessible.
5. Confirm powder evacuation and inspection access.
6. Record support volumes, contact areas, support parameters, and any manually edited regions.
7. Record all unsupported or marginal surfaces as review items.
8. Do not remove supports from the plan merely to reduce material or build time.
9. Stop if the support plan differs from the approved matrix condition without a recorded technical disposition.

### 9. Run non-executing preparation checks

Use only review and preparation checks that do not send data to the machine.

Record the result for:

- geometry validity;
- build-envelope clearance;
- minimum feature and wall or strut checks;
- down-facing and support checks;
- recoater-clearance checks;
- powder-evacuation checks;
- orientation and transform verification;
- parameter-set completeness; and
- warnings or unresolved conflicts.

Do not treat a green software check as proof of manufacturability, residual-stress control, mechanical performance, or qualification.

### 10. Save a reviewable native job

1. Save the EOSPRINT job in the native project or job format supported by the installed version.
2. Use a controlled name containing the condition ID, baseline revision, orientation ID, and job revision.
3. Do not use the name of the historical STL or historical G-code as the new job identity.
4. Record the native file type, file name, job identifier, software version, and save location.
5. Compute and record a SHA-256 digest when the native file is stable and available for hashing.
6. Bind the native job record to the external condition manifest.
7. Preserve the original staging CSV unchanged.

Suggested review-only name pattern:

```text
AXI-150001-NEW-DESIGN-001_INTAKE-0.1_RD-M_O-2_REVIEW_r01
```

### 11. Perform independent review

The technical reviewer should compare the native job view against the staging record and verify:

- condition ID;
- baseline and revision;
- geometry identity and digest;
- machine and EOSYSTEM identity;
- material-set identity;
- process-set identity;
- rotation and build vector;
- support and removal plan;
- build-envelope clearance;
- unresolved warnings; and
- review-only status.

The reviewer must record `PASS`, `FAIL`, or `OPEN`. A `PASS` for job preparation does not authorize fabrication or establish qualification.

### 12. Close the review session without a build

1. Confirm that no job was transmitted to EOSYSTEM or the machine.
2. Confirm that no build was queued, started, or released.
3. Record the final review state.
4. Preserve screenshots or exported review evidence only if the evidence-custody procedure authorizes them.
5. Record failed checks and warnings without deletion.
6. Close the session and preserve the native job and external manifest together.

## Required preparation-record fields

The completed record should contain:

```text
condition_id
baseline_id
baseline_revision
orientation_id
rotation_axis
rotation_angle_deg
specimen_build_vector
machine_frame_transform
machine_identity
eosprint_version
eosystem_version
material_set_identity
material_set_version
process_set_identity
support_strategy_identity
geometry_file_name
geometry_sha256
native_job_file_name
native_job_file_type
native_job_sha256
operator
technical_reviewer
quality_reviewer
review_state
warnings
transmission_state
build_state
created_at
reviewed_at
```

## Stop conditions

Stop and preserve the record if:

- the geometry identity is unclear;
- the orientation transform cannot be reconciled;
- the EOS M 290 or EOSYSTEM identity is not confirmed;
- the material set or process set is missing;
- a default parameter would fill an open field;
- support removal cannot be inspected or performed without damaging the part;
- EOSPRINT repairs or changes the geometry unexpectedly;
- a warning changes the intended experiment condition;
- the native job cannot be bound to the external manifest; or
- the workflow requests transmission, build release, fabrication, or external action outside this procedure.

## Status limits

This procedure creates a reproducible manual-entry path for a later reviewable EOSPRINT job. It does not select the unresolved density values, qualify either orientation, validate EOS M 290 process parameters, demonstrate residual-stress control, prove manufacturability, or establish the 15,000-PSI target.
