# Order #150001 — strut minimum-feature, radius-seed, and support-rule annex

**Annex ID:** `AXI-150001-STRUT-MIN-SUPPORT-ANNEX`
**Version:** `0.1`
**Date:** 2026-12-12
**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Parent specification:** `AXI-150001-LATTICE-DEFINITION-SPEC v0.1`
**Parent worksheet:** `AXI-150001-LATTICE-CANDIDATE-PARAM-20261211 v0.1`
**Prepared for:** Dr. Forge Tanaka, Additive Manufacturing; Dr. Kael Struthers, Lattice Engineering
**Status:** `PROVISIONAL_PLANNING_INPUT_FOR_SPECIALIST_REVIEW`

## 1. Boundary and disposition

This annex establishes bounded numerical starting values so the specialists can review and calibrate the strut-based candidate. It does **not** establish a qualified topology, a qualified gyroid or TPMS, a machine recipe, a printability result, a strength result, a 15,000 PSI result, FEA evidence, physical-test evidence, manufacturing qualification, or release authorization.

EOSPRINT remains deferred. Fabrication, machine transmission, FEA execution, and machine operation remain unauthorized. All values below are planning gates or solver seeds until the exact reviewed graph, Boolean-union implementation, material, machine, process window, and inspection method are supplied.

The values apply to the current planning cell period `a = 4.000 mm` and the current candidate octet-truss label. If `a`, topology, material, machine, or process changes, the values must be recalculated and re-reviewed.

## 2. Definitions and units

- All dimensions are in millimetres unless stated otherwise.
- `d_local` is the minimum local solid diameter after Boolean union, trimming, tessellation, and repair.
- `d_strut_nominal = 2r` for the circular swept-strut seed before local node effects.
- `d_node_neck` is the minimum solid neck dimension through a node/transition after union.
- `theta_down` is the local angle between a downward-facing surface tangent and the build-plate plane. It is evaluated over the actual curved surface, not inferred from the strut centerline.
- `g_clear` is the minimum clear passage or access gap measured on the generated solid, not on the untrimmed mathematical centerline.
- Design relative density remains `rho*_design = V_solid,design / V_reference`. A solver seed is not a density result.

## 3. Numerical minimum-feature limits

These are conservative, machine-independent planning gates for the current 4.0 mm-period candidate. They are not a substitute for a material/machine capability record.

| Feature | Provisional planning limit | Required disposition |
|---|---:|---|
| Minimum local strut diameter `d_local,min` | **0.60 mm** | Hard design-review floor for every condition; below this is `FAIL` pending owner-approved change. |
| Minimum nominal strut diameter `d_strut_nominal,min` | **0.60 mm** | Therefore `r >= 0.30 mm` for circular seed sections. |
| Minimum node-neck diameter `d_node_neck,min` | **0.75 mm** | Below this is `OPEN/FAIL`; node transition must be redesigned or justified with a machine/material-specific capability record. |
| Minimum blend/transition radius | **0.30 mm** | Must remain measurable after union and tessellation; no sharp zero-radius node transition. |
| Minimum clear powder/access passage `g_clear,min` | **1.00 mm** | Applies to a connected passage from an enclosed volume to an accessible exterior; a nominal opening alone is insufficient. |
| Minimum non-critical support-removal access gap | **1.50 mm** | Required wherever a support-removal or inspection tool must reach; final value remains machine/tool-specific. |
| Mesh/tessellation tolerance | **0.01 mm planning value** | Must be no more than `d_local,min / 20`; independent volume convergence is required. |
| Minimum feature margin to planning floor | **0.10 mm** | Target generated minimum is at least `0.70 mm`, leaving a 0.10 mm review margin above the 0.60 mm floor. |

### 3.1 Required checks for every generated condition

The generation report must calculate and record, separately for each `RD-L/RD-M/RD-H` and `O-1/O-2` condition:

1. minimum local diameter after union and tessellation;
2. minimum nominal strut diameter;
3. minimum node-neck diameter;
4. minimum transition/blend radius;
5. minimum connected powder/access passage;
6. minimum support-removal access gap where applicable;
7. connected-component count and unintended-fragment result;
8. self-intersection and mesh-repair result;
9. calculated design relative density and absolute error from target;
10. geometry file hash and calculation-input hash.

A condition is not ready for the next internal review if any required measurement is absent. A numerical value that is merely estimated from the centerline or untrimmed CAD is not an accepted minimum-feature measurement.

## 4. Provisional circular-strut radius values

The following values are **solver seeds and provisional lower-bound-compatible starting values**, not claimed density-achieving radii. They were selected for the current `a = 4.000 mm` planning period so the nominal diameters clear the provisional 0.60 mm floor.

| Density level | Nominal design target | Provisional seed radius `r_seed` | Nominal diameter `2r_seed` | Status |
|---|---:|---:|---:|---|
| `RD-L` | 20% | **0.30 mm** | **0.60 mm** | Lower-bound seed; must be checked for node-neck and post-union margin. |
| `RD-M` | 35% | **0.35 mm** | **0.70 mm** | Provisional calibration seed. |
| `RD-H` | 50% | **0.42 mm** | **0.84 mm** | Provisional calibration seed; inspect passage closure and local mass concentration. |

### 4.1 Radius calibration contract

Dr. Struthers shall use the exact reviewed node graph, edge list, periodic-join rule, boundary clipping rule, node-transition rule, and volume engine to solve for `r` at each target:

```text
r_RD = solve_r( V_solid_design(r) / V_reference - rho_target = 0 )
```

The solver must begin from the seeds above but may return different radii. The accepted record must contain:

