# Order #150001 — new-design lattice-definition specification

**Specification ID:** `AXI-150001-LATTICE-DEFINITION-SPEC`  
**Version:** `0.1`  
**Date:** 2026-12-11  
**Baseline:** `AXI-150001-NEW-DESIGN-001`  
**Baseline revision:** `INTAKE-0.2`  
**Status:** `DRAFT_FOR_INTERNAL_REVIEW`  
**Design families:** strut-based unit cell and wall-based unit cell  
**EOSPRINT status:** deferred  
**Fabrication status:** not authorized

## Purpose

This specification defines the two candidate lattice representations that may be compared in the new-design lane. It establishes the parameters, coordinate conventions, density definitions, boundary rules, required records, and review gates needed to generate reproducible geometry later.

It does not select a final topology. It does not define a qualified gyroid or TPMS design. It does not claim a strength result. It does not authorize geometry generation, FEA, fabrication, machine operation, or external release.

## Design question

The new-design lane will determine whether a controlled unit-cell architecture can be defined and analyzed across three nominal design relative-density targets and two specimen orientations.

The current exploratory factor levels are:

| Factor | Level 1 | Level 2 | Level 3 |
|---|---|---|---|
| Nominal design relative density | `RD-L = 20%` | `RD-M = 35%` | `RD-H = 50%` |

The current orientation factors are:

| Orientation | Definition | Status |
|---|---|---|
| `O-1` | Identity orientation, `Rᵧ(0°)` | Planning input |
| `O-2` | Positive 45-degree right-hand rotation about specimen `Y`, `Rᵧ(+45°)` | Planning input |

The density values are provisional planning targets. They are not measured as-built densities or acceptance limits.

## Common coordinate and envelope contract

Both candidate families shall use the same coordinate contract.

### Specimen frame

- `X_s`: specimen longitudinal axis.
- `Y_s`: specimen transverse rotation axis.
- `Z_s`: specimen reference normal axis.
- The specimen frame is right-handed.
- The origin and datum planes shall be recorded in the geometry manifest.

### Reference build vector

The planning build vector is expressed in specimen coordinates and points from the build plate toward the growing part:

```text
O-1: b₁ = (0, 0, 1)
O-2: b₂ = (0.7071, 0, 0.7071)
```

These vectors are planning values. They are not machine-frame placements.

### Envelope

Every candidate geometry shall record:

- envelope length, width, and height;
- envelope units;
- datum planes;
- boundary treatment;
- cell count along each axis;
- partial-cell rule at each boundary;
- specimen interface region;
- load-introduction region;
- identification markings, if any;
- geometry revision and SHA-256 after generation.

The numerical envelope remains **OPEN** until the design-question brief selects specimen dimensions.

### Cell period

Each candidate shall use a declared cell period `a` with units. The cell period shall be constant across the three density levels unless it is explicitly declared as an additional factor.

The value of `a` remains **OPEN**. It must not be inferred from the provisional density percentages.

## Density definition

### Design relative density

For either family, nominal design relative density is defined as:

```text
ρ*_design = V_solid,design / V_reference
```

where:

- `V_solid,design` is the solid volume produced by the mathematical or CAD definition;
- `V_reference` is the declared reference volume inside the density evaluation region;
- surface skins, boundary caps, nodes, and interface regions shall be included or excluded by an explicit rule.

The density record shall identify whether the value is calculated from:

1. the continuous mathematical definition;
2. the tessellated CAD/mesh geometry; or
3. a clipped specimen evaluation volume.

The calculation method shall be the same across the six primary conditions unless the work order declares otherwise.

### Measured relative density

Measured as-built density shall be stored separately:

```text
ρ*_measured = V_solid,measured / V_reference,measured
```

The measurement method, instrument, calibration record, specimen identity, uncertainty, and raw-data hash shall be recorded. A measured value shall never overwrite the design target.

### Target table

| Level | Provisional target | Definition status | Tolerance | Geometry mapping |
|---|---:|---|---|---|
| `RD-L` | 20% | Nominal design target only | OPEN | OPEN |
| `RD-M` | 35% | Nominal design target only | OPEN | OPEN |
| `RD-H` | 50% | Nominal design target only | OPEN | OPEN |

