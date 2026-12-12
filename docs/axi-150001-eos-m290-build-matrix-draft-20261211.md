# Order #150001 — EOS M290 build-matrix draft

**Status:** Proposed planning document; exploration only

**Baseline:** `AXI-150001-NEW-DESIGN-001`

**Current revision:** `INTAKE-0.1`

**Related sprint:** `1710001`

**Source recommendation:** SIGMA internal reconciliation packet, artifact `8a74834f…`

**Gate status:** Checkpoint A remains `PENDING / NOT PASSED`

## Purpose

This document defines the structure of a later EOS M290 build matrix for three relative-density conditions and two build orientations. It is an experimental-design draft for review. It does not select final geometry, authorize geometry generation, set machine parameters, authorize FEA, authorize fabrication, or establish a 15,000-PSI result.

The matrix is designed to compare relative-density and orientation effects under controlled material, geometry, process, post-processing, measurement, and analysis conditions. The selected design revision, process window, specimen count, and acceptance criteria must be fixed in a separately authorized work order.

## Evidence and authorization boundary

All rows in this document are planning conditions. They are not completed builds or test results.

The following statements remain in force:

- The 15,000-PSI value is a historical development target only.
- The historical STL and historical G-code references remain separate from the new-design baseline.
- The proposed lattice is not a qualified gyroid or qualified TPMS design.
- No FEA, fabrication, physical testing, CT, DIC, fatigue testing, or residual-stress measurement is claimed here.
- EOS M290 parameters are not supplied by this document. Machine, powder, scan, layer, support, and post-processing parameters require source-backed selection and technical review.
- The matrix must not be used to generate production files until Checkpoint A passes and a separate Checkpoint B work order authorizes controlled artifact generation.

## Experimental factors

### Relative density

Use three controlled relative-density levels:

| Factor level | Identifier | Planned value | Status | Required record before selection |
|---|---|---:|---|---|
| Low | `RD-L` | `OPEN` | Unselected | Definition of density, calculation method, tolerance, and design rationale |
| Mid | `RD-M` | `OPEN` | Unselected | Same as `RD-L`; the historical approximately 35% value may be evaluated as context only |
| High | `RD-H` | `OPEN` | Unselected | Definition of density, calculation method, tolerance, and design rationale |

The three levels should span a meaningful design range without changing the topology representation, cell-period definition, material condition, or measurement method. The numerical values must be selected in the new-design revision and reviewed by the lattice and analysis owners.

Relative density must be reported in two forms:

1. **Design relative density:** the value calculated from the mathematical or CAD definition before manufacturing.
2. **Measured relative density:** the value calculated from the manufactured specimen using a recorded mass, volume, density assumption, and measurement method.

The design-to-measured difference must be retained for every specimen. A measured value must not replace the design value in the baseline manifest.

### Build orientation

Use two controlled build-orientation levels. The definitions below are proposed planning inputs for the new-design comparison. They are not qualified EOS M 290 settings and do not authorize fabrication.

| Factor level | Identifier | Planned definition | Status | Required record before selection |
|---|---|---|---|---|
| Orientation 1 | `O-1` | `0°` rotation about specimen `Y`; build vector `b₁ = (0, 0, 1)` | Proposed planning input | EOS M 290 coordinate confirmation, support review, and technical reviewer disposition |
| Orientation 2 | `O-2` | `+45°` right-hand rotation about specimen `Y`; build vector `b₂ = (0.7071, 0, 0.7071)` | Proposed planning input | EOS M 290 coordinate confirmation, support review, and technical reviewer disposition |

The vector convention is explicit. The specimen frame is right-handed, with `X` as the reference longitudinal axis, `Y` as the transverse rotation axis, and `Z` as the reference normal axis. The build vector points from the build plate into the growing part and is expressed in specimen coordinates. The vectors are unit vectors to four decimal places.

For `O-1`, the machine build direction is aligned with specimen `Z`.

For `O-2`, the specimen is tilted by `+45°` about specimen `Y` using the right-hand rule. Applying the rotation to the reference build direction produces:

```text
Rᵧ(+45°) · (0, 0, 1) = (sin 45°, 0, cos 45°)
                          = (0.7071, 0, 0.7071)
```

The corresponding angle between each build vector and specimen `Z` is `0°` for `O-1` and `45°` for `O-2`. The machine-frame transform, platform placement, and sign convention must be confirmed in the build-preparation software before either definition is accepted.

