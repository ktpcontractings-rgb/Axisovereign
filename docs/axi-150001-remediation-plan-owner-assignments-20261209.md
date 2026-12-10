# Order #150001 — remediation plan and owner assignments

**Purpose:** Close the eight substantive gates that remain open in the practitioner checklist for the lattice technical evidence and QRLS/AMIL docket reconciliation.

**Status:** Planning document only. No work has been assigned or started by this plan. No filing, portal access, payment, external communication, fabrication, geometry repair, production change, or checkpoint change is authorized.

## Ownership model

**Ted Pridemore, owner and final approver:** Approves source-access scope, design-baseline decisions, disclosure boundaries, practitioner engagement, external actions, and any filing authorization.

**SIGMA, program coordinator:** Maintains the gate register, dependency order, decision log, evidence inventory, and cross-team handoffs. SIGMA may coordinate internal preparation but may not make legal determinations or silently approve unresolved evidence.

**Archimedes, provenance and evidence custodian:** Maintains source identity, hashes, custody receipts, record lineage, evidence classifications, and discrepancy preservation. Archimedes does not certify inventorship, ownership, patentability, or engineering qualification.

**Dr. Kael Struthers, Lattice Engineer:** Owns topology, geometry, source-to-STL lineage, design-baseline reconciliation, and technical lattice review. His role does not replace independent engineering or legal review.

**Dr. Precision Okafor, quality and metrology reviewer:** Owns measurement plans, test-method traceability, uncertainty, inspection evidence, and independent quality review.

**Dr. Aris Thorne, process-development reviewer:** Owns material/process traceability, build records, process controls, and manufacturing evidence when authoritative records are supplied. He may not invent process results or certify production readiness.

**Owner-selected registered patent practitioner:** Owns legal analysis, claim strategy, disclosure sufficiency, new-matter analysis, inventorship, ownership, priority, benefit, docket consequences, and filing readiness. This role cannot be replaced by an AI agent.

**Sarah Mitchell or other owner-authorized IP/provenance reviewer:** Supports assignment, chain-of-title, confidentiality, and disclosure-rights reconciliation when explicitly engaged by the owner.

## Gate 1 — exact source identity and checksum

**Primary owner:** Archimedes.
**Supporting owner:** SIGMA.
**Required action:** Retrieve only the exact text exports for documents 194 and 674 through an authorized read-only source path. Preserve raw bytes, confirm document IDs, verify UTF-8 where applicable, record byte counts, compute two independent SHA-256 digests, and create one receipt per document.

**Acceptance criteria:** Document 194 matches 3,788 bytes and digest `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9`. Document 674 matches 1,376 bytes and digest `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e`. Both receipts distinguish database-text export from original stored object.

**Dependency:** Owner approval of the existing narrow recovery request.
**Stop condition:** Any denial, ambiguous identity, byte mismatch, normalization, or digest mismatch quarantines the result and leaves the gate OPEN.

## Gate 2 — source classification and disclosure provenance

**Primary owner:** Archimedes.
**Supporting owners:** SIGMA; owner-selected patent practitioner.
**Required action:** Build a practitioner-controlled source packet with stable passage IDs, exact locations, source dates, document digests, and source classes. Separate original disclosure, later owner brief, drawing rule, drafting convention, and unresolved source gap.

**Acceptance criteria:** Every passage used in drafting has a stable ID, exact source bytes, source class, and provenance. Later briefs are not used as proof of original disclosure. Missing original objects and denied records are explicitly identified.

**Dependency:** Gate 1 PASS.
**Stop condition:** No passage enters the filing-source set if its source class or exact location is ambiguous.

## Gate 3 — invention separation and filing history

**Primary owner:** Owner-selected registered patent practitioner.
**Supporting owners:** Archimedes; Sarah Mitchell or another owner-authorized IP/provenance reviewer; SIGMA.
**Required action:** Separate the lattice, QRLS, and AMIL disclosure maps. Reconcile QRLS application 64/077,578 and AMIL application 64/077,647, including filing receipts, missing-parts notices, responses, acknowledgments, cover-sheet/ADS corrections, fee/entity status, extensions, correspondence, inventorship, ownership, and priority/benefit records.

**Acceptance criteria:** The practitioner issues a written docket determination for each application and states whether the provisional can support the intended benefit claim. The practitioner classifies the March target as an internal target or legally operative date.

**Dependency:** Access to the supplied docket package and any later owner-supplied records.
**Stop condition:** No claim of current active status, cure, priority, benefit, or filing readiness without practitioner confirmation.

## Gate 4 — disclosure and claim support

**Primary owner:** Owner-selected registered patent practitioner.
**Supporting owners:** Dr. Kael Struthers; Archimedes; SIGMA.
**Required action:** Build a claim-support matrix mapping every proposed claim element to document 194, document 674, a later authorized record, or a newly generated and tested result. Mark express disclosure, necessary implication, partial support, later-brief-only, assumption, or absence.

