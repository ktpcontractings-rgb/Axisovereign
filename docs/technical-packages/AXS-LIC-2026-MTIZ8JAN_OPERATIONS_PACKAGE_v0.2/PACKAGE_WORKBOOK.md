# Build-to-Test Package Workbook

**Package:** AXS-LIC-2026-MTIZ8JAN  
**Opportunity:** AXS-OPP-2026-MTIY6O4U  
**Workflow:** AXS-BTT-1.0  
**Revision:** v0.2  
**Authoring organization:** Axi Sovereign, LLC  
**Intended use:** Internal evidence-controlled development and preparation for a separately authorized independent prototype build and test program

## 1. Governing boundaries

This workbook controls the transition from owner-supplied technical assertions to attributable engineering evidence. The current **15,000 PSI** value is a test target requiring an explicit definition of pressure/load equivalence, load path, specimen geometry, fixture, failure criterion, measurement uncertainty, and acceptance rule. The historical **22,500 PSI** Boardroom reference recovered from `Document(1).pdf` is a recovery lead only and is not a design allowable or test acceptance criterion.

No section may contain Dynamic Root substance. Use only opaque references, hashes, revision IDs, and custody status. No Siemens participation, external partner approval, patent scope, customer demand, revenue, manufacturing readiness, or physical performance may be represented unless the package includes an attributable source and the responsible reviewer accepts that exact claim.

## 2. Accountable roles

| Role | Minimum responsibility | Required output |
|---|---|---|
| Technical Package Coordinator | Controls package revision, work-item sequence, Vault links, and manifest state | Package index, artifact register, release disposition |
| Lattice Engineering Lead | Owns geometry revision, units, manufacturability questions, and design-input closure | Geometry and revision review |
| Materials Engineering Lead | Owns Ti-6Al-4V powder/material basis and lot traceability | Material qualification basis |
| Additive Manufacturing Process Engineer | Owns machine-specific parameter development, monitoring, supports, and build strategy | Parameter-development plan and reviewed traveler |
| Simulation and Structural Analysis Lead | Owns reproducible model identity, BCs, mesh/convergence, uncertainty, and correlation inputs | Simulation reproducibility record |
| Qualified Manufacturing Reviewer | Performs pre-build readiness review | Signed build-readiness disposition |
| Independent LPBF Fabricator | Executes the bounded build and returns actual logs/evidence | Signed traveler, build report, deviations |
| Independent Metrology/Materials Laboratory | Performs dimensional, CT/NDE, and material-condition inspection | Traceable inspection report |
| Independent Qualified Test Laboratory | Executes the approved physical test using calibrated equipment | Raw data, reduced data, failure record, uncertainty |
| Independent Qualified Technical Reviewer | Correlates simulation and test evidence and limits claims | Technical disposition |
| Axi Sovereign Counsel | Records agreement, permitted-use, confidentiality, IP, and recipient-review references | Counsel-review reference and conditions |

## 3. BTT-01 — Controlled design-input and evidence intake

| Field | Required entry |
|---|---|
| Accountable assignee | Name, organization, role, and date |
| Geometry artifact | Vault ID, SHA-256, filename, native format, revision, declared units, classification |
| Material input | Specification, alloy condition, powder lot or pending-lot state, source, Vault ID/hash |
| Owner-supplied targets | Exact statement, source reference, evidence class, acceptance-definition owner |
| Historical recovery leads | Source file, page/section, claim text, status, required underlying artifact |
| Dynamic Root reference | Opaque ID/hash and custody state only; no geometry or operating substance |
| Conflicts | Inconsistent target, revision, units, material, or prior-result statements |
| Disposition | Accepted for engineering review / revision required / rejected |

**Completion gate:** Every input is identified, checksum-linked, revision controlled, classified, and assigned one evidence class: verified artifact, owner-supplied assertion, historical recovery lead, engineering assumption, or unresolved input.

## 4. BTT-02 — Geometry, revision, and confidential-IP boundary review

Record the exact geometry revision and units; file readability; solid/manifold status; watertightness; self-intersections; minimum feature and wall dimensions; trapped-powder/access risks; support-removal access; orientation assumptions; coupon extraction plan; and any discrepancy between native geometry, STL/3MF, drawings, and simulation meshes.

| Review item | Result/reference | Reviewer disposition |
|---|---|---|
| Native geometry identity and revision |  |  |
| Exported mesh identity and units |  |  |
| Manifold/self-intersection inspection |  |  |
| Minimum wall/strut/pore dimensions |  |  |
| Powder escape and inspection access |  |  |
| Orientation/support assumptions |  |  |
| Dynamic Root metadata-only boundary |  |  |

**Completion gate:** A qualified reviewer accepts the exact revision for parameter development and records all unresolved manufacturability or confidentiality conditions.

## 5. BTT-03 — Ti-6Al-4V powder and material qualification basis

Record powder supplier, product designation, governing specification, certificate identifier, lot/batch, chemistry, particle-size distribution, morphology/flowability data if used, storage condition, exposure history, reuse/sieving history, oxygen/nitrogen/hydrogen limits, build-plate material, stress-relief/HIP assumptions, and material-property source basis.

The package must distinguish **supplier certificate values**, **published allowables**, **owner assertions**, **simulation inputs**, and **coupon test results**. One category may not substitute for another.

**Completion gate:** A qualified materials reviewer accepts the material/powder basis for the named development build and states limitations.

## 6. BTT-04 — LPBF machine qualification and parameter-development plan

Do not enter a generic production recipe. The qualified process engineer must identify the actual machine, serial or controlled identifier, firmware, optics/laser configuration, build volume, calibration status, inert gas, oxygen-control limit, recoater configuration, preheat capability, monitoring systems, and approved safety envelope.

