# Formal practitioner review checklist — documents 194 and 674

**Matter:** Order #150001 — 15,000-psi lattice sprint with related AMIL and QRLS work
**Checklist date:** 2026-12-09
**Prepared for:** Owner-selected registered patent practitioner
**Prepared by:** Manus AI, preparation support only

## Use and status boundary

This checklist is a review aid. It is not a legal opinion, patentability opinion, claim-drafting instruction, filing authorization, or substitute for a registered patent practitioner. A bounded preparation recovery has now produced local database-text exports for documents 194 and 674, and both match the expected byte counts and SHA-256 values under the recorded protocol. The practitioner must review the receipt and source packet before treating them as controlled filing inputs; the exports remain database-text records, not recovered original stored file objects.

Complete one signed review record for each document and one combined record for the proposed application package. Mark every item **PASS**, **FAIL**, **OPEN**, or **NOT APPLICABLE**. Attach the evidence identifier or explain the reason for the disposition.

## Review control block

- Practitioner name and registration: ______________________________
- Firm or organization: ___________________________________________
- Review date and time zone: ______________________________________
- Matter or docket number: _________________________________________
- Document under review: 194 / 674 / combined package
- Source packet revision: __________________________________________
- Claim-set revision: ______________________________________________
- Drawing-set revision: ____________________________________________
- Reviewer signature: ______________________________________________

## Gate 1 — exact source identity and checksum

### Document 194

- [ ] The source response identifies original agent document **194**, not only a title, filename, Vault row, or memory row.
- [ ] The response is classified as an exact database-text export or as an original stored file object.
- [ ] Vault reference **3150001** and memory reference **30235** are recorded where available.
- [ ] The recorded source date, 2026-06-24, is preserved.
- [ ] Raw response bytes were captured before decoding, trimming, parsing, or serialization.
- [ ] The captured bytes were not given an added header or newline.
- [ ] The captured bytes were not line-ending-normalized or converted through Markdown/JSON serialization.
- [ ] UTF-8 decoding succeeds, if the source contract identifies the record as UTF-8.
- [ ] Captured byte count equals **3,788**.
- [ ] First SHA-256 computation equals `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9`.
- [ ] Independent second SHA-256 computation produces the same digest.
- [ ] The digest matches the expected manifest digest exactly across all 64 hexadecimal characters.
- [ ] A private immutable copy and a retrieval receipt are preserved.
- [ ] The receipt states whether the original object was retrieved. A text-export match is not labeled original-object recovery.

**Document 194 gate result:** PASS / FAIL / OPEN
**Evidence references:** ______________________________________________________

### Document 674

- [ ] The source response identifies original agent document **674**, not only a title, filename, Vault row, or memory row.
- [ ] The response is classified as an exact database-text export or as an original stored file object.
- [ ] Vault reference **3150002** and memory reference **30713** are recorded where available.
- [ ] The recorded source date, 2026-08-05, is preserved.
- [ ] Raw response bytes were captured before decoding, trimming, parsing, or serialization.
- [ ] The captured bytes were not given an added header or newline.
- [ ] The captured bytes were not line-ending-normalized or converted through Markdown/JSON serialization.
- [ ] UTF-8 decoding succeeds, if the source contract identifies the record as UTF-8.
- [ ] Captured byte count equals **1,376**.
- [ ] First SHA-256 computation equals `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e`.
- [ ] Independent second SHA-256 computation produces the same digest.
- [ ] The digest matches the expected manifest digest exactly across all 64 hexadecimal characters.
- [ ] A private immutable copy and a retrieval receipt are preserved.
- [ ] The receipt states whether the original object was retrieved. A text-export match is not labeled original-object recovery.

**Document 674 gate result:** PASS / FAIL / OPEN
**Evidence references:** ______________________________________________________

**Combined source gate:** PASS only if both documents independently pass.
**Combined result:** PASS / FAIL / OPEN

