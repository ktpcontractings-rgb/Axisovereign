# Order #150001 — EOS M290 specialist review packet

**Packet type:** Specialist review template

**Review scope:** Lattice Engineer and AM/Process Development specialist

**Baseline:** `AXI-150001-NEW-DESIGN-001`

**Baseline revision:** `INTAKE-0.1`

**Matrix file:** `axi-150001-eos-m290-build-matrix-orientations.csv`

**Manual-entry procedure:** `axi-150001-eos-m290-eosprint-manual-entry-procedure-20261211.md`

**Source artifact:** `8a74834f1aac11f1d254d542264794d5a46805b2ea315a9128a7d0e2df71cf25`

**Review status:** `OPEN`

**Checkpoint A:** `PENDING / NOT PASSED`

## Review boundary

This packet reviews the proposed matrix, orientation definitions, field mapping, and manual EOSPRINT preparation procedure. It does not approve geometry generation, FEA, fabrication, physical testing, production release, external disclosure, or patent filing.

The reviewers must classify every conclusion as one of the following:

- `SUPPORTED BY PROVIDED RECORD`
- `PROPOSED ENGINEERING INPUT`
- `OPEN`
- `CONTRADICTED`
- `NOT REVIEWED`

A reviewer must not fill a missing field with an assumed EOS M 290 default. A disagreement must remain visible until resolved by a named reviewer with a source, calculation, or controlled decision.

## Packet control record

| Field | Entry |
|---|---|
| Packet ID | `OPEN` |
| Review revision | `OPEN` |
| Prepared by | `OPEN` |
| Prepared date | `OPEN` |
| Lattice Engineer | `OPEN` |
| AM/Process Development specialist | `OPEN` |
| Quality/Metrology reviewer, if assigned | `OPEN` |
| Evidence custodian | `OPEN` |
| SIGMA reconciliation date | `OPEN` |
| Final packet disposition | `OPEN` |

## Materials supplied to reviewers

| Item | Path or identifier | Reviewed? | Reviewer notes |
|---|---|---|---|
| Build matrix CSV | `docs/axi-150001-eos-m290-build-matrix-orientations.csv` | `OPEN` | `OPEN` |
| EOSPRINT schema mapping | `docs/axi-150001-eos-m290-eosprint-schema-mapping-20261211.md` | `OPEN` | `OPEN` |
| Manual-entry procedure | `docs/axi-150001-eos-m290-eosprint-manual-entry-procedure-20261211.md` | `OPEN` | `OPEN` |
| SIGMA artifact | `8a74834f…` | `OPEN` | `OPEN` |
| Checkpoint A work packet | `docs/axi-150001-checkpoint-a-closure-work-packet-20261210.md` | `OPEN` | `OPEN` |
| Hive action order | `docs/axi-150001-hive-continuation-action-order-20261210.md` | `OPEN` | `OPEN` |
| Other source | `OPEN` | `OPEN` | `OPEN` |

# Part A — Lattice Engineer review

**Reviewer:** `OPEN`

**Specialty or qualification record:** `OPEN`

**Review date:** `OPEN`

## A1. Coordinate and orientation definition

| Review field | Proposed record | Reviewer disposition | Source or reasoning |
|---|---|---|---|
| Specimen frame is right-handed | `X` longitudinal, `Y` rotation axis, `Z` reference normal | `OPEN` | `OPEN` |
| Build vector convention | From build plate into growing part | `OPEN` | `OPEN` |
| `O-1` rotation | `Rᵧ(0°)` | `OPEN` | `OPEN` |
| `O-1` build vector | `(0, 0, 1)` | `OPEN` | `OPEN` |
| `O-2` rotation | `Rᵧ(+45°)` right-hand rule | `OPEN` | `OPEN` |
| `O-2` build vector | `(0.7071, 0, 0.7071)` | `OPEN` | `OPEN` |
| Machine-frame transform | `OPEN` | `OPEN` | `OPEN` |
| Sign convention verified | `OPEN` | `OPEN` | `OPEN` |
| Load direction relative to specimen frame | `OPEN` | `OPEN` | `OPEN` |

### Required Lattice Engineer response

1. Confirm whether the specimen frame is defined without ambiguity.
2. Confirm whether the rotation matrix and vector calculation are internally consistent.
3. State whether the proposed `+45°` rotation is a meaningful comparison for the intended design question.
4. Identify any geometry-dependent reason that makes `O-1` or `O-2` unsuitable.
5. Identify whether the proposed orientations change the load path or merely the build direction.
6. State the additional geometry information required before orientation acceptance.

**Response:**

```text
OPEN

Classification of each conclusion:

Reasoning:

Required geometry or source input:

Reviewer disposition: OPEN / PASS / FAIL
```

## A2. Support and overhang review

