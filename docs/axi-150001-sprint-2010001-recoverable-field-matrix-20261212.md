# Order #150001 — sprint 2010001 recoverable field matrix

**Sprint:** `2010001`
**Mission:** `390001`
**Session:** `360001`
**Scope:** Lattice definition contract v0.2 and new-design evidence ledger v0.2
**Reviewers:** `lattice-engineer`, `additive-manufacturing-engineer`
**Review handoffs:** `6810012`, `6810014`
**Matrix status:** `RECOVERABLE_MATRIX_WITH_OPEN_TRUNCATION_FIELDS`
**EOSPRINT:** deferred

## How to read this matrix

The matrix combines three sources of status:

- `PASS`: the persisted reviewer packet explicitly documented the requested control as present or coherent.
- `FAIL`: an explicit failure was recorded. No explicit `FAIL` disposition was preserved in either specialist packet.
- `OPEN`: the field is absent, incomplete, unresolved, or the packet was truncated before a disposition was stored.

`PASS` in this matrix means a planning-document control was present. It does not mean engineering qualification, machine capability, physical validation, or release approval.

Both specialist result strings were persisted at exactly 2,500 characters. The Lattice Engineer packet ends at `- No machin`. The Additive Manufacturing packet ends at `- Disposition: PASS (vocabulary exists) /`. The matrix therefore marks all fields beyond those boundaries `OPEN`.

## Source and custody fields

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Basis |
|---|---|---|---|---|
| Vault `4350001` identity and bytes | PASS | PASS | PASS | Both packets report 8,765 bytes and matching SHA-256 `078fd813...cafe5a`. |
| Vault `4350002` identity and bytes | PASS | PASS | PASS | Both packets report 9,152 bytes and matching SHA-256 `aefbd92b...f6a062`. |
| Source excerpt completeness | OPEN | OPEN | OPEN | Rocky returned page-1 excerpts; complete section extracts were not persisted. |
| Technical validation of source claims | OPEN | OPEN | OPEN | Hash identity is custody metadata only. |

## Definition contract fields

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Required closure |
|---|---|---|---|---|
| Controlled status vocabulary | PASS — vocabulary documented | PASS — vocabulary exists | PASS | Retain vocabulary and use it at field level. |
| Six study conditions RD-L/M/H × O-1/O-2 | PASS — rows declared | OPEN | PASS for document structure | Preserve as planning conditions only. |
| Design density targets 20/35/50% | PASS — explicitly not achieved density | OPEN | PASS for planning semantics | Supply geometry-linked density mapping later. |
| `strut_based` family identity | PASS — family separated | OPEN | OPEN | Complete topology identity and construction definition. |
| `wall_based` family identity | PASS — family separated | OPEN | OPEN | Complete field equation, domain, and solid-region rule. |
| Family mixing prevention | PASS at policy level | OPEN | OPEN | Add field-level family-compatibility checks to the manifest. |
| Topology graph/edge list | OPEN | OPEN | OPEN | Provide stable topology ID, nodes, edges, joins, and boundary rules. |
| Complete wall scalar-field definition | OPEN | OPEN | OPEN | Provide equation, domain, phase, level set, and inequality. |
| Cell period | ASSUMPTION — 4.000 mm | OPEN | OPEN | Review and accept or replace the planning assumption. |
| Envelope | ASSUMPTION — 20 mm cube | OPEN | OPEN | Select controlled specimen dimensions and datum planes. |
| Unit system | PROPOSED — millimetres | OPEN | OPEN | Bind units to every parameter and output. |
| Boundary treatment | OPEN | OPEN | OPEN | Define clipping, caps, interfaces, and periodic joins. |
| Interface/loading region | OPEN | OPEN | OPEN | Define interface and load-introduction treatment. |
| Reproducible construction/generator | OPEN | OPEN | OPEN | Supply versioned method, environment, and input manifest. |
| Geometry artifact identity | OPEN | OPEN | OPEN | No geometry was generated. A later artifact needs bytes, type, hash, and manifest. |
| Mesh/tessellation tolerance | OPEN | OPEN | OPEN | Declare tolerance and volume-convergence method. |
| Future artifact manifest | OPEN | OPEN | OPEN | Populate the required manifest for each generated condition. |

## Density fields

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Required closure |
|---|---|---|---|---|
| Design-density formula | PASS — formula indicated | OPEN | OPEN | Confirm reference volume and solid-region rules. |
| Reference volume | OPEN | OPEN | OPEN | Declare evaluation volume, clipping, skins, caps, and interfaces. |
| Continuous/CAD/clipped calculation basis | OPEN — basis not completed | OPEN | OPEN | Select and document one controlled method. |
| RD-L parameter mapping | OPEN | OPEN | OPEN | Solve against a declared geometry definition. |
| RD-M parameter mapping | OPEN | OPEN | OPEN | Solve against a declared geometry definition. |
| RD-H parameter mapping | OPEN | OPEN | OPEN | Solve against a declared geometry definition. |
| Radius seeds | OPEN | OPEN | OPEN | Seeds remain assumptions, not achieved densities. |
| Computational density tolerance | OPEN | OPEN | OPEN | Review proposed tolerance after method and geometry are fixed. |
| Measured-density method | OPEN | OPEN | OPEN | Define specimen, instrument, calibration, uncertainty, and raw-data hash. |
| Design/measured separation | PASS at policy level | OPEN | PASS for policy; OPEN for implementation | Keep separate populated fields in every condition record. |
| Density acceptance limit | OPEN | OPEN | OPEN | No acceptance limit is qualified. |

