# Work order 150001 — bounded missing-evidence closure plan

**Purpose:** Close the evidence gaps identified in the verified ledger for the 15,000-psi lattice sprint, AMIL, and QRLS.
**Mode:** Preparation and controlled evidence intake only.
**Not authorized by this plan:** geometry repair, fabrication, external disclosure, production release, patent-portal activity, payment, legal filing, or non-provisional submission.

## Closure sequence

### 1. Freeze the evidence baseline

Preserve the existing source-text exports, STL identity record, reviewer reports, materials package, and patent docket package as the starting baseline. Record the current hashes and package paths in a single intake manifest. Do not overwrite or “clean up” historical artifacts.

**Acceptance test:** Every baseline item has an owner, source path, byte/hash identifier where available, date, and classification as fact, source claim, prior measurement, or open issue.

**Stop condition:** Any mismatch in a baseline hash or source identifier pauses the plan for reconciliation.

### 2. Recover one authoritative source-to-STL binding

Obtain one contemporaneous CAD model, generator source snapshot, notebook, or signed export package that purports to produce the measured binary STL. Require the exact revision or commit, execution environment, complete invocation parameters, units, coordinate convention, topology definition, wall/strut definition, density target, trimming/closure rules, tessellation settings, and conversion history.

Bind the recovered inputs to the existing STL SHA-256 `5c0d2f6e…dec1` through a reproducible generation or export receipt. Preserve the original STL unchanged.

**Acceptance test:** An independent reviewer can reproduce the claimed source-to-output identity or records a specific reproducibility failure.

**Stop condition:** Do not repair, regenerate, reinterpret wall versus strut, or claim lineage if the binding cannot be reproduced.

### 3. Adopt a new design baseline only if the historical one cannot be recovered

If the original producer cannot be established, create a separately named new-design work package. Mark it as new work, not recovered history. Obtain an owner-approved design requirements record covering topology, units, envelope, cell period, wall or strut definition, relative density, tolerances, and intended load case.

Have the Lattice Engineer and Archimedes review the proposed baseline independently. Preserve disagreements rather than merging them into a single unsupported conclusion.

**Acceptance test:** The baseline has a unique revision, signed source packet, explicit assumptions, and independent review dispositions.

**Stop condition:** No repair or re-export is treated as the original design.

### 4. Close the material and process chain

For the selected design revision, collect the alloy specification, supplier and lot, powder or stock history, certificates, chemistry and particle-size records, reuse/handling history, machine identity, build parameters, atmosphere, orientation, supports, layer data, post-processing, heat treatment or HIP records, and inspection plan.

Map every record to the design revision and intended specimen or build. Separate planned parameters from executed parameters and measured results.

**Acceptance test:** A reviewer can trace material and process records from source revision through a uniquely identified build or specimen.

**Stop condition:** No production-readiness or repeatability claim without executed records and measurement evidence.

### 5. Close the analytical evidence gate

Define the load case and acceptance criteria before running analysis. Record solver and version, material model and source, geometry revision, mesh, convergence study, boundary conditions, contacts, constraints, imperfection assumptions, outputs, and independent review.

Treat 15,000 psi as a target requirement until analysis and physical evidence support it. Do not convert the historical proposed safety factor into a result.

**Acceptance test:** An independent reviewer can rerun or inspect the analysis from the controlled inputs and obtain the recorded result within a stated tolerance.

**Stop condition:** Missing model inputs, nonconvergence, unreviewed assumptions, or unsupported material properties block a performance claim.

### 6. Plan and execute physical validation under a separate authorization

Before fabrication, approve a specimen and fixture plan, calibrated measurement method, loading protocol, environmental conditions, sample count, defect/porosity inspection, failure criteria, data-record format, and independent review assignment.

Record raw measurements, uncertainty, specimen identity, material lot, build history, and disposition. Keep physical validation separate from simulation and design intent.

**Acceptance test:** The test report links every result to the controlled design, material, process, specimen, fixture, and measurement records.

**Stop condition:** No qualification or manufacturing-release statement from simulation alone or from an uncalibrated demonstration.

### 7. Close the QRLS and AMIL docket evidence

Obtain the later official records for both provisional applications: responses to the missing-parts notices, submission acknowledgments, accepted cover sheet or ADS, corrected inventor/applicant data, fee and entity-status records, extension evidence if any, and subsequent correspondence or disposition.

Use the existing formal Filing Receipts and notices as the starting records. Do not request duplicate copies unless a later corrected or replacement record exists. Do not calculate or declare a legal deadline from the conditional anniversary markers.

**Acceptance test:** A registered patent practitioner reconciles the current docket, response periods, fee status, inventorship, ownership, priority/benefit, and available non-provisional path.

**Stop condition:** No portal submission, payment, external communication, or filing by this work order.

### 8. Assemble the qualified review packet

Create one versioned packet containing the source-to-output manifest, design baseline, material/process chain, analysis package, physical-validation plan or results, patent docket reconciliation, discrepancy log, and reviewer decisions. Label each item as verified, claimed, assumed, or unresolved.

Route the engineering packet to the Lattice Engineer, Archimedes, and quality/metrology reviewers. Route legal and docket questions to the owner-selected registered patent practitioner.

**Acceptance test:** Every prior ledger gap has either a cited closure artifact, a documented failure with next action, or an explicit owner decision to defer it.

### 9. Decide the next gate

The sprint may advance to a new engineering phase only after the source/design, material/process, analysis, and review gates are closed. A patent-preparation package may advance only after the practitioner reconciles the QRLS/AMIL records and confirms the filing strategy. Any non-provisional filing remains a separate, explicit, human-authorized legal action.

## Required closure outputs

1. Controlled source-to-STL provenance packet.
2. Adopted design-baseline record or a documented new-design decision.
3. Material, process, and inspection traceability package.
4. Reproducible FEA package with independent review.
5. Approved physical-validation plan and, later, raw test evidence.
6. QRLS and AMIL docket reconciliation packet.
7. Integrated discrepancy and decision log.
8. Practitioner-reviewed non-provisional preparation packet, if the owner separately authorizes that preparation.

## Current status

The existing evidence remains unchanged. No step above has been executed by this plan. The smallest immediate action is Step 1, followed by recovery of one source-to-STL binding under Step 2.