| Question | `O-1` finding | `O-2` finding | Evidence or calculation |
|---|---|---|---|
| Large down-facing surfaces identified? | `OPEN` | `OPEN` | `OPEN` |
| Down-facing angle distribution available? | `OPEN` | `OPEN` | `OPEN` |
| Support access for external surfaces? | `OPEN` | `OPEN` | `OPEN` |
| Support access for internal lattice regions? | `OPEN` | `OPEN` | `OPEN` |
| Powder evacuation paths available? | `OPEN` | `OPEN` | `OPEN` |
| Support removal can avoid lattice damage? | `OPEN` | `OPEN` | `OPEN` |
| Recoater-clearance risk reviewed? | `OPEN` | `OPEN` | `OPEN` |
| Inspection access preserved? | `OPEN` | `OPEN` | `OPEN` |
| Orientation-specific support edits required? | `OPEN` | `OPEN` | `OPEN` |

**Lattice Engineer conclusion:**

```text
Preferred orientation, if any:

Basis:

Unresolved risks:

Required follow-up:

Disposition: OPEN / PASS / FAIL
```

## A3. Design-definition consistency

| Field | Status | Finding |
|---|---|---|
| Mathematical topology | `OPEN` | `OPEN` |
| Feature convention | `OPEN` | `OPEN` |
| Cell period | `OPEN` | `OPEN` |
| Envelope | `OPEN` | `OPEN` |
| Relative-density definition | `OPEN` | `OPEN` |
| Feature-size definition | `OPEN` | `OPEN` |
| Boundary and clipping rules | `OPEN` | `OPEN` |
| Historical 0.25 mm wall and 0.5 mm strut records kept separate | `OPEN` | `OPEN` |
| New-design baseline kept separate from historical STL | `OPEN` | `OPEN` |

**Lattice Engineer open decisions:**

- `OPEN`
- `OPEN`
- `OPEN`

## A4. Lattice Engineer evidence request

List the exact files, measurements, equations, or reviewer decisions required to close the open fields.

| Request ID | Required item | Why it is needed | Owner | Status |
|---|---|---|---|---|
| `LE-001` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |
| `LE-002` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |
| `LE-003` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |

# Part B — AM / Process Development specialist review

**Reviewer:** `OPEN`

**Specialty or qualification record:** `OPEN`

**Review date:** `OPEN`

## B1. EOSPRINT and EOS M 290 workflow review

| Review field | Required record | Reviewer disposition | Source or reasoning |
|---|---|---|---|
| EOSPRINT version | `OPEN` | `OPEN` | `OPEN` |
| EOSYSTEM version | `OPEN` | `OPEN` | `OPEN` |
| EOS M 290 machine identity | `OPEN` | `OPEN` | `OPEN` |
| Machine build envelope | `OPEN` | `OPEN` | `OPEN` |
| Material-set identity | `OPEN` | `OPEN` | `OPEN` |
| Material-set version | `OPEN` | `OPEN` | `OPEN` |
| Layer thickness | `OPEN` | `OPEN` | `OPEN` |
| Exposure strategy | `OPEN` | `OPEN` | `OPEN` |
| Support-generation workflow | `OPEN` | `OPEN` | `OPEN` |
| Native job format | `OPEN` | `OPEN` | `OPEN` |
| Native job naming or identity | `OPEN` | `OPEN` | `OPEN` |
| Machine-frame transform record | `OPEN` | `OPEN` | `OPEN` |

### Required AM specialist response

1. Confirm which fields can be entered or selected inside the installed EOSPRINT version.
2. Identify which fields belong in the approved material or process set rather than manual job entry.
3. Identify any fields that the CSV cannot represent.
4. Identify the exact native job or build artifact produced by the approved workflow.
5. Confirm whether the procedure can be performed without sending a job to EOSYSTEM or the machine.
6. Identify any EOSPRINT defaults that must be disabled or explicitly recorded.

**Response:**

```text
EOSPRINT version reviewed:
EOSYSTEM version reviewed:
Machine identity reviewed:
Material-set identity reviewed:
Process-set identity reviewed:
Native job or build artifact reviewed:
Fields missing from the staging CSV:
Fields that must be entered manually:
Fields that must come from a validated material/process set:
Warnings or version conflicts:
Reviewer disposition: OPEN / PASS / FAIL
```

## B2. Process and thermal-risk review

| Question | `O-1` finding | `O-2` finding | Evidence or calculation |
|---|---|---|---|
| Heat path to build plate adequate? | `OPEN` | `OPEN` | `OPEN` |
| Layer-area changes acceptable for review? | `OPEN` | `OPEN` | `OPEN` |
| Large downskin or overhang exposure? | `OPEN` | `OPEN` | `OPEN` |
| Recoater-force risk reviewed? | `OPEN` | `OPEN` | `OPEN` |
| Support stiffness sufficient for planning? | `OPEN` | `OPEN` | `OPEN` |
| Support-removal access preserved? | `OPEN` | `OPEN` | `OPEN` |
| Powder evacuation reviewed? | `OPEN` | `OPEN` | `OPEN` |
| Preheating or stress-relief requirement defined? | `OPEN` | `OPEN` | `OPEN` |
| Post-processing condition defined? | `OPEN` | `OPEN` | `OPEN` |
| Machine-specific validation required? | `OPEN` | `OPEN` | `OPEN` |

**AM specialist conclusion:**

