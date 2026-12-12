# Order #150001 — lattice candidate parameterization worksheet

**Worksheet ID:** `AXI-150001-LATTICE-CANDIDATE-PARAM-20261211`
**Version:** `0.2`
**Revision date:** 2026-12-12
**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Parent specification:** `AXI-150001-LATTICE-DEFINITION-SPEC v0.1`
**Supersedes for review:** v0.1 only; v0.1 remains preserved unchanged
**Status:** `CONTROLLED_REVISION_FOR_SPECIALIST_REVIEW`
**Geometry generation:** not performed
**EOSPRINT:** deferred
**Fabrication:** not authorized

## 1. Purpose and evidence boundary

This controlled revision adds explicit provisional planning limits and support-screen rules to the candidate parameterization so Dr. Kael Struthers and Dr. Forge Tanaka can review a more complete definition. It does not select a final topology, establish a qualified gyroid or TPMS, produce geometry, establish manufacturability, prove strength, or authorize FEA, EOSPRINT, fabrication, machine operation, or external release.

All values marked `PROVISIONAL` are planning inputs or solver seeds. They are not measured as-built values, machine capability limits, qualification criteria, or production acceptance limits. The exact graph, Boolean-union implementation, material, machine, process window, and inspection method remain subject to specialist review.

## 2. Common study contract

| Field | Controlled revision value | Status |
|---|---|---|
| Baseline | `AXI-150001-NEW-DESIGN-001` | Bound |
| Revision | `INTAKE-0.2` | Bound |
| Unit system | millimetres | Proposed |
| Evaluation envelope | 20 mm × 20 mm × 20 mm | Provisional planning assumption |
| Cell count | 5 × 5 × 5 | Derived from 4 mm period; provisional |
| Cell period `a` | 4.000 mm | Provisional planning assumption |
| Density targets | RD-L 20%, RD-M 35%, RD-H 50% | Provisional design targets |
| Density definition | `V_solid_design / V_reference` | Proposed contract |
| Reference volume | Clipped 20 mm cube, excluding external loading tabs | Requires review |
| Boundary rule | Periodic cells clipped at specimen envelope; no undocumented caps | Requires review |
| Interface region | External loading/interface treatment not yet defined | OPEN |
| Specimen dimensions | Planning envelope only; not a test-standard specimen | OPEN |
| Orientation O-1 | `R_y(0°)`; `b=(0,0,1)` in specimen frame | Planning input |
| Orientation O-2 | `R_y(+45°)` right-hand about specimen Y; `b=(0.7071,0,0.7071)` | Planning input |
| Machine transform | Not defined because EOSPRINT is deferred | OPEN |
| Load direction | Not defined by a fixture or standard | OPEN |

## 3. Candidate A — strut-based octet-truss network

Candidate A retains the proposed periodic octet-truss graph, circular swept struts, Boolean union, periodic edge trimming, and boundary clipping described in v0.1. The label is a candidate topology, not a qualification or performance claim.

### 3.1 Controlled provisional minimum-feature limits

These are machine-independent planning screens for the current `a=4.000 mm` candidate:

| Feature | Provisional value | Review rule |
|---|---:|---|
| Minimum local solid diameter after union/tessellation `d_local,min` | **0.60 mm** | Below this is `FAIL` for the planning screen unless an owner-approved revision changes the rule. |
| Minimum nominal circular-strut diameter | **0.60 mm** | Implies `r >= 0.30 mm` for the seed section. |
| Minimum node-neck diameter | **0.75 mm** | Below this is `OPEN/FAIL` pending a documented capability basis. |
| Minimum blend/transition radius | **0.30 mm** | Must remain measurable after union and tessellation. |
| Minimum connected powder/access passage | **1.00 mm** | Must connect an enclosed volume to an accessible exterior. |
| Minimum support-removal access gap | **1.50 mm** | Applies where a tool or inspection access path is required. |
| Mesh/tessellation tolerance | **0.01 mm planning value** | Must be no more than `d_local,min/20`; volume convergence remains required. |
| Target generated feature margin | **0.70 mm** | Planning target, providing 0.10 mm above the 0.60 mm floor. |

A generated condition must record minimum local diameter, nominal diameter, node-neck diameter, transition radius, connected passage, support-removal access, connectivity, self-intersection result, density result, and geometry/input hashes. A centerline estimate is not an accepted minimum-feature measurement.

### 3.2 Controlled provisional radius seeds

The following are solver starting values, not density-achieving results:

| Density level | Nominal target | `r_seed` | Nominal diameter `2r_seed` | Status |
|---|---:|---:|---:|---|
| RD-L | 20% | **0.30 mm** | **0.60 mm** | Lower-bound seed; node-neck and post-union margin must be checked. |
| RD-M | 35% | **0.35 mm** | **0.70 mm** | Provisional calibration seed. |
| RD-H | 50% | **0.42 mm** | **0.84 mm** | Provisional calibration seed; inspect passage closure and mass concentration. |