**Acceptance criteria:** Every proposed claim element has a cited passage or an explicit open disposition. The June 0.25-mm wall and August 0.5-mm strut statements remain separate unless a controlled technical definition resolves them. New matter, inventorship, ownership, and priority consequences are recorded.

**Dependency:** Gates 1–3 and a defined claim scope.
**Stop condition:** No unsupported target, placeholder, filename, checksum, or reviewer assertion is converted into claim support.

## Gate 5 — lattice technical support

**Primary owner:** Dr. Kael Struthers.
**Supporting owners:** Archimedes; Dr. Precision Okafor; SIGMA.
**Required action:** Recover or explicitly recreate a controlled design baseline. Identify CAD or generator revision, parameters, units, coordinate system, topology, wall/strut definition, envelope, period, density, tolerances, closure rules, environment, conversion history, and source-to-output receipt.

If historical lineage cannot be recovered, create a new-design record with a new identity and owner-approved assumptions. Do not label the new design as the recovered STL.

**Acceptance criteria:** A reviewer can trace one controlled source revision to one uniquely identified output. The prior STL’s open/non-watertight findings are dispositioned without silent repair. Any new geometry receives a new artifact ID and hash.

**Dependency:** Gate 1 and owner decision on recovered versus new design.
**Stop condition:** No repair, re-export, topology claim, or historical lineage claim without a controlled baseline.

## Gate 6 — material, analysis, and enablement

**Primary owner:** Dr. Aris Thorne for process evidence; Dr. Precision Okafor for quality and measurement evidence.
**Supporting owners:** Dr. Kael Struthers; Archimedes; owner-selected patent practitioner.
**Required action:** Assemble material certificates, lot and powder/stock history, machine/build records, atmosphere, orientation, supports, layer data, post-processing, inspection records, material models, solver inputs, mesh/convergence results, load cases, physical specimens, calibrated fixtures, raw measurements, and uncertainty.

Separate target values, proposed examples, analysis results, physical results, and production qualification. Do not infer a 15,000-psi result from the historical target or proposed safety factor.

**Acceptance criteria:** The analysis and any physical result are reproducible or independently reviewable and trace to the controlled design, material, process, specimen, fixture, and measurement records.

**Dependency:** Gate 5 PASS for the selected design revision.
**Stop condition:** Missing inputs, nonconvergence, unsupported material properties, or uncalibrated measurements block enablement or performance claims.

## Gate 7 — specification, claims, and drawings

**Primary owner:** Owner-selected registered patent practitioner for the application text and claims.
**Supporting owners:** Patent-illustration specialist for bounded vector drawings; Dr. Kael Struthers for technical figure meaning; Archimedes for provenance; independent reviewer for discrepancy review.

**Required action:** Produce a versioned specification, claims, examples, figure list, reference-number registry, and source-bound drawing package. Distinguish recovered historical material from new technical work. Bind each figure and discrepancy log to the exact source, scene, revision, and hash.

**Acceptance criteria:** The practitioner confirms written-description and enablement support. Figures are consistent with the text and claims. New figures do not represent the historical STL as controlled output without lineage evidence. A separate reviewer records unresolved discrepancies.

**Dependency:** Gates 1–6 and a defined filing scope.
**Stop condition:** No final claim or drawing package is labeled filing-ready without practitioner review.

## Gate 8 — practitioner determinations

**Primary owner:** Owner-selected registered patent practitioner.
**Supporting owners:** Ted Pridemore; Archimedes; SIGMA; technical reviewers.
**Required action:** Obtain written determinations on disclosure sufficiency, enablement, novelty and non-obviousness strategy, written description, new matter, inventorship, ownership, assignment, priority, benefit, notice consequences, operative response periods, March target status, and non-provisional readiness.

**Acceptance criteria:** The practitioner signs the completed checklist with a disposition of READY, READY WITH CONDITIONS, NOT READY, or INCONCLUSIVE and identifies every remaining issue. The owner separately approves any external filing action.

**Dependency:** Gates 1–7 and complete docket reconciliation.
**Stop condition:** AI review, checksum success, internal agent acceptance, or a historical source record cannot substitute for the practitioner determination.

## Execution order and review cadence

Work should proceed in dependency order: Gate 1, Gate 2, Gate 3, Gate 5, Gate 6, Gate 4, Gate 7, and Gate 8. Gate 4 may begin with a preliminary matrix after Gate 2, but it cannot close until the source, docket, and technical baselines are stable.

SIGMA should maintain one status register with the gate owner, evidence received, open questions, last review date, and next action. Each owner should report only completed evidence-backed work. A failed or contradictory artifact should be preserved as a failure record rather than removed or replaced.

## Owner approval points

Ted’s explicit approval is required before any source-system retrieval beyond the two specified text exports, any new design baseline, any external disclosure, any physical fabrication or testing commitment, any portal access, any payment, any external communication, or any patent filing.

The registered patent practitioner’s written approval is required before any claim is treated as filing-ready or any non-provisional application is submitted.

## Current status

All eight substantive gates remain OPEN at the start of this plan. This document assigns responsibility; it does not represent that any owner has accepted an assignment or that any gate has advanced.