| DOE field | Candidate/controlled entry | Evidence/reference |
|---|---|---|
| Machine and firmware |  |  |
| Powder lot and reuse state |  |  |
| Layer thickness |  |  |
| Laser power |  |  |
| Scan speed |  |  |
| Hatch spacing |  |  |
| Volumetric energy-density calculation and limitations |  |  |
| Contour/core parameters |  |  |
| Scan strategy and rotation |  |  |
| Build orientation/support strategy |  |  |
| Preheat and thermal mitigation |  |  |
| Shielding gas and oxygen limit |  |  |
| In-process monitoring channels |  |  |
| Coupon map and parameter blocks |  |  |
| Stop/deviation rules |  |  |

**Completion gate:** A bounded, machine/material-specific development matrix is approved for coupon work. No setting is classified as production ready by this workbook.

## 7. BTT-05 — Simulation and analytical basis

Record solver, version, model name/revision, geometry and material hashes, analysis type, element formulation, mesh metrics, convergence study, boundary conditions, contact assumptions, imperfections, thermal/residual-stress assumptions, load history, output definitions, acceptance metric, uncertainty, sensitivity studies, and reviewer status.

The 15,000 PSI target must be translated into the exact engineering quantity being applied or compared. State whether it is internal pressure, equivalent compressive stress, nominal fixture pressure, local stress, or another measure. Do not correlate unlike quantities.

**Completion gate:** The analysis is reproducible from identified inputs and carries a qualified review state. It remains simulation evidence, not physical proof.

## 8. BTT-06 — Build-readiness review and controlled traveler

Attach the completed `BUILD_TRAVELER_TEMPLATE.csv`. The pre-build review must confirm design revision, machine, powder lot, calibration, orientation, supports, slicing/post-processing software versions, candidate parameter block, monitoring, inspection plan, acceptance criteria, stop rules, and deviation authority.

**Decision:** `HOLD` / `APPROVED FOR BOUNDED INDEPENDENT PROTOTYPE BUILD`  
**Reviewer:**  
**Reference:**  
**Conditions:**

## 9. BTT-07 — Independent coupon build execution

The independent fabricator completes the traveler with actual values, identifies every substituted or deviated input, attaches machine logs and monitoring outputs, assigns build/coupon IDs, records interruptions/anomalies, and returns the evidence through the controlled intake path. A planned parameter is never copied into the “actual” column without confirmation.

**Completion gate:** Executed traveler, actual machine/material records, logs, build report, deviations, photographs, and custody references are returned and reviewed for completeness.

## 10. BTT-08 — Post-processing, dimensional inspection, and NDE

Record removal method, stress relief/HIP/heat treatment, surface finishing, specimen extraction, dimensional/CT method, equipment and calibration reference, measurement plan, porosity/defect method, surface condition, acceptance criteria, raw-result location, nonconformances, and coupon identity traceability.

**Completion gate:** Inspection results are attributable to build/coupon IDs and calibrated methods, with nonconformances recorded rather than suppressed.

## 11. BTT-09 — Physical stress-test protocol and execution

Attach the completed `PHYSICAL_TEST_DATA_SCHEMA.csv` and approved test procedure. Before test execution, define:

| Required definition | Controlled entry |
|---|---|
| Engineering meaning of the 15,000 PSI target |  |
| Specimen and coupon geometry/revision |  |
| Load path and fixture |  |
| Test mode and governing method/standard |  |
| Instrumentation and calibration references |  |
| Sampling rate and raw-data format |  |
| Preload, ramp, hold, cycle, and termination rules |  |
| Yield/failure criterion |  |
| Acceptance/rejection rule |  |
| Measurement uncertainty method |  |
| Safety and emergency-stop procedure |  |
| Witnesses and chain of custody |  |

**Completion gate:** The independent laboratory returns raw data, reduced data, calibration records, deviations, failure/termination record, uncertainty, and signed report tied to the exact coupon IDs.

## 12. BTT-10 — Simulation correlation and technical disposition

Use `CLAIM_EVIDENCE_MATRIX.csv`. Compare predicted and measured quantities using the same definitions, units, geometry revision, material state, and boundary/load conditions. Record discrepancies, uncertainty bands, failure location/mode, model-updating rationale, and whether another build/test is required.

**Permitted dispositions:** evidence supports the bounded claim; evidence does not support the claim; evidence is inconclusive; revision and retest required. Do not generalize one coupon/build beyond the reviewed evidence population.

## 13. BTT-11 — Counsel review of prototype terms and controlled use

| Counsel record | Required entry |
|---|---|
| Counsel/firm or authorized reviewer reference |  |
| Agreement/document revision reviewed |  |
| Permitted prototype/research use |  |
| Named recipient and organization |  |
| Confidentiality and access scope |  |
| IP/patent representation limits |  |
| Export-control/regulatory questions and disposition |  |
| Remaining conditions |  |

The application records the reference and conditions. It does not determine legal sufficiency, enforceability, execution, or entitlement.

## 14. BTT-12 — Final manifest and controlled-release disposition

The coordinator confirms all required work items are complete, all released artifacts are currently verified, the artifact manifest is frozen, counsel reference is recorded, the technical disposition matches the claims being made, the recipient and permitted use are exact, and the delivery method/receipt will be recorded separately.

| Final decision | Select one |
|---|---|
| Withhold — incomplete or adverse evidence |  |
| Approve for bounded independent prototype use |  |
| Approve for controlled delivery under recorded terms |  |

**Package manifest hash:**  
**Technical disposition reference:**  
**Counsel reference:**  
**Approver role/reference:**  
**Effective and expiration dates:**  
**Restrictions:**

No byte transfer or recipient acceptance is performed by this disposition record.
