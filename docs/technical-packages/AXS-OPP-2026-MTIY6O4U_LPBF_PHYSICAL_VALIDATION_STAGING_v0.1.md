# LPBF Physical Validation Staging — Technical Package

**Axi Sovereign, LLC**  
**Opportunity:** `AXS-OPP-2026-MTIY6O4U`  
**Package version:** `0.1`  
**Classification:** Internal engineering draft  
**Purpose:** Evidence-controlled research and preparation for independent prototype review  
**Status:** Complete draft structure; not approved, issued, or ready for prototype release

> This document is an internal working package. It is not a machine-ready LPBF recipe, validated design, physical-test result, safety determination, patent opinion, customer commitment, Siemens communication, commercial offer, or authorization to manufacture. Qualified engineering and counsel review remain required where identified.

## 1. Control record

| Control | Recorded value | Classification |
|---|---|---|
| Source opportunity | `AXS-OPP-2026-MTIY6O4U` | Governed candidate |
| Opportunity hash | `970f5a8a9f416a702796d04d88607e4fbb6989f8f311bdaeb93fec41ce99b102` | File/record identity |
| Research sprint | `90001` | Human-review state |
| Sprint hash | `ef627cb0e3f2c8a5ab63f12a41e03b078f4a7a5e8573c0684b5b59a25c25d063` | File/record identity |
| Boardroom session | `30001` | Internal source record |
| Live Hive run hash | `77e2d3251e6af9b5e6e32483ad911b23372973abdfd7985c1a96f7341e511fea` | Observed run identity |
| Specialist participants | Lattice Engineering Agent; Quantum Materials Integrator; Dr. Kaelen Morrow; Dr. Patricia Huang | Direct source-backed profiles |
| Synthesis | SIGMA | Generated internal working material |
| External communication | None authorized or performed | Hard boundary |
| Dynamic Root handling | Metadata-only placeholders | Restricted trade-secret boundary |

Cryptographic hashes establish record identity and integrity only. They do not establish technical validity, physical performance, legal sufficiency, ownership, enforceability, or release authorization.

## 2. Package purpose and permitted use

This package organizes the internal work required to define and later execute a reproducible LPBF parameter-development and physical-validation program for Ti-6Al-4V lattice coupons. Its permitted use is limited to internal Axi Sovereign research planning, evidence collection, qualified engineering review, and preparation of a separately authorized package for an independent prototype or test organization.

The package must not be used to run a machine, select production parameters, claim that a coupon withstands 15,000 PSI, make a customer or licensing representation, disclose Dynamic Root substance, or imply Siemens participation or approval.

## 3. Evidence classification

| Evidence item | Current state | Package treatment |
|---|---|---|
| Chairman-approved LPBF objective | Persisted in Boardroom session 30001 | Approved internal direction; not technical validation |
| Four specialist responses | Persisted and attributed; generated in the observed Hive run | Internal engineering working material |
| SIGMA synthesis | Persisted and attributed; generated in the observed Hive run | Internal synthesis; not independent review |
| Opportunity, sprint, and run hashes | Persisted | Identity and chain-of-custody anchors only |
| 15,000 PSI threshold | Owner-supplied assertion and test target | Unverified requirement pending definition and evidence |
| Dynamic Root geometry | Not present in this package | Restricted metadata placeholder only |
| Historical FEA package | Not present | Unresolved blocker |
| Exact lattice CAD and units | Not present | Unresolved blocker |
| LPBF machine and firmware profile | Not present | Unresolved blocker |
| Ti-6Al-4V powder lot and reuse history | Not present | Unresolved blocker |
| Machine-specific parameter set or G-code | Not present | Prohibited from generation or approval at this stage |
| Physical-test evidence | Not present | Unresolved blocker |
| Patent/counsel review | Not attached | Required before external licensing representation |

## 4. Technical article definition

The proposed article is a **Ti-6Al-4V lattice coupon** intended for controlled LPBF process development and later mechanical correlation. The exact topology, unit-cell definition, dimensions, density, build orientation, interfaces, and Dynamic Root-derived geometry are intentionally absent. They must enter through a restricted, checksum-linked artifact process after recovery and authorization.

The 15,000 PSI value is a test target only. Before any protocol is issued, the responsible engineer must define whether it represents applied pressure, nominal compressive stress based on envelope area, effective lattice stress, local strut stress, yield onset, proof stress, ultimate failure, or another measurable criterion.

## 5. LPBF parameter-development matrix

The engineering team shall populate the matrix only after the exact machine, material, and geometry inputs are available. Entries are controlled variables or evidence fields, not recommended values.

| Parameter family | Required fields | Evidence or decision gate |
|---|---|---|
| Machine identity | Manufacturer, model, serial/configuration, build volume, laser type, firmware | Verified machine profile |
| Powder | Alloy specification, supplier, lot, particle-size distribution, morphology, chemistry, flowability, apparent density, reuse count, storage history | Verified material profile and certificates |
| Layering | Candidate layer thickness, recoater type/speed, powder-bed preparation | Machine and geometry compatibility review |
| Laser exposure | Candidate power, scan speed, spot size, focal offset | Coupon development only; no production recipe |
| Hatch and contour | Hatch spacing, contour strategy, border count, contour offset, upskin/downskin treatment | Geometry-specific review |
| Scan strategy | Island/stripe/vector strategy, rotation, ordering, skywriting, remelt if any | Thermal-distortion and defect-control rationale |
| Atmosphere | Inert gas type, flow strategy, oxygen threshold, chamber pressure | Machine safety and material-quality requirements |
| Thermal controls | Plate material, preheat, inter-layer timing, thermal monitoring, cooldown | Thermal history and distortion plan |
| Orientation and support | Coupon orientation, overhangs, support topology, heat paths, removal method | Manufacturability and metrology review |
| Monitoring | Melt-pool, optical, thermal, oxygen, recoater, and machine-log channels | Data retention and anomaly criteria |
| Post-processing | Stress relief, heat treatment, HIP decision, support removal, surface finishing | Procedure-specific approval |
| Inspection | Dimensional, mass/density, surface, CT/metallography, defect and microstructure criteria | Qualified inspection plan |