## Candidate family A — strut-based unit cell

### Definition

A strut-based unit cell is a graph or beam network in which solid material is generated around a set of centerline segments or curves. The generated solid shall be defined by a declared cross-section and union rule.

The family is represented by:

```text
S_strut = Union( Sweep(centerline_i, cross_section_i) )
```

The exact topology graph is not selected by this specification.

### Required parameters

| Parameter | Required content | Status |
|---|---|---|
| `strut_topology_id` | Stable identifier for the node/edge graph | OPEN |
| `cell_period_a` | Cell period and units | OPEN |
| `node_coordinates` | Normalized node coordinates in the unit cell | OPEN |
| `edge_list` | Node pairs defining each strut | OPEN |
| `cross_section_type` | Circular, elliptical, polygonal, or declared profile | OPEN |
| `cross_section_parameters` | Radius, diameters, axes, or profile dimensions | OPEN |
| `node_transition_rule` | Fillet, sphere, blended junction, or other rule | OPEN |
| `edge_trim_rule` | Cell-boundary and node trimming behavior | OPEN |
| `periodic_join_rule` | How neighboring cells share struts and nodes | OPEN |
| `density_control_parameter` | Parameter used to reach each target density | OPEN |
| `minimum_feature_rule` | Minimum permitted strut or node dimension | OPEN |
| `mesh_tolerance` | Tessellation or CAD export tolerance | OPEN |
| `unit_system` | Millimetres or another declared unit system | OPEN |

### Strut density-calibration method

For each target level:

1. Define the graph, cell period, cross-section, and node rule.
2. Generate a unit-cell or multi-cell reference volume.
3. Apply the declared boundary and periodic-join rules.
4. Calculate `V_solid,design` using the declared method.
5. Solve or iterate the density-control parameter until the target is reached.
6. Record the resulting parameter and calculated density.
7. Record numerical error relative to the target.
8. Repeat using the same method for `RD-L`, `RD-M`, and `RD-H`.

The density-control parameter may be strut radius, profile scale, node scale, or another explicit variable. It must not be an undocumented CAD slider or software default.

### Strut-specific checks

The review record shall include:

- minimum strut diameter;
- minimum node neck or transition dimension;
- maximum unsupported span under each orientation;
- node overlap or self-intersection status;
- connectivity and isolated-fragment check;
- boundary truncation artifacts;
- load-path continuity;
- local thickness variation;
- powder-access implications for enclosed regions;
- mesh or tessellation sensitivity.

## Candidate family B — wall-based unit cell

### Definition

A wall-based unit cell is a solid region bounded by one or more surfaces or implicit fields. The wall thickness or level-set interval controls the solid volume.

A generic implicit representation is:

```text
S_wall = {x : |f(x) - c| <= t/2}
```

where:

- `f(x)` is the declared scalar field;
- `c` is the selected level or offset;
- `t` is the wall-thickness parameter in field units;
- the unit-cell domain and periodicity are declared separately.

This form does not establish that the selected field is a gyroid or any other specific topology. The field equation remains open.

### Required parameters

| Parameter | Required content | Status |
|---|---|---|
| `wall_topology_id` | Stable identifier for the scalar field family | OPEN |
| `field_equation` | Complete equation or executable field definition | OPEN |
| `field_domain` | Unit-cell domain and coordinate ranges | OPEN |
| `cell_period_a` | Cell period and units | OPEN |
| `level_set_c` | Level-set value or offset | OPEN |
| `wall_parameter_t` | Wall-thickness or field-band parameter | OPEN |
| `phase_or_translation` | Phase and translation convention | OPEN |
| `periodic_boundary_rule` | Periodic continuity and clipping behavior | OPEN |
| `solid_region_rule` | Inequality defining solid material | OPEN |
| `density_control_parameter` | Parameter used to reach each target density | OPEN |
| `minimum_wall_rule` | Minimum permitted wall or local-thickness dimension | OPEN |
| `mesh_tolerance` | Tessellation or CAD export tolerance | OPEN |
| `unit_system` | Millimetres or another declared unit system | OPEN |

