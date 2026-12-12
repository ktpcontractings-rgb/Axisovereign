# Order #150001 — Machine and Material Parameter Specification Template

**Template ID:** `AXI-150001-MACHINE-MATERIAL-PARAM-SPEC-TEMPLATE`
**Version:** `0.1`
**Date:** 2026-12-12
**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Related worksheet:** `AXI-150001-LATTICE-CANDIDATE-PARAM-20261211 v0.2`
**Prepared for:** Dr. Kael Struthers — Lattice Engineering; Dr. Forge Tanaka — Additive Manufacturing
**Status:** `TEMPLATE_FOR_CONTROLLED_COMPLETION`
**Evidence class:** Internal planning and evidence-capture template only

## 1. Use and boundary

This template captures the machine, material, process, feature-capability, support, recoater, powder-removal, density-calibration, and traceability records required before a separately authorized offline geometry/calibration pass.

A completed template does not by itself establish printability, qualification, strength, physical validation, manufacturing readiness, safety, or release authorization. Every filled value must identify its source, evidence class, revision, and reviewer. Unsupported estimates must be labeled `ASSUMPTION` and must not be entered as measured or qualified values.

No geometry generation, FEA, EOSPRINT job creation, fabrication, machine operation, or external release is authorized by this template.

## 2. Completion status vocabulary

Use only the following status values:

- `OPEN` — required field not supplied or not yet reviewed.
- `PROPOSED` — planning value awaiting specialist review.
- `ASSUMPTION` — explicit engineering assumption, not evidence.
- `SOURCE_REPORTED` — copied from a controlled source but not independently verified.
- `VERIFIED_METADATA` — identity or metadata checked; underlying technical claim may remain unverified.
- `MEASURED` — supported by recorded measurement method, instrument, calibration, raw-data hash, and uncertainty.
- `QUALIFIED` — formally accepted under the applicable controlled qualification process.
- `NOT_APPLICABLE` — justified in the notes; never left blank.

## 3. Document control and approvals

| Field | Entry |
|---|---|
| Specification ID | `AXI-150001-MACHINE-MATERIAL-PARAM-SPEC-____` |
| Revision | `____` |
| Effective date | `____` |
| Supersedes | `____` |
| Prepared by / agent | `____` |
| Lattice Engineering reviewer | `____` |
| Additive Manufacturing reviewer | `____` |
| Metrology/QA reviewer | `____` |
| Material/process reviewer | `____` |
| Owner decision | `OPEN / ACCEPTED_FOR_REVIEW / REJECTED` |
| Related worksheet revision | `____` |
| Related baseline manifest hash | `____` |
| Evidence register namespace | `____` |
| Known limitations | `____` |

## 4. Machine and process identity

| Parameter | Required entry | Status | Source/evidence reference | Reviewer notes |
|---|---|---|---|---|
| Process family | LPBF / EBM / other: `____` | `____` | `____` | `____` |
| Manufacturer | `____` | `____` | `____` | `____` |
| Machine model | `____` | `____` | `____` | `____` |
| Machine serial number | `____` | `____` | `____` | `____` |
| Machine asset/device ID | `____` | `____` | `____` | `____` |
| Firmware/software version | `____` | `____` | `____` | `____` |
| Firmware/software hash | `____` | `____` | `____` | `____` |
| Recoater type | Blade / roller / other: `____` | `____` | `____` | `____` |
| Recoater model/material | `____` | `____` | `____` | `____` |
| Laser count | `____` | `____` | `____` | `____` |
| Laser module IDs | `____` | `____` | `____` | `____` |
| Laser wavelength | `____` | `____` | `____` | `____` |
| Nominal spot diameter | `____` µm | `____` | `____` | `____` |
| Maximum laser power | `____` W | `____` | `____` | `____` |
| Approved operating power range | `____` W | `____` | `____` | `____` |
| Build envelope | X `____` × Y `____` × Z `____` mm | `____` | `____` | `____` |
| Build-plate material | `____` | `____` | `____` | `____` |
| Build-plate thickness | `____` mm | `____` | `____` | `____` |
| Machine coordinate convention | `____` | `____` | `____` | `____` |
| Build-axis convention | `____` | `____` | `____` | `____` |
| Machine datum definition | `____` | `____` | `____` | `____` |
| Current maintenance status | `____` | `____` | `____` | `____` |
| Calibration certificate ID/date | `____` | `____` | `____` | `____` |
| Machine profile file ID/hash | `____` | `____` | `____` | `____` |