### Parameter-development stages

1. **Input qualification:** verify machine, powder, geometry, units, revision, and intended test metric.
2. **Baseline coupon stage:** select an authorized machine baseline and record every process variable and log channel.
3. **Screening stage:** use a bounded design-of-experiments plan to vary only approved factors and retain traceability to each coupon.
4. **Down-selection stage:** evaluate density, dimensional fidelity, surface condition, defects, microstructure, and repeatability before mechanical testing.
5. **Confirmation stage:** repeat the selected candidate window across defined coupons and build positions.
6. **Release decision:** a qualified reviewer records whether the candidate window may proceed to an independent prototype package. No automatic release is permitted.

## 6. Physical stress-test protocol framework

### 6.1 Required definition

Before testing, record the coupon geometry revision, dimensional metrology, net/effective area convention, build orientation, surface condition, thermal treatment, powder lot, machine/build record, and the exact meaning of the 15,000 PSI target.

### 6.2 Fixture and instrumentation

The protocol shall identify the test-frame or pressure-system manufacturer/model, calibrated load or pressure range, platen or pressure-fixture geometry, alignment method, displacement measurement, strain measurement if used, data-acquisition rate, environmental conditions, calibration references, and operator/organization.

### 6.3 Loading sequence

The qualified test engineer shall define seating or preload, controlled loading rate, hold points, unload/reload cycles if applicable, termination limits, emergency stop conditions, and the observation method for first damage, yielding, buckling, crushing, leakage, or ultimate failure. This package does not prescribe executable values.

### 6.4 Acceptance logic

Acceptance must be determined before test execution and must state:

| Acceptance element | Required definition |
|---|---|
| Target metric | Exact pressure/stress/load definition and calculation area |
| Success criterion | Measurable threshold and permitted deformation/damage state |
| Failure criterion | Yield, instability, fracture, crushing, leakage, displacement limit, or another defined event |
| Replication | Number of specimens, build locations, lots, and repeat rules |
| Uncertainty | Load/pressure, dimensional, alignment, material, and data-processing uncertainty |
| Exclusions | Invalid test, fixture failure, sensor failure, manufacturing anomaly, or protocol deviation |
| Review | Qualified-human reviewer, disposition, caveats, and correlation limits |

## 7. Simulation correlation framework

Historical or future FEA may be correlated only when the exact model is available with solver name/version, model name/version/revision, geometry hash, material-property source, element formulation, mesh and convergence record, contacts, boundary conditions, loads, nonlinear options, failure criteria, outputs, uncertainty statement, and validation reference.

The correlation plan shall compare predicted and measured stiffness, displacement, strain where instrumented, load at defined events, failure location/mode, and uncertainty bounds. A matching hash proves the identity of the analyzed file; it does not prove that the model is correct.

## 8. Deliverable structure

| Deliverable | Required state before prototype-package consideration |
|---|---|
| Restricted geometry package | Verified Vault artifact with revision, units, and checksum; Dynamic Root substance remains access-controlled |
| Material profile | Verified powder and material evidence linked to lot and reuse state |
| Machine profile | Verified machine, firmware, build configuration, and safety envelope |
| Parameter-development plan | Qualified engineering draft with controlled candidate variables |
| Coupon build record | External executor receipt, machine logs, parameter manifest, deviations, and checksums |
| Inspection package | Dimensional, density, defect, surface, and microstructure evidence |
| Physical-test protocol | Qualified test plan with acceptance, uncertainty, and stop conditions |
| Test evidence | Third-party attributed raw data, report, calibration, deviations, and review disposition |
| Simulation package | Reproducible model/run record with correlation analysis if used |
| Counsel/IP review | Named review reference defining permissible external statements and use |

## 9. Current blockers and next bounded sprint

The package cannot be frozen or marked package-ready because there is currently no verified and prototype-approved design, specification, drawing, simulation, or test-protocol artifact, and no counsel-review reference. The current Vault contains one pending validation text file unrelated to this technical article.

The next bounded sprint is to recover and intake the exact lattice CAD/units and historical FEA package; identify the intended LPBF machine and Ti-6Al-4V powder lot; define the 15,000 PSI metric; and obtain qualified review of the parameter-development and physical-test protocols. Each artifact must be ingested, checksum-linked, reviewed, and classified before it can replace a blocker.

## 10. Review and release gates

| Gate | Current disposition |
|---|---|
| Internal package drafting | Complete for version 0.1 |
| Source-opportunity linkage | Required in application record |
| Document identity review | Required after Vault ingestion |
| Technical content approval | Not granted |
| Counsel review | Not recorded |
| Immutable approved-artifact manifest | Must remain open |
| Prototype release | Not authorized |
| External delivery | Not authorized |
| Commercial license | Not authorized |

Any change to an eventual frozen artifact set requires a superseding package version. No delivery, prototype engagement, or external representation may be recorded until the existing application gates are satisfied.