- `r_solution` and units;
- calculated `rho*_design`;
- absolute and signed density error;
- minimum local diameter and node-neck diameter;
- the boundary and node rules used;
- numerical convergence criteria and iteration count;
- geometry and input hashes.

The density target is not considered mapped if the solution violates any minimum-feature, connectivity, self-intersection, passage, or support rule. If the target cannot be met while satisfying the feature floor, record `OPEN` and preserve the conflict; do not silently reduce the minimum-feature limit.

### 4.2 Provisional density-mapping tolerance

For the calibration pass only, record a proposed numerical target tolerance of **absolute ±1 percentage point** around each nominal design target:

- `RD-L`: 19–21% design relative density;
- `RD-M`: 34–36% design relative density;
- `RD-H`: 49–51% design relative density.

This is a proposed computational tolerance for review, not a measured as-built acceptance limit. Measured density must remain a separate field with method, uncertainty, specimen identity, and raw-data hash.

## 5. Machine-independent support rules

These rules are screening rules for geometry review while EOSPRINT is deferred. They do not establish a machine-specific support strategy.

### 5.1 Down-facing angle rule

Define `theta_down` as the local tangent angle from the build-plate plane:

- `theta_down < 45°`: **support or geometry redesign required**;
- `45° <= theta_down < 55°`: **OPEN — specialist review required**, with local curvature and span recorded;
- `theta_down >= 55°`: may be screened as **support-free planning geometry only**, subject to the span, clearance, and machine-specific review below.

For cylindrical or curved struts, evaluate the worst local surface orientation over the down-facing arc. Do not classify a strut using its centerline angle alone.

### 5.2 Span and overhang rule

- Maximum unsupported projected span for the current planning screen: **1.00 mm**.
- Any unsupported span above 1.00 mm is `FAIL` for the planning screen unless a machine/material-specific capability record supports it.
- Any feature below the 45° angle threshold is not rescued by the span rule; it requires support or redesign.
- Any feature in the 45–55° review band requires a recorded local angle, span, orientation, and proposed support/removal disposition.

### 5.3 Recoater and plate-clearance rule

Until a machine-native envelope is available:

- maintain a provisional **1.00 mm minimum geometric clearance** between the lowest reviewed lattice feature and any assumed recoater sweep plane;
- record the clearance from the actual O-1/O-2 placement, not from the specimen-frame sketch;
- mark the result `UNVERIFIED` until machine-frame transform, recoater geometry, and build-plate datum are supplied;
- no geometry may be sent to a machine or converted into a machine job from this annex.

### 5.4 Support placement and removal rule

For any support-required feature:

- support contacts must not reduce a required lattice or powder-access passage below **1.00 mm**;
- maintain at least **1.50 mm** tool-access clearance where removal is expected;
- do not place support contacts across a designated load-transfer node or measurement datum without an explicit review disposition;
- record support type, contact location, contact count, removal direction, and residual-support inspection method;
- if support removal cannot be demonstrated without damaging a strut, node, datum, or passage, the condition is `OPEN`.

### 5.5 Powder-access rule

For each enclosed or semi-enclosed volume:

- identify a connected path to the exterior;
- screen for a minimum passage of **1.00 mm**;
- record the path direction under O-1 and O-2;
- flag any pocket, dead-end, or passage below 1.00 mm as `OPEN/FAIL` for geometry review;
- do not claim powder evacuation merely because a nominal opening exists; connectivity and orientation must be checked.

## 6. Orientation application

The current planning orientations remain:

- **O-1:** `R_y(0°)`, specimen-frame build vector `(0, 0, 1)`;
- **O-2:** right-hand `R_y(+45°)`, specimen-frame build vector `(0.7071, 0, 0.7071)`.

For both orientations, Dr. Tanaka and Dr. Struthers shall separately record:

- worst `theta_down`;
- maximum unsupported projected span;
- minimum recoater/plate clearance;
- support-required regions and removal access;
- powder-access paths and minimum passages;
- whether the specimen-to-machine transform is still `OPEN`.

O-1 and O-2 remain planning orientations. Neither is a machine placement, and neither has passed an orientation-specific manufacturability review.

## 7. Specialist review assignments

### Dr. Forge Tanaka — Additive Manufacturing

Review whether the numerical floors and support screens are conservative and internally coherent for the intended but currently unspecified process. Return:

- `PASS`, `FAIL`, or `OPEN` for each rule;
- the process/material assumptions required to replace planning values;
- any conflict between `d_local,min`, passage size, support access, and recoater clearance;
- the minimum records needed before a machine-specific review.

### Dr. Kael Struthers — Lattice Engineering

Apply the seed radii to the reviewed graph and return:

- exact post-union `r_solution` for RD-L/M/H, or `OPEN` if geometry generation is not yet authorized;
- design-density error for each level;
- minimum local diameter and node-neck results;
- connectivity, self-intersection, passage, and boundary-clipping results;
- O-1/O-2 support-screen results;
- any radius/feature-floor conflict.

Neither review may be represented as qualification, FEA, physical validation, manufacturing approval, or release authorization.

## 8. Gate disposition

This annex closes the previously missing **planning inputs** for numerical minimum features, radius seeds, and support screening. It does not close the engineering gates.

Current disposition remains:

- definition completeness: `OPEN`;
- density mapping: `OPEN` pending exact geometry and solver output;
- orientation/load traceability: `OPEN` pending machine-frame transform and load relationship;
- analysis readiness: `OPEN`;
- EOSPRINT: deferred;
- fabrication: not authorized.

The next bounded step is specialist review of this annex and, only after a separate owner authorization, a controlled offline geometry/calibration pass. No performance, qualification, safety, patent, or production claim may be derived from this annex alone.
