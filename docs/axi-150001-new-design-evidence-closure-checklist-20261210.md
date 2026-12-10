# Order #150001 — new-design evidence-closure requirements and verification checklist

**Baseline:** `AXI-150001-NEW-DESIGN-001`
**Revision:** `INTAKE-0.1`
**Checklist date:** 2026-12-10
**Status:** Closure requirements only. No geometry, FEA, fabrication, clinical evaluation, external release, or filing was performed.

## Closure objective

Close the new-design lane only when one controlled design revision is traceable from its definition through its digital artifact, analysis, manufacturing records, and any claimed validation result. The baseline must remain separate from the historical STL and must receive a new identity if it is generated.

A checklist item passes only when the evidence is attached to the baseline ID and revision, has a source or custody reference, identifies its reviewer, and is reproducible or independently reviewable. A title, filename, storage URL, checksum, agent statement, or historical target is not sufficient by itself.

## Disposition key

Mark each item **PASS**, **OPEN**, **FAIL**, or **NOT APPLICABLE**. Use **OPEN** when evidence is absent. Use **FAIL** when supplied evidence contradicts the requirement or the controlled record. Preserve failed or contradictory evidence; do not delete or silently replace it.

## Gate 0 — baseline identity and authorization

- [ ] Baseline ID is exactly `AXI-150001-NEW-DESIGN-001`.
- [ ] Revision is recorded and immutable for the reviewed design package.
- [ ] The source class is recorded as `new-design`.
- [ ] The baseline explicitly states that historical lineage is not claimed.
- [ ] Owner approval for the design scope and intended use is recorded.
- [ ] The responsible technical reviewer and evidence custodian are named.
- [ ] The work order authorizes only the specific activities listed; geometry generation, FEA, fabrication, external release, and filing remain separately controlled.
- [ ] No historical STL or G-code file is copied into the new-design artifact identity without a documented technical and provenance determination.

**Gate 0 result:** ____________________
**Evidence references:** ____________________

## Gate 1 — topology and design definition

- [ ] The topology representation is stated mathematically or in an equivalent reproducible formal definition.
- [ ] The use of the term “gyroid” is tied to that controlled definition rather than to a filename or historical label.
- [ ] The representation is identified as wall-based, strut-based, or another defined representation.
- [ ] The feature convention is used consistently throughout the baseline, analysis, manufacturing record, and drawings.
- [ ] Units are explicit.
- [ ] The coordinate system and origin are explicit.
- [ ] The external envelope and boundary treatment are explicit.
- [ ] The cell period or unit-cell dimensions are explicit.
- [ ] Relative density or porosity is defined and its measurement method is stated.
- [ ] Wall thickness or strut diameter is defined without conflating the historical 0.25-mm wall and 0.5-mm strut descriptions.
- [ ] Tolerances, minimum feature sizes, surface or offset rules, and closure rules are recorded.
- [ ] Any periodic-to-envelope trimming rule is recorded.
- [ ] The design revision is uniquely identified.

**Gate 1 result:** ____________________
**Technical reviewer:** ____________________
**Evidence references:** ____________________

## Gate 2 — source, parameter, and execution manifest

- [ ] The complete parameter manifest is stored with the baseline revision.
- [ ] Every parameter has a name, value or range, unit, source, and rationale.
- [ ] Historical candidate values are labeled as context, not silently selected values.
- [ ] The generator or CAD tool name and exact version are recorded.
- [ ] The source code, CAD file, or immutable source digest is recorded.
- [ ] All dependencies, libraries, plug-ins, and configuration files are recorded.
- [ ] The operating environment, runtime, compiler or interpreter, and relevant hardware are recorded.
- [ ] Randomness, seeds, tolerances, numerical precision, and deterministic settings are recorded where applicable.
- [ ] The execution command or reproducible procedure is preserved.
- [ ] The output directory or artifact manifest is generated from a clean, identified environment.
- [ ] The design record states whether the output is historical, regenerated, or newly created.

**Gate 2 result:** ____________________
**Evidence custodian:** ____________________
**Evidence references:** ____________________

## Gate 3 — digital artifact identity and custody

- [ ] The generated geometry receives a new artifact ID.
- [ ] The artifact ID identifies the baseline ID, revision, artifact type, and creation event.
- [ ] The STL or other geometry artifact has a byte count and SHA-256 digest.
- [ ] The artifact is preserved without silent normalization, repair, or line-ending conversion where byte identity matters.
- [ ] The output format, units convention, and export settings are recorded.
- [ ] The artifact can be independently reopened or parsed.
- [ ] A source-to-output receipt binds the exact source revision and parameter manifest to the artifact hash.
- [ ] Any derived G-code artifact receives its own artifact ID and hash.
- [ ] The G-code parameter record identifies the exact geometry artifact from which it was derived.
- [ ] The G-code body is preserved and independently parseable; metadata alone does not pass this item.
- [ ] Storage location, access classification, custody owner, and retrieval method are recorded.
- [ ] Every copy or transformation has a custody event or transformation record.
- [ ] The artifact is not labeled as the recovered historical STL or historical G-code.

