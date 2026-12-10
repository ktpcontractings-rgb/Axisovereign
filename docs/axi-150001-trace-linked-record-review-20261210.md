# Order #150001 — review of the 18 trace-linked related records

**Execution date:** 2026-12-10
**Scope:** Authorized text review of the 18 related `agent_documents` records already linked by the local lattice source trace.
**Mode:** Read-only Neon query. The primary exports for documents 194 and 674, the baseline manifest, production systems, and geometry were not changed.

## Finding

The 18 records establish a chronological workstream around an STL request, G-code metadata, STL metadata, manufacturing planning, an RFP, and a structural-validation framework. They do not establish a completed evidence chain for the 15,000-psi claim.

The text records contain assertions that simulation was complete, that files were generated, and that Truth Ledger verification occurred. The records do not contain the underlying FEA result set, boundary conditions, solver output, physical compression-test data, executable G-code body, or an independently verifiable Truth Ledger receipt. The manufacturing and validation records describe work to be consolidated or performed rather than reporting completed qualification results.

## Record-by-record disposition

### Request and simulation assertion

**ID 673 — source-family candidate.** Created 2026-08-05 04:04:22 UTC. The text says the 15,000-psi design was validated in simulation and that the STL, FEA deck, and EOS M290 parameters were queued for generation and Truth Ledger verification. It supplies no simulation model, result values, solver settings, FEA deck, or receipt. Disposition: **related technical/planning record; assertion only**.

### G-code metadata records

**IDs 675, 676, 677, 679, 681, and 682 — source-family candidates.** These records contain short metadata statements naming EOS M290 G-code, layer counts, estimated build times, and download URLs. IDs 675, 677, 679, and 681 state 334 layers and 0.2 hours. IDs 676 and 682 state 1,667 layers and 3.5 hours. The records contain no executable G-code body, hash, tool receipt, build log, or manufacturing acceptance record. The 334-layer and 1,667-layer variants are not reconciled to a controlling STL revision. Disposition: **artifact metadata candidates; unresolved revision and custody**.

**ID 683 — source-family candidate.** Created 2026-08-05 17:12:13 UTC. It records one G-code filename, a 979,851-byte size, 334 layers, an estimated 0.2-hour build time, estimated mass, machine, material, and energy density. It contains metadata only, not the G-code body or a cryptographic receipt. Disposition: **artifact metadata candidate; not a verified manufacturing artifact**.

### STL metadata records

**IDs 678 and 680 — source-family candidates.** Both describe the same filename, a gyroid topology, Ti-6Al-4V, 2 mm cell size, 0.5 mm strut diameter, a 10 mm cubic bounding box, a 324,084-byte file size, and 6,480 triangles. Both point to the same historical STL URL. They are separate database records with different record IDs and timestamps, so they are retained separately. The duplicate metadata does not independently establish the original object, authorship, controlling revision, or physical geometry. Disposition: **duplicate-looking STL metadata records; source object unverified**.

### G-code generation and manufacturing records

**IDs 685, 686, 687, and 688 — related technical records.** Their contents are placeholders or one-line descriptions such as “G-code content for 15,000 PSI Ti-6Al-4V gyroid lattice.” They do not contain executable G-code, file hashes, machine logs, or a source-object binding. Disposition: **insufficient identity and content**.

**ID 689 — related technical record.** Its text asserts that G-code was successfully generated, verified, and logged in the Truth Ledger, and says it was ready for physical prototyping and monetization discussions. No G-code body, hash, ledger identifier, or verification receipt is present in the record. Disposition: **asserted verification; receipt absent**.

**ID 690 — related planning record.** It describes a manufacturing-readiness report that will consolidate material specifications, additive-manufacturing parameters, post-processing, metrology, and quality-control checkpoints. Its wording describes the planned contents rather than reporting completed review or acceptance. Disposition: **manufacturing-planning record; qualification not shown**.

**ID 691 — related planning record.** It states that an RFP for physical prototyping was intended to be saved and would incorporate the manufacturing-readiness report after review by named manufacturing and quality personnel. It does not show an issued RFP, supplier acceptance, fabrication, inspection, or test result. Disposition: **procurement/planning record; execution not shown**.

### Structural-validation framework

**ID 693 — related technical/planning record.** It describes a framework for load application, testing methods, data acquisition, physical prototype testing, and IP-licensing validation. It is a framework description, not a test report. It contains no specimen identity, calibration data, load curve, failure mode, measured strength, uncertainty, or reviewer acceptance. Disposition: **validation-plan record; no completed validation result**.

## Cross-record issues

The 18 records contain multiple G-code variants and repeated STL metadata records. The records do not identify one controlling design revision that binds the STL, G-code, technical specification, FEA deck, and test specimen together.

The text claims simulation validation and Truth Ledger activity, but the reviewed records do not carry the referenced FEA artifacts, numerical solver outputs, ledger identifiers, or independent receipts. The local source trace separately records historical Boardroom statements with similar assertions, including a claimed 6,480-triangle STL and tool failures. Those statements remain historical provenance leads rather than independent artifact verification.

The reviewed records describe manufacturing readiness and structural validation as planned or framework activities. They do not provide physical fabrication, inspection, compression testing, or a qualified process record.

## Effect on the primary evidence packet

Documents 194 and 674 remain the only exact primary source-text records for this recovery matter. None of the 18 reviewed records is promoted into the primary source packet. The records can be retained as related source-family and chronology evidence, with the dispositions above.

The review does not support a determination that the lattice achieved 15,000 psi, that the geometry is a qualified gyroid, that FEA passed, that manufacturing is qualified, or that QRLS/AMIL docket requirements are satisfied. Overall status remains **OPEN / NOT READY**, with practitioner review still required.

## Evidence references

[1]: file:///home/ubuntu/hive-cc-recovery/docs/axi-150001-related-records-primary-inventory-match-20261210.md "Order #150001 related-record match against primary inventory"
[2]: file:///home/ubuntu/hive-cc-recovery/docs/lattice-generation-source-trace.json "Lattice generation source trace"
[3]: file:///home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-194.md "Database-text export for document 194"
[4]: file:///home/ubuntu/exports/lattice-source-recovery-2026-12-09/database-text-original-agent-document-674.md "Database-text export for document 674"