## Gate 2 — source classification and disclosure provenance

- [ ] Each passage has a stable passage ID.
- [ ] Each passage records its document ID, source digest, source date, and exact location.
- [ ] Original-disclosure text is separated from later owner briefs, drawing rules, and drafting conventions.
- [ ] The reviewer has not treated a later owner brief as proof of original disclosure.
- [ ] Database-text recovery is distinguished from recovery of the original stored file object.
- [ ] Any missing original object, denied object, or unavailable attachment is recorded as an evidence limitation.
- [ ] The source packet preserves the original text without silently correcting, completing, or modernizing it.
- [ ] Any editorial correction is recorded separately with its author, date, reason, and source.

**Gate 2 result:** PASS / FAIL / OPEN
**Required corrections or evidence:** __________________________________________

## Gate 3 — invention separation and filing history

- [ ] The practitioner has separated the lattice disclosure from QRLS and AMIL rather than assuming a common inventive concept.
- [ ] QRLS is mapped to application **64/077,578**.
- [ ] AMIL is mapped to application **64/077,647**.
- [ ] The documentary filing dates of 2026-05-29 are confirmed from the formal Filing Receipts and supporting records.
- [ ] The 2026-11-04 QRLS missing-parts notice is included in the docket review.
- [ ] The 2026-11-05 AMIL missing-parts notice is included in the docket review.
- [ ] Later responses and acknowledgments are obtained or their absence is recorded.
- [ ] Accepted cover-sheet/ADS records, inventor/applicant corrections, fee/entity-status records, extension evidence, and subsequent correspondence are reconciled.
- [ ] The practitioner has determined whether each provisional remains usable for the intended benefit claim.
- [ ] Priority, benefit, continuity, and intervening-disclosure issues are separately analyzed.
- [ ] The March target is classified as an internal target or a legally operative deadline based on authoritative docket evidence.

**Gate 3 result:** PASS / FAIL / OPEN
**Practitioner docket determination:** _________________________________________

## Gate 4 — disclosure and claim-support review

For every proposed claim element:

- [ ] The element is mapped to document 194, document 674, a later owner-authorized record, or a newly generated and tested result.
- [ ] The source passage is expressly identified.
- [ ] The support classification is recorded as original-disclosure, later-brief-only, partial, assumed, or absent.
- [ ] The element is not supported only by a title, filename, checksum, or reviewer assertion.
- [ ] Later-added material is identified and reviewed for new matter and priority consequences.
- [ ] Inventorship is reviewed for each substantive contribution.
- [ ] Ownership, assignment, and chain-of-title records are reviewed.
- [ ] Claim language does not convert a target into an achieved result.
- [ ] Claim language does not convert a placeholder into a measured parameter.
- [ ] Unsupported alternatives are either removed, expressly marked as proposed, or supported by new evidence.

**Required claim-support matrix attached:** YES / NO
**Gate 4 result:** PASS / FAIL / OPEN

## Gate 5 — lattice technical support

- [ ] The governing topology is identified as TPMS wall-based, strut-based, or another defined representation.
- [ ] The June 0.25-mm wall statement and August 0.5-mm strut statement are reconciled or kept as separate alternatives.
- [ ] Units and coordinate conventions are explicit.
- [ ] The selected envelope, cell period, feature definition, density, tolerances, and closure rules are controlled.
- [ ] A CAD or generator revision is identified.
- [ ] The execution environment and dependencies are recorded.
- [ ] A reproducible export receipt binds the selected source and parameters to the intended artifact.
- [ ] The measured binary STL is not represented as the output of the recovered placeholder generator without a valid binding.
- [ ] Any new geometry is assigned a new artifact identity and revision.
- [ ] The open/non-watertight prior STL findings are disclosed and dispositioned.

**Gate 5 result:** PASS / FAIL / OPEN
**Technical reviewer:** ______________________________________________________

## Gate 6 — material, analysis, and enablement review