Each orientation record must identify:

- machine X, Y, and Z axes;
- specimen longitudinal, transverse, and normal axes;
- build-plate reference and specimen placement;
- inclination or rotation values with units;
- support and overhang assumptions;
- expected load direction relative to the build direction; and
- the reason the orientation comparison is relevant to the intended design question.

### Proposed orientation records

| Identifier | Rotation definition | Build vector in specimen frame | Intended comparison | Open review question |
|---|---|---|---|---|
| `O-1` | `Rᵧ(0°)` | `(0, 0, 1)` | Baseline alignment between specimen `Z` and machine build direction | Does the aligned orientation create unacceptable down-facing regions, support access problems, or large layer areas? |
| `O-2` | `Rᵧ(+45°)` | `(0.7071, 0, 0.7071)` | Tilted build direction with the same geometry and process family | Does the tilt improve down-facing geometry and support removal without increasing distortion, support load, or measurement ambiguity? |

The proposed comparison assumes that the specimen geometry, cell period, density definition, material condition, and nominal process window remain unchanged. If the `+45°` orientation causes support or envelope conflicts, the review must record the conflict rather than silently changing the angle.

## Core 3×2 matrix

The six primary conditions are:

| Condition ID | Relative density | Build orientation | Primary comparison |
|---|---|---|---|
| `RD-L/O-1` | `RD-L` | `O-1` | Low-density response under orientation 1 |
| `RD-L/O-2` | `RD-L` | `O-2` | Low-density response under orientation 2 |
| `RD-M/O-1` | `RD-M` | `O-1` | Mid-density response under orientation 1 |
| `RD-M/O-2` | `RD-M` | `O-2` | Mid-density response under orientation 2 |
| `RD-H/O-1` | `RD-H` | `O-1` | High-density response under orientation 1 |
| `RD-H/O-2` | `RD-H` | `O-2` | High-density response under orientation 2 |

The matrix is balanced at the factor level. It does not determine specimen count. The Quality/Metrology reviewer must set the number of independent specimens, repeat builds, witness coupons, and any randomization or blocking scheme before fabrication is authorized.

## Controlled condition set

The following fields must remain constant across the six primary conditions unless the work order explicitly identifies them as a factor:

| Control field | Required value or range | Required evidence |
|---|---|---|
| Baseline identity | New-design baseline ID and revision | Immutable manifest entry |
| Topology | One formally defined mathematical representation | Equation, domain, boundary, and closure rules |
| Feature convention | Wall-based, strut-based, or another defined convention | Measurement definition and reviewer |
| Cell period | Selected value or controlled range | Unit, source, rationale, and reviewer |
| Envelope | Selected specimen dimensions and boundary treatment | Coordinate definition and manifest |
| Material | Ti-6Al-4V candidate condition | Grade, powder/source record, lot, and condition |
| Machine | EOS M290 identity | Machine ID, software/firmware identity, and calibration status |
| Build plate | Defined plate and placement plan | Plate identity, location map, and orientation record |
| Powder | Defined powder source and reuse state | Lot, reuse count, handling, and acceptance record |
| Layer and scan settings | Selected values or controlled window | Parameter source, unit, revision, and reviewer |
| Support strategy | Defined or explicitly deferred | Support-generation identity and rationale |
| Atmosphere | Defined process controls | Gas identity, limits, and recorded monitoring |
| Post-processing | As-built and/or HIP condition defined before testing | Cycle identity, traceability, and reviewer |
| Measurement system | Selected CT, mass/volume, dimensional, and mechanical methods | Calibration and method records |

Any field that varies across the six conditions must be declared as an additional factor. It must not vary accidentally through build placement, operator choice, software defaults, or undocumented post-processing.

## Post-processing submatrix

SIGMA identified as-built and HIP conditions as important to comparability. If the owner separately authorizes this extension, each of the six primary conditions may be divided into two post-processing states:

| Subcondition | Post-processing state | Status |
|---|---|---|
| `AB` | As-built or otherwise explicitly defined baseline condition | Requires process and measurement definition |
| `HIP` | Controlled HIP condition | Requires cycle specification, equipment record, and review |

That extension produces twelve condition cells:

```text
3 relative-density levels × 2 orientations × 2 post-processing states = 12 condition cells
```

The post-processing extension remains a planning option. It is not implied by this document and must not be used to authorize fabrication.