```text
Preferred orientation, if any:

Basis:

Unresolved thermal or process risks:

Required process source:

Disposition: OPEN / PASS / FAIL
```

## B3. Manual-entry procedure audit

| Procedure section | Correct as written? | Required change | Reviewer disposition |
|---|---|---|---|
| Preparation record | `OPEN` | `OPEN` | `OPEN` |
| Geometry import | `OPEN` | `OPEN` | `OPEN` |
| Machine selection | `OPEN` | `OPEN` | `OPEN` |
| Material-set selection | `OPEN` | `OPEN` | `OPEN` |
| Process-parameter entry | `OPEN` | `OPEN` | `OPEN` |
| Orientation transform | `OPEN` | `OPEN` | `OPEN` |
| Build-envelope review | `OPEN` | `OPEN` | `OPEN` |
| Support review | `OPEN` | `OPEN` | `OPEN` |
| Non-executing checks | `OPEN` | `OPEN` | `OPEN` |
| Native-job save | `OPEN` | `OPEN` | `OPEN` |
| Independent review | `OPEN` | `OPEN` | `OPEN` |
| No-build closeout | `OPEN` | `OPEN` | `OPEN` |

## B4. AM specialist evidence request

| Request ID | Required item | Why it is needed | Owner | Status |
|---|---|---|---|---|
| `AM-001` | Installed EOSPRINT/EOSYSTEM version record | Confirm workflow and compatibility | `OPEN` | `OPEN` |
| `AM-002` | EOS M 290 machine identity | Bind review to actual machine | `OPEN` | `OPEN` |
| `AM-003` | Ti-6Al-4V material-set identity and version | Identify the approved process family | `OPEN` | `OPEN` |
| `AM-004` | Process parameter-set manifest | Prevent unrecorded defaults | `OPEN` | `OPEN` |
| `AM-005` | Support strategy and removal record | Review thermal and access risks | `OPEN` | `OPEN` |

# Part C — Cross-specialist disagreement register

| Issue ID | Topic | Lattice Engineer position | AM specialist position | Conflict | Resolution owner | Status |
|---|---|---|---|---|---|---|
| `D-001` | O-1 versus O-2 preference | `OPEN` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |
| `D-002` | Machine-frame transform | `OPEN` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |
| `D-003` | Support-removal access | `OPEN` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |
| `D-004` | Process parameter completeness | `OPEN` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |
| `D-005` | Post-processing scope | `OPEN` | `OPEN` | `OPEN` | `OPEN` | `OPEN` |

A disagreement must not be removed by averaging, silent editing, or assigning a preferred orientation without a named resolution owner.

# Part D — Shared gate review

## D1. Required conditions before controlled EOSPRINT job preparation

| Gate | Requirement | Status | Evidence reference |
|---|---|---|---|
| `G-01` | Baseline identity and revision fixed for review | `OPEN` | `OPEN` |
| `G-02` | Geometry artifact is authorized and separately hashed | `OPEN` | `OPEN` |
| `G-03` | Topology and feature convention are defined | `OPEN` | `OPEN` |
| `G-04` | Density values are selected or controlled as reviewed ranges | `OPEN` | `OPEN` |
| `G-05` | O-1 and O-2 machine transforms are verified | `OPEN` | `OPEN` |
| `G-06` | Machine and EOSYSTEM identity are recorded | `OPEN` | `OPEN` |
| `G-07` | Material and process-set identities are recorded | `OPEN` | `OPEN` |
| `G-08` | Support and removal plan is reviewed | `OPEN` | `OPEN` |
| `G-09` | Review-only status is preserved | `OPEN` | `OPEN` |
| `G-10` | Named technical reviewer records a disposition | `OPEN` | `OPEN` |

## D2. Explicitly excluded actions

The reviewers must confirm that this packet does not authorize:

- geometry generation or repair;
- FEA execution;
- physical fabrication;
- physical testing;
- production release;
- job transmission to EOSYSTEM;
- machine start;
- external disclosure;
- patent filing; or
- a performance claim.

**Confirmation:** `OPEN`

# Part E — SIGMA reconciliation

**SIGMA reviewer:** `OPEN`

**Reconciliation date:** `OPEN`

## E1. Result by specialist

| Specialist | Disposition | Main supported point | Main open point |
|---|---|---|---|
| Lattice Engineer | `OPEN` | `OPEN` | `OPEN` |
| AM/Process Development | `OPEN` | `OPEN` | `OPEN` |

## E2. Reconciled decision

Select one:

- `OPEN — revise fields or obtain evidence`
- `PASS — ready for separately authorized review-only EOSPRINT job preparation`
- `FAIL — matrix or procedure is internally inconsistent`

**Selected disposition:** `OPEN`

**Reason:**

```text
OPEN
```

**Required next action:**

```text
OPEN
```

**Owner:** `OPEN`

**Due or review trigger:** `OPEN`

## Final boundary statement

This packet records specialist review positions and unresolved issues. It does not qualify the lattice, qualify EOS M 290 processing, demonstrate residual-stress control, prove manufacturability, establish physical performance, or authorize fabrication.