## 5. Coordinate, orientation, and placement contract

| Field | O-1 | O-2 | Evidence/status |
|---|---|---|---|
| Specimen-frame rotation | `R_y(0°)` | Right-hand `R_y(+45°)` | `____` |
| Rotation center | `____` | `____` | `____` |
| Specimen-to-machine transform matrix | `____` | `____` | `____` |
| Build vector in specimen frame | `(0,0,1)` | `(0.7071,0,0.7071)` | `____` |
| Build vector in machine frame | `____` | `____` | `____` |
| Load direction in specimen frame | `____` | `____` | `____` |
| Load direction in machine frame | `____` | `____` | `____` |
| Build-plate placement X/Y/Z | `____` | `____` | `____` |
| Datum transfer method | `____` | `____` | `____` |
| Witness-coupon placement | `____` | `____` | `____` |
| Platform clearance | `____` mm | `____` mm | `____` |
| Orientation-specific limitations | `____` | `____` | `____` |

Attach the transformation matrix, sign convention, rotation-center definition, datum drawing, and placement record. A specimen-frame angle alone does not establish a machine placement.

## 6. Material and powder identity

| Parameter | Required entry | Status | Source/certificate/hash | Reviewer notes |
|---|---|---|---|---|
| Alloy designation | `____` | `____` | `____` | `____` |
| Applicable material standard | `____` | `____` | `____` | `____` |
| Product form | Powder / other: `____` | `____` | `____` | `____` |
| Supplier/manufacturer | `____` | `____` | `____` | `____` |
| Powder product/catalog ID | `____` | `____` | `____` | `____` |
| Powder lot/batch ID | `____` | `____` | `____` | `____` |
| Certificate of analysis ID | `____` | `____` | `____` | `____` |
| Certificate file SHA-256 | `____` | `____` | `____` | `____` |
| Particle-size D10 | `____` µm | `____` | `____` | `____` |
| Particle-size D50 | `____` µm | `____` | `____` | `____` |
| Particle-size D90 | `____` µm | `____` | `____` | `____` |
| Morphology/sphericity | `____` | `____` | `____` | `____` |
| Apparent/tap density | `____` | `____` | `____` | `____` |
| Flowability method | Hall / Carney / other: `____` | `____` | `____` | `____` |
| Flowability result | `____` | `____` | `____` | `____` |
| Oxygen limit/result | `____` | `____` | `____` | `____` |
| Nitrogen limit/result | `____` | `____` | `____` | `____` |
| Moisture limit/result | `____` | `____` | `____` | `____` |
| Other chemistry limits | `____` | `____` | `____` | `____` |
| Contamination controls | `____` | `____` | `____` | `____` |
| Storage/handling SOP ID | `____` | `____` | `____` | `____` |
| Powder reuse count/history | `____` | `____` | `____` | `____` |
| Reuse/reclaim limit | `____` | `____` | `____` | `____` |
| Powder condition at build | `____` | `____` | `____` | `____` |
| Powder sampling method | `____` | `____` | `____` | `____` |

## 7. Process window and thermal assumptions

| Parameter | Required entry | Units | Status/source |
|---|---|---|---|
| Layer thickness | `____` | µm | `____` |
| Hatch spacing | `____` | mm | `____` |
| Scan speed | `____` | mm/s | `____` |
| Laser power | `____` | W | `____` |
| Contour power/speed | `____` | W / mm/s | `____` |
| Scan strategy | `____` | — | `____` |
| Island/stripe parameters | `____` | — | `____` |
| Energy-density definition | `____` | — | `____` |
| Energy-density envelope | `____` | — | `____` |
| Preheat/build-plate temperature | `____` | °C | `____` |
| Chamber atmosphere | `____` | — | `____` |
| Oxygen limit | `____` | ppm | `____` |
| Shielding-gas type/flow | `____` | — | `____` |
| Interlayer dwell/cooling assumption | `____` | — | `____` |
| Thermal boundary conditions | `____` | — | `____` |
| Substrate/conduction assumption | `____` | — | `____` |
| Distortion/warp allowance | `____` | mm | `____` |
| Residual-stress assumption | `____` | — | `____` |
| Stress-relief treatment | `____` | — | `____` |
| HIP/no-HIP basis | `____` | — | `____` |
| Surface-finish target | `____` | Ra / other | `____` |
| Applicable process qualification reference | `____` | — | `____` |