- [ ] Ti-6Al-4V grade, condition, supplier, and lot are identified where claimed.
- [ ] Powder or stock certification and handling history are available where relevant.
- [ ] Machine, process, atmosphere, orientation, supports, layer data, and post-processing are tied to the selected revision.
- [ ] Material properties used in analysis are sourced and appropriate to the stated condition.
- [ ] Solver, version, mesh, convergence, load case, boundary conditions, contacts, and acceptance criteria are recorded.
- [ ] FEA results are reproducible or independently reviewable.
- [ ] Physical validation, if claimed, identifies specimen, fixture, calibration, measurement method, uncertainty, and raw results.
- [ ] The 15,000-psi statement is classified as target, prophetic example, analysis result, or physical result.
- [ ] The proposed safety factor is classified as proposed or demonstrated.
- [ ] No manufacturing qualification or production-readiness statement exceeds the evidence.

**Gate 6 result:** PASS / FAIL / OPEN
**Required technical evidence:** ______________________________________________

## Gate 7 — specification, claims, and drawings

- [ ] The written description identifies each source class and later-added technical contribution.
- [ ] Definitions are consistent across the specification, claims, figures, and examples.
- [ ] Independent claims have documented support and a defensible scope.
- [ ] Dependent claims provide supported fallback positions.
- [ ] Prophetic examples are clearly distinguished from completed experiments.
- [ ] Reference numerals are consistent and supported by a registry.
- [ ] Each figure is tied to the exact source packet and revision.
- [ ] New figures are not labeled as recovered historical outputs without source-to-output evidence.
- [ ] An independent technical reviewer has reviewed the final claim and figure mapping.
- [ ] Any discrepancy log is bound to the exact source, scene, drawing, and revision hashes.

**Gate 7 result:** PASS / FAIL / OPEN

## Gate 8 — practitioner determinations

The following determinations must be made by the registered practitioner, not by the checksum process or AI review:

- [ ] Sufficiency of disclosure and enablement.
- [ ] Novelty and non-obviousness strategy.
- [ ] Written-description and new-matter analysis.
- [ ] Inventorship.
- [ ] Ownership, assignment, and chain of title.
- [ ] Priority and benefit entitlement.
- [ ] Effect of QRLS and AMIL missing-parts notices.
- [ ] Operative response periods and available remedies.
- [ ] Whether any March target is legally operative.
- [ ] Whether the proposed non-provisional package is ready for submission.

**Practitioner determination:** READY / READY WITH CONDITIONS / NOT READY / INCONCLUSIVE
**Written reasons:** _________________________________________________________

## Final release controls

- [ ] All source and technical discrepancies are resolved or listed in a signed open-issues register.
- [ ] No unresolved checksum failure is being used as a filing source.
- [ ] No historical target is presented as a measured performance result.
- [ ] No AI review is represented as practitioner approval or USPTO acceptance.
- [ ] No external release is authorized by this checklist.
- [ ] Filing authorization is obtained separately from the owner after practitioner review.
- [ ] The submitted version, filing receipt, application number, payment record, and later correspondence will be preserved if and only if a separate filing action is authorized and completed through the practitioner-approved route.

**Final checklist status:** PASS / FAIL / OPEN / INCONCLUSIVE
**Practitioner signature:** ____________________________________  **Date:** __________

## Preserved records used to prepare this checklist

- `docs/recovered-gyroid-database-text-manifest.json`
- `docs/lattice-source-comparison-registration.json`
- `docs/lattice-source-recovery-specification-comparison.md`
- `docs/axi-150001-source-validation-checksum-protocol-review-20261209.md`
- `docs/axi-150001-nonprovisional-source-text-integration-outline-20261209.md`
- `/home/ubuntu/exports/axi-patent-official-intake-20261202/PATENT-DOCKET-UPDATE.md`
- `/home/ubuntu/exports/axi-patent-official-intake-20261202/NEXT-DOWNLOADS.md`