**Gate 3 result:** ____________________
**Artifact reviewer:** ____________________
**Evidence references:** ____________________

## Gate 4 — material and manufacturing process

- [ ] Material grade, condition, supplier, and lot are identified.
- [ ] Powder or stock certificate and handling history are available where relevant.
- [ ] Machine identity, software version, and machine configuration are recorded.
- [ ] Atmosphere, chamber conditions, build orientation, supports, and layer strategy are recorded.
- [ ] Laser power, scan speed, hatch spacing, layer thickness, and other applicable process parameters are complete and unit-labeled.
- [ ] Parameter sources and approval status are recorded.
- [ ] Post-processing, heat treatment, surface finishing, cleaning, and inspection procedures are recorded.
- [ ] The build record identifies the exact baseline revision and artifact hashes.
- [ ] Any process qualification or acceptance criteria are defined before the build.
- [ ] Deviations, failed builds, rework, or discarded specimens are preserved as records.
- [ ] No manufacturing-readiness statement exceeds the supplied process and inspection evidence.

**Gate 4 result:** ____________________
**Process reviewer:** ____________________
**Evidence references:** ____________________

## Gate 5 — analysis and FEA

- [ ] The analysis objective and performance quantity are defined.
- [ ] The 15,000-PSI value is classified as target, prophetic example, analysis result, or physical result.
- [ ] The load case and units are recorded.
- [ ] Boundary conditions, contacts, symmetry assumptions, and constraints are recorded.
- [ ] Material model, condition, properties, and source references are recorded.
- [ ] Solver name and version are recorded.
- [ ] Mesh type, size, quality metrics, refinement strategy, and convergence criteria are recorded.
- [ ] Sensitivity studies or justification for mesh and model choices are recorded.
- [ ] Acceptance criteria are defined before evaluating the result.
- [ ] Stress, strain, deformation, reaction-force, and failure outputs are preserved.
- [ ] The safety factor is classified as proposed or demonstrated.
- [ ] The analysis output hash and source-to-analysis receipt are preserved.
- [ ] An independent reviewer can reproduce or independently inspect the analysis.
- [ ] Any solver failure, nonconvergence, or discarded run is preserved.
- [ ] No analysis result is attributed to the historical STL without a valid source binding.

**Gate 5 result:** ____________________
**Analysis reviewer:** ____________________
**Evidence references:** ____________________

## Gate 6 — physical validation and metrology

- [ ] A physical validation decision is recorded: required, not required, or deferred with rationale.
- [ ] If required, the specimen has a unique ID tied to the baseline and geometry hash.
- [ ] Material lot, build record, orientation, post-processing, and inspection status are tied to the specimen.
- [ ] Fixture identity and calibration status are recorded.
- [ ] Test method, loading rate, environment, boundary conditions, and acceptance criteria are recorded.
- [ ] Measurement equipment and calibration records are preserved.
- [ ] Raw load-displacement or other primary data are preserved.
- [ ] Dimensions, mass, density, surface condition, defects, and metrology results are recorded where applicable.
- [ ] Failure mode and failure location are recorded.
- [ ] Measurement uncertainty and data-reduction method are recorded.
- [ ] Test results are independently reviewed.
- [ ] The result is classified as target, prophetic, analysis, physical, or qualified.
- [ ] No physical result is generalized beyond the tested specimen, process, and conditions without support.

**Gate 6 result:** ____________________
**Quality/metrology reviewer:** ____________________
**Evidence references:** ____________________

## Gate 7 — safety and clinical boundary

- [ ] Intended use is stated as structural, industrial, aerospace, infrastructure, medical, or another defined use.
- [ ] The current baseline does not imply clinical, implant, therapeutic, or patient-safety use absent an owner-approved scope.
- [ ] If biological contact is contemplated, material condition, surface, residues, cleaning, sterilization, packaging, and exposure duration are defined.
- [ ] If clinical use is contemplated, the patient or user population and clinical endpoints are defined.
- [ ] Applicable biological-safety, biocompatibility, risk-management, and clinical-evaluation evidence is identified.
- [ ] Mechanical, fatigue, fracture, wear, corrosion, debris, and misuse risks are assessed where relevant.
- [ ] Clinical or medical statements are supported by a separate evidence class and qualified review.
- [ ] No engineering target is presented as clinical safety or patient benefit.