Identify which fields are modeled, empirical, supplier-provided, measured, or assumed. Do not combine modeled and measured values in one field.

## 8. Feature capability and overhang basis

| Required item | Entry |
|---|---|
| Minimum local strut diameter | `____` mm |
| Minimum nominal strut diameter | `____` mm |
| Minimum node-neck diameter | `____` mm |
| Minimum wall thickness, if applicable | `____` mm |
| Minimum gap/channel | `____` mm |
| Minimum blend/transition radius | `____` mm |
| Minimum feature enforcement rule in CAD/mesh | `____` |
| STL/mesh export rule | `____` |
| Orientation-specific feature limit O-1 | `____` |
| Orientation-specific feature limit O-2 | `____` |
| Feature-capability coupon ID(s) | `____` |
| Coupon build parameters | `____` |
| CT report ID/hash | `____` |
| Optical/metrology report ID/hash | `____` |
| Acceptance criterion | `____` |
| Residual-porosity criterion | `____` |
| Feature capability conclusion | `OPEN / PROPOSED / MEASURED / QUALIFIED` |

## 9. Down-facing, unsupported-span, and recoater rules

| Rule | O-1 | O-2 | Evidence/status |
|---|---|---|---|
| Support-required angle band | `____` | `____` | `____` |
| Conditional/review angle band | `____` | `____` | `____` |
| Support-free angle band | `____` | `____` | `____` |
| Maximum unsupported projected span | `____` mm | `____` mm | `____` |
| Span function of local diameter/curvature | `____` | `____` | `____` |
| Surface-finish allowance | `____` | `____` | `____` |
| Recoater clearance to feature | `____` mm | `____` mm | `____` |
| Plate-to-feature clearance | `____` mm | `____` mm | `____` |
| Maximum topography allowance | `____` mm | `____` mm | `____` |
| Thermal-distortion allowance | `____` mm | `____` mm | `____` |
| Recoater collision criterion | `____` | `____` | `____` |
| Overhang-coupon report | `____` | `____` | `____` |
| Visual/CT evidence | `____` | `____` | `____` |

## 10. Support design and removal

| Parameter | Entry/status |
|---|---|
| Support-generation algorithm/template | `____` |
| Support architecture by orientation | `____` |
| Support exclusion zones | `____` |
| Attachment geometry | `____` |
| Contact-stub dimensions | `____` |
| Link/stem geometry | `____` |
| Contact-area limit | `____` |
| Prohibited node/datum/load-transfer contacts | `____` |
| Thermal/residual-stress anchoring rule | `____` |
| Removal access zone | `____` |
| Removal tooling | `____` |
| Removal procedure ID | `____` |
| Break-off-force limit | `____` |
| Post-removal inspection | `____` |
| Surface-finish target after removal | `____` |
| Proof-build ID/hash | `____` |
| Damage/rework rule | `____` |

## 11. Powder evacuation and cleaning

| Parameter | Entry/status |
|---|---|
| Minimum escape-hole/vent diameter | `____` mm |
| Minimum vent count | `____` |
| Port geometry and placement rule | `____` |
| Connected-passage criterion | `____` |
| Maximum path length | `____` mm |
| Connectivity-analysis method | `____` |
| Tortuosity/dead-end criterion | `____` |
| Worst-case enclosed cell | `____` |
| O-1 evacuation orientation | `____` |
| O-2 evacuation orientation | `____` |
| Cleaning method | `____` |
| Cleaning SOP ID/revision | `____` |
| Residual-powder acceptance threshold | `____` |
| CT residual-powder report ID/hash | `____` |
| Clean-out experiment ID/hash | `____` |
| Rework instruction | `____` |