## Specimen and build-plan record

Before any build work order is approved, the plan must record the following for each condition:

| Record | Required content |
|---|---|
| Condition manifest | Condition ID, density level, orientation, post-processing state, and revision |
| Geometry identity | New-design artifact ID and SHA-256 after authorized generation |
| Placement | Build-plate coordinates, rotation, support relation, and neighboring specimens |
| Process identity | Machine, parameter-set ID, software version, operator, and build date |
| Material identity | Powder lot, condition, reuse history, and material certificate reference |
| Environmental record | Atmosphere, preheat, monitoring, alarms, and deviations |
| Build result | Build status, interruptions, recoater events, alarms, and operator notes |
| Witness artifacts | Witness-coupon identity and relationship to the condition |
| Custody | Raw files, logs, images, and hashes retained under the evidence register |

A build interruption, parameter deviation, missing log, or failed witness coupon must be recorded as an outcome. It must not be silently excluded from the matrix.

## Measurement package

The later qualification-readiness plan should define measurements before fabrication. At minimum, the package should address:

- actual mass and measured external volume;
- measured relative density and uncertainty;
- dimensional fidelity against the controlled geometry;
- feature size under the selected wall or strut convention;
- surface condition and roughness method, if relevant;
- internal porosity and defect characterization;
- build-direction and orientation traceability;
- material condition and post-processing traceability;
- mechanical test method and load direction;
- failure mode and specimen disposition;
- repeatability across specimens and builds; and
- raw-data, image, scan, and derived-result retention.

The measurement package must identify calibration status, instrument identity, method revision, operator, timestamps, raw-file hashes, and reviewer disposition.

## Analysis questions

The matrix is intended to answer bounded comparative questions:

1. Does measured relative density track the three selected design levels?
2. Does build orientation change dimensional fidelity or defect distribution?
3. Does build orientation change the measured mechanical response under the same defined load direction?
4. Does post-processing change porosity, dimensional fidelity, or mechanical response when that extension is authorized?
5. Are the observed differences larger than the documented measurement uncertainty and build-to-build variation?
6. Which results are repeatable enough to justify a later qualification decision?

The analysis must preserve the actual geometry, material condition, process condition, specimen identity, and measurement method attached to each result. A result from this matrix cannot be attributed to the historical STL or to an unbound historical performance claim.

## Proposed readiness gates

Before any physical work:

- Checkpoint A has a `PASS` disposition for the selected new-design baseline.
- A separate work order identifies the selected density values and orientation definitions.
- A qualified technical reviewer is named.
- EOS M290 process parameters have source, units, revision, and reviewer.
- The specimen count and repeatability plan are approved by Quality/Metrology.
- The material and powder-lot plan is defined.
- The measurement and raw-data retention plan is defined.
- The acceptance criteria are written before results exist.
- The work order explicitly excludes external release, fabrication beyond its scope, patent filing, and unsupported performance claims.

After any authorized build and analysis:

- Every condition has a complete build and custody record.
- Failed, interrupted, and nonconforming results remain visible.
- Measured values are separated from targets and historical claims.
- Any FEA or physical result is tied to the exact design revision and specimen set.
- Independent technical review records `PASS`, `FAIL`, or `OPEN` for the defined question.
- No result is promoted to qualification or release without the separately applicable gate.

## Open decisions

The following items remain open for the new-design baseline:

- numerical values for `RD-L`, `RD-M`, and `RD-H`;
- formal topology and feature convention;
- cell period, envelope, and boundary treatment;
- numerical definitions of `O-1` and `O-2`;
- EOS M290 parameter set and machine identity;
- powder condition and reuse policy;
- specimen count and build blocking;
- as-built and HIP scope;
- measurement methods and calibration requirements;
- mechanical test method and load definition; and
- named technical and Quality/Metrology reviewers.

Until these fields are closed with provenance and review, the matrix remains `PROPOSED / NOT ACCEPTED`.

## Source boundary

This draft is based on SIGMA’s exploratory recommendation to compare three relative densities across two orientations and to consider as-built versus HIP conditions. The source artifact is `8a74834f1aac11f1d254d542264794d5a46805b2ea315a9128a7d0e2df71cf25`.

The source artifact was labeled exploratory, internal-only, unvalidated, not physical evidence, not professional approval, and not production-ready. Those labels apply to this draft.