**Gate 7 result:** ____________________
**Safety/clinical reviewer:** ____________________
**Evidence references:** ____________________

## Gate 8 — source disclosure and claim support

- [ ] Every proposed claim element is mapped to the new baseline, an exact historical source, a later owner-authorized source, or a newly generated and tested result.
- [ ] Each source passage has a stable ID, date, digest, and exact location.
- [ ] Historical disclosure is separated from new-design additions.
- [ ] Target values are not presented as achieved results.
- [ ] Placeholder values are not presented as measured parameters.
- [ ] Later related metadata is not presented as original disclosure without support.
- [ ] New matter is identified for practitioner review.
- [ ] Inventorship is reviewed for each substantive new contribution.
- [ ] Ownership and assignment records are reviewed.
- [ ] Priority and benefit consequences are reviewed.
- [ ] A practitioner-approved claim-support matrix is attached.

**Gate 8 result:** ____________________
**Practitioner reviewer:** ____________________
**Evidence references:** ____________________

## Gate 9 — QRLS and AMIL docket boundary

- [ ] QRLS application 64/077,578 is kept separate from the new-design baseline unless a practitioner establishes a supported relationship.
- [ ] AMIL application 64/077,647 is kept separate from the new-design baseline unless a practitioner establishes a supported relationship.
- [ ] Filing receipts and documentary filing dates are preserved.
- [ ] Missing-parts notices are preserved.
- [ ] Later responses, acknowledgments, accepted corrections, fee/entity records, extensions, and official disposition are obtained or marked unresolved.
- [ ] Current portal status is not inferred from an older snapshot.
- [ ] Priority, continuity, benefit, ownership, and inventorship are not inferred from receipts or notice metadata.
- [ ] A registered practitioner provides the docket determination before any filing reliance.

**Gate 9 result:** ____________________
**Docket/practitioner reviewer:** ____________________
**Evidence references:** ____________________

## Gate 10 — specification, drawings, and release package

- [ ] The written description identifies the new baseline ID and revision.
- [ ] Historical and new-design source classes are labeled.
- [ ] Parameter definitions are consistent across text, claims, figures, and examples.
- [ ] Drawings or figures are tied to exact geometry, scene, revision, and hash.
- [ ] A reference-number registry is complete.
- [ ] New geometry is not labeled as recovered historical output.
- [ ] A discrepancy log is bound to the relevant source and artifact hashes.
- [ ] Technical and practitioner reviews are complete.
- [ ] All open issues are resolved or listed in a signed open-issues register.
- [ ] External release authorization is separately recorded.
- [ ] Filing authorization is separately recorded by the owner after practitioner review.

**Gate 10 result:** ____________________
**Release reviewer:** ____________________
**Evidence references:** ____________________

## Stop conditions

Stop and preserve a failure record if any of the following occurs:

- source identity or baseline identity becomes ambiguous;
- a historical artifact is silently repaired, regenerated, or relabeled;
- a parameter, unit, topology, or revision is changed without a new manifest revision;
- an artifact cannot be tied to a source revision and output hash;
- FEA inputs, convergence, or outputs cannot be reproduced or independently reviewed;
- a physical result lacks specimen, fixture, calibration, raw data, or uncertainty traceability;
- a target, placeholder, checksum, title, or agent assertion is presented as an achieved result;
- a clinical or medical statement is introduced without a separate approved scope and evidence class;
- QRLS or AMIL notice consequences are represented as cured or active without practitioner confirmation; or
- any external filing, payment, disclosure, fabrication, or release is proposed without separate authorization.

## Final acceptance rule

The new-design baseline may be marked **TECHNICALLY CONTROLLED** only when Gates 0–3 pass. It may be marked **ANALYSIS-READY** only when Gates 0–5 pass for the selected scope. It may be marked **VALIDATION-SUPPORTED** only when Gate 6 passes for the claimed result. It may be marked **PRACTITIONER-READY** only after Gates 7–10 and the registered-practitioner determinations pass.

None of those acceptance states is currently achieved. The current baseline remains **PROPOSED / NOT ACCEPTED**, and Order #150001 remains **OPEN / NOT READY**.

## Baseline references

- `docs/axi-150001-new-design-baseline-manifest-20261210.json`
- `docs/axi-150001-controlled-design-baseline-intake-20261210.md`
- `docs/axi-150001-preliminary-claim-support-matrix-20261210.md`
- `docs/axi-150001-practitioner-evidence-index-20261210.md`
- `docs/axi-150001-qrls-amil-docket-reconciliation-20261210.md`
- `docs/axi-150001-practitioner-review-checklist-194-674-20261209.md`