## 12. RD-L/M/H density-calibration contract

| Field | RD-L | RD-M | RD-H |
|---|---|---|---|
| Nominal design target | 20% | 35% | 50% |
| Radius/feature seed | `____` | `____` | `____` |
| Seed-to-density formula/model | `____` | `____` | `____` |
| Calculated design density | `____` | `____` | `____` |
| Calibration coupon ID | `____` | `____` | `____` |
| As-built measured density | `____` | `____` | `____` |
| Measurement method | `____` | `____` | `____` |
| Segmentation/threshold method | `____` | `____` | `____` |
| Measurement uncertainty | `____` | `____` | `____` |
| Residual/error | `____` | `____` | `____` |
| Acceptance band | `____` | `____` | `____` |
| Regression/model reference | `____` | `____` | `____` |
| Witness location | `____` | `____` | `____` |
| Result status | `OPEN / PROPOSED / MEASURED / QUALIFIED` | `OPEN / PROPOSED / MEASURED / QUALIFIED` | `OPEN / PROPOSED / MEASURED / QUALIFIED` |

Required calibration attachments:

- Calibration coupon drawings and numbering scheme.
- Design-density versus as-built-density data.
- Strut-diameter and node-neck measurement data.
- CT, optical, Archimedes, gravimetric, or other method records.
- Regression curves, residuals, `R²`, and acceptance bands.
- Repeatability/reproducibility evidence.
- SPC plan, if applicable.
- Named technical approver and authority.

## 13. Traceability and evidence register

For every parameter, attach:

- source document title and Vault reference;
- source revision and page/section locator;
- source SHA-256;
- whether bytes were retrieved and rehashed;
- evidence class;
- measurement/calibration record, if applicable;
- reviewer identity and date;
- dependent condition IDs;
- superseded value and change reason;
- disposition and next action.

Required linkage chain:

```text
machine/material profile
  -> parameter set
  -> geometry condition
  -> machine job/profile
  -> build ID
  -> specimen ID
  -> orientation
  -> witness coupon
  -> measurement plan
  -> raw data
  -> calibration record
  -> hashes
  -> result/disposition
```

## 14. Open-item register

| ID | Missing requirement | Owner | Evidence needed | Blocking gate | Status | Next action |
|---|---|---|---|---|---|---|
| MM-001 | Exact machine/recoater identity | AM | Machine record/profile | Machine readiness | OPEN | `____` |
| MM-002 | Alloy/powder/lot/PSD basis | AM/materials | Certificates and tests | Material readiness | OPEN | `____` |
| MM-003 | Process window | AM | Controlled parameter set | Process readiness | OPEN | `____` |
| MM-004 | Feature capability | AM/metrology | Coupon/CT/metrology | Feature gate | OPEN | `____` |
| MM-005 | Seed-to-density mapping | Lattice | Deterministic model/calibration | Density gate | OPEN | `____` |
| MM-006 | Down-facing/unsupported rules | Lattice/AM | Coupon and machine basis | Orientation gate | OPEN | `____` |
| MM-007 | Recoater clearance | AM | Machine envelope and check | Recoater gate | OPEN | `____` |
| MM-008 | Support design/removal | AM | Template, tooling, proof build | Support gate | OPEN | `____` |
| MM-009 | Powder evacuation | AM/metrology | Connectivity and clean-out evidence | Powder gate | OPEN | `____` |
| MM-010 | Density calibration | Lattice/QA | Coupon, measured data, uncertainty | Calibration gate | OPEN | `____` |

## 15. Gate disposition

The completed specification may be submitted for review only when all required fields are filled or explicitly marked `NOT_APPLICABLE` with justification.

A completed template does not automatically pass any gate. The following remain separate decisions:

- machine/process readiness;
- material/powder readiness;
- feature and orientation readiness;
- support/recoater readiness;
- powder-removal readiness;
- density-calibration readiness;
- analysis readiness;
- qualification;
- fabrication authorization;
- production release.

Current default disposition for an unfilled template: **`OPEN — review-only; geometry and calibration not authorized`**.