### Wall density-calibration method

For each target level:

1. Record the complete scalar field, domain, phase, and cell period.
2. Apply the solid-region inequality and periodic boundary rule.
3. Generate the reference evaluation volume.
4. Calculate `V_solid,design` using the declared method.
5. Iterate the wall or level-set control parameter to reach the target.
6. Record the resulting parameter, calculated density, and numerical error.
7. Check minimum local wall thickness across the complete cell and boundary regions.
8. Repeat using the same method for `RD-L`, `RD-M`, and `RD-H`.

The field definition, phase, and clipping rule must remain fixed across density levels unless they are declared as experimental factors.

### Wall-specific checks

The review record shall include:

- minimum local wall thickness;
- maximum local wall thickness;
- field singularities or degenerate regions;
- closed-cell and trapped-volume regions;
- periodic continuity;
- boundary clipping artifacts;
- surface curvature and sharp-feature locations;
- orientation-specific down-facing areas;
- powder evacuation paths;
- mesh and voxel-resolution sensitivity;
- solid-volume calculation convergence.

## Common orientation records

Each generated candidate shall have one orientation record per condition.

### O-1 record

```text
orientation_id: O-1
rotation_definition: R_y(0°)
rotation_center: OPEN
rotation_frame: specimen_frame
build_vector_specimen: (0, 0, 1)
machine_frame_transform: OPEN
load_direction: OPEN
```

### O-2 record

```text
orientation_id: O-2
rotation_definition: R_y(+45°), right-hand convention
rotation_center: OPEN
rotation_frame: specimen_frame
build_vector_specimen: (0.7071, 0, 0.7071)
machine_frame_transform: OPEN
load_direction: OPEN
```

The machine-frame transform, placement offsets, support decision, and load relationship remain unresolved because EOSPRINT is deferred and no machine-native placement record is available.

## Required geometry manifest

Every future generated candidate shall have a manifest containing:

- `geometry_id`;
- `geometry_family` (`strut_based` or `wall_based`);
- `specification_id` and version;
- baseline ID and revision;
- condition ID;
- density target and density method;
- cell period;
- topology or field definition reference;
- unit system;
- envelope and boundary rule;
- orientation record;
- geometry file type;
- byte count;
- SHA-256;
- generator and generator version;
- generation timestamp;
- reviewer;
- review disposition;
- known limitations.

## Comparison protocol

The two families shall be compared only after both have an explicit geometry definition.

The comparison shall hold constant, where applicable:

- envelope;
- cell period or declared comparison basis;
- nominal density target;
- material assumption;
- specimen boundary treatment;
- orientation definition;
- load direction;
- density-calculation method;
- mesh or tessellation tolerance.

The comparison record shall preserve family-specific differences. It shall not force strut and wall geometries into a false one-to-one equivalence.

## Review gates

### Gate L0 — definition completeness

Pass requires:

- complete topology or field definition;
- complete parameter list;
- explicit units;
- explicit density formula;
- explicit boundary rules;
- reproducible generator or construction method;
- versioned manifest.

### Gate L1 — density mapping

Pass requires:

- all three target levels mapped to parameters;
- calculated design densities;
- numerical error reported;
- minimum-feature checks;
- design and measured density fields separated;
- density tolerance proposed and reviewed.

### Gate L2 — orientation and load traceability

Pass requires:

- numeric orientation transforms;
- defined rotation center;
- specimen-frame and machine-frame conventions;
- build-vector record;
- load-direction mapping;
- support and powder-access assessment.

### Gate L3 — analysis readiness

Pass requires:

- geometry hash;
- material-model source;
- boundary conditions;
- load case;
- mesh plan;
- convergence criteria;
- defect assumptions;
- reproducible analysis inputs.

No gate in this specification authorizes fabrication or production release.

## Current disposition

The specification is ready for specialist review as a **definition framework**. It is not ready for geometry generation because the topology, cell period, envelope, density-calibration parameters, geometry basis, and load case remain open.

The next bounded design action is to select one candidate parameterization for each family, fill the open fields, and have the Lattice Engineer review the density-calibration and orientation records before any geometry artifact is generated.