Use the same reviewed graph, period, boundary rule, node rule, Boolean union, and volume engine for all levels:

```text
r_RD = solve_r(V_solid_design(r) / V_reference - rho_target = 0)
```

The accepted calibration record must report `r_solution`, calculated design density, signed/absolute error, minimum features, connectivity, convergence, iteration count, and hashes. The radius seeds must not be represented as achieved relative densities.

### 3.3 Proposed computational density tolerance

For the calibration pass only, propose an absolute **±1 percentage-point** numerical tolerance around each design target:

- RD-L: 19–21%;
- RD-M: 34–36%;
- RD-H: 49–51%.

This is not an as-built measurement acceptance limit. Measured density must remain a separate record with method, uncertainty, specimen identity, and raw-data hash.

## 4. Controlled provisional support-screen rules

These rules are machine-independent screens while EOSPRINT is deferred. They do not replace machine-specific support review.

### 4.1 Down-facing angle

For local surface tangent angle `theta_down` measured from the build-plate plane:

- `<45°`: support or geometry redesign required;
- `45°` to `<55°`: OPEN specialist review band;
- `>=55°`: may be screened as support-free planning geometry only, subject to span, clearance, curvature, and machine review.

For curved struts, evaluate the worst local surface orientation over the down-facing arc, not the centerline angle alone.

### 4.2 Unsupported span

- Maximum unsupported projected span for this planning screen: **1.00 mm**.
- Any unsupported span above 1.00 mm is `FAIL` for the screen unless a machine/material capability record supports it.
- A span result does not override the `<45°` support trigger.

### 4.3 Recoater and plate clearance

Until the machine frame and recoater are defined:

- use **1.00 mm provisional geometric clearance** from the lowest reviewed feature to the assumed recoater sweep plane;
- record clearance from the actual O-1/O-2 placement;
- mark the result `UNVERIFIED` until machine transform, recoater geometry, and build-plate datum exist;
- do not transmit geometry or create a machine job from this worksheet.

### 4.4 Support placement and removal

- Support contacts must not reduce a required powder/access passage below **1.00 mm**.
- Maintain **1.50 mm** tool-access clearance where removal is expected.
- Do not place support contacts across designated load-transfer nodes or measurement datums without a recorded review disposition.
- Record support type, contact location/count, removal direction, and residual-support inspection method.
- If support removal cannot be shown without damaging a node, strut, datum, or passage, mark the condition `OPEN`.

### 4.5 Powder-access screen

For each enclosed or semi-enclosed volume:

- identify a connected path to the exterior;
- screen for a minimum passage of **1.00 mm**;
- record path direction under O-1 and O-2;
- mark pockets, dead ends, or passages below 1.00 mm `OPEN/FAIL`;
- do not infer powder evacuation from the existence of a nominal opening alone.

## 5. Required specialist review

### Dr. Kael Struthers — Lattice Engineering

Review whether the candidate definition is complete enough for a later bounded offline generation/calibration pass. Return `PASS`, `FAIL`, or `OPEN` for the planning definition and address:

- graph, node, edge, boundary, and Boolean-union completeness;
- suitability of the three radius seeds;
- minimum local diameter and node-neck rules;
- whether the proposed density-calibration tolerance is computationally coherent;
- connectivity, self-intersection, boundary, passage, and orientation-screen requirements;
- any conflict between target density and feature floors.

No geometry generation is included in this review.

### Dr. Forge Tanaka — Additive Manufacturing

Review the machine-independent support screen and identify the process/material assumptions required before a machine-specific review. Return `PASS`, `FAIL`, or `OPEN` for:

- minimum-feature values as planning screens;
- down-facing angle bands and unsupported-span limit;
- recoater/plate clearance rule;
- support placement and removal access;
- powder-access screen;
- required material, machine, thermal, and process fields.

No EOSPRINT job, machine operation, fabrication, or process qualification is included.

## 6. Evidence and gate status

This revision is an internal planning document. It does not convert the original worksheet into qualification evidence.

- Definition completeness: **OPEN**
- Density mapping: **OPEN** pending exact reviewed geometry and solver output
- Orientation/load traceability: **OPEN** pending machine-frame transform and load relationship
- Analysis readiness: **OPEN**
- EOSPRINT: **DEFERRED**
- Geometry: **NOT GENERATED**
- FEA: **NOT RUN**
- Fabrication: **NOT AUTHORIZED**
- Physical validation: **NONE**
- Manufacturing qualification: **NOT ESTABLISHED**
- Release: **BLOCKED**

The next permitted step after this specialist review is a separately authorized bounded offline geometry/calibration pass. No performance, qualification, safety, patent, commercial, or production claim may be derived from this revision alone.