## Orientation and load fields

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Required closure |
|---|---|---|---|---|
| O-1 identity notation | PASS — O-1 declared | OPEN | OPEN | Confirm intended frame and rotation center. |
| O-2 +45° right-hand Y notation | PASS — O-2 declared | OPEN | OPEN | Confirm software-frame convention and sign. |
| Specimen-frame build vectors | PASS — vectors declared | OPEN | OPEN | Retain as planning values only until mapped. |
| Rotation center | OPEN | OPEN | OPEN | Define numeric center and reference datum. |
| Machine-frame transform | OPEN | OPEN | OPEN | Provide measurable transform and sign convention. |
| Fixture offsets | OPEN | OPEN | OPEN | Provide fiducial and fixture offset records. |
| Build-plate datum/Z-zero | OPEN | OPEN | OPEN | Supply machine-specific datum and tolerance. |
| Load direction | OPEN | OPEN | OPEN | Bind load direction to specimen and fixture frames. |
| Down-facing geometry | OPEN | OPEN | OPEN | Requires complete geometry and orientation analysis. |
| Support access | OPEN | OPEN | OPEN | Review support placement, removal, and access paths. |
| Powder evacuation path | OPEN | OPEN | OPEN | Analyze each enclosed or semi-enclosed volume. |

## Machine-independent manufacturing screens

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Required closure |
|---|---|---|---|---|
| Machine-independent screen intent | OPEN | PASS — screen intent documented / geometry remains open | PASS for intent; OPEN for execution | Add explicit `machine_independent_screen: TRUE` flag to EL-007. |
| Minimum local feature screen | OPEN | OPEN | OPEN | Keep provisional screen separate from measured capability. |
| Node-neck/transition screen | OPEN | OPEN | OPEN | Review against a declared topology and volume result. |
| Unsupported-span screen | OPEN | OPEN | OPEN | Keep as planning screen until geometry and process basis exist. |
| Down-facing angle bands | OPEN | OPEN | OPEN | Review against actual geometry and machine/material basis. |
| Provisional recoater clearance | OPEN | OPEN | OPEN | Machine frame, recoater geometry, and plate datum required. |
| Support placement/removal | OPEN | OPEN | OPEN | Record support type, contacts, removal direction, and inspection. |
| Powder-access passage | OPEN | OPEN | OPEN | Record connected paths and minimum passage checks. |
| Thermal assumptions | OPEN | OPEN | OPEN | Supply machine/material/process records. |

## Machine, material, laser, and recoater fields

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Required closure |
|---|---|---|---|---|
| Machine identity | OPEN — packet truncates at machine-gap list | OPEN | OPEN | Serial, asset ID, EOSYSTEM ID, and controlled profile. |
| Firmware/software identity | OPEN | OPEN | OPEN | Version and hash. |
| Recoater identity and geometry | OPEN | OPEN | OPEN | Type, model, material, sweep plane, dimensions, datum, transform. |
| Recoater controls and calibration | OPEN | OPEN | OPEN | Collision limits, alarms, maintenance, calibration, logs. |
| Laser module identity | OPEN | OPEN | OPEN | Count, module IDs, model, wavelength, optics, focus. |
| Laser calibration and spot size | OPEN | OPEN | OPEN | Calibration certificate, method, instrument, uncertainty, date. |
| Numeric process parameters | OPEN | OPEN | OPEN | Native job/profile values and hashes. |
| Atmosphere and thermal process | OPEN | OPEN | OPEN | Gas, oxygen, preheat, dwell, monitoring, and logs. |
| Powder identity and lot | OPEN | OPEN | OPEN | Alloy designation, supplier, lot, chemistry, PSD, reuse history. |
| Material Grade 5 versus ELI | OPEN | OPEN | OPEN | Resolve from lot-specific source records. |

## Analysis, validation, qualification, and release

| Field | Lattice Engineer | Additive Manufacturing | Current matrix status | Required closure |
|---|---|---|---|---|
| Geometry hash | OPEN | OPEN | OPEN | No geometry generated. |
| Material model | OPEN | OPEN | OPEN | No qualified model bound. |
| Boundary conditions/load case | OPEN | OPEN | OPEN | No analysis input envelope accepted. |
| Mesh and convergence | OPEN | OPEN | OPEN | No FEA run or convergence record. |
| FEA result | OPEN | OPEN | OPEN | FEA not run. |
| Physical specimen | OPEN | OPEN | OPEN | No fabrication occurred. |
| Physical test result | OPEN | OPEN | OPEN | No physical validation occurred. |
| Manufacturing qualification | OPEN | OPEN | OPEN | No qualification decision exists. |
| Production release | OPEN | OPEN | OPEN | Release remains blocked. |
| Patent or legal readiness | OPEN | OPEN | OPEN | This engineering review makes no legal or patent determination. |

## Matrix conclusion

The recoverable matrix contains planning-document `PASS` findings for vocabulary, condition structure, family separation, density-target semantics, source-byte identity, and machine-independent screen intent. It contains no persisted explicit `FAIL` finding.

The substantive engineering and manufacturing fields remain `OPEN`. The two specialist packets do not preserve the complete requested matrices because both result strings were truncated at 2,500 characters. This report is therefore a complete **recoverable** matrix, not a complete original specialist matrix.

No geometry, density solve, EOSPRINT job, FEA, fabrication, machine operation, physical validation, qualification, or release occurred.
