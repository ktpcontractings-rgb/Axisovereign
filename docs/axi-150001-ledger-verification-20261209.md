# Work order 150001 — evidence-ledger verification

**Verification date:** 2026-12-09
**Method:** Local, read-only cross-check against the preserved project documents and patent-intake package. No external portal was accessed. No work-order state, source bytes, geometry, database, production system, or filing record was changed.

## Result

The ledger is accurate as a source-status document. Its historical claims are supported by the cited records. Its missing-evidence items remain open because the cited records explicitly identify those artifacts as absent, unresolved, or not verified. The verification confirms documentary records; it does not independently qualify the engineering or legal claims.

## Claim verification

### E-01 and E-02 — recovered June and August specification text: VERIFIED

The manifest contains original agent documents 194 and 674 as Vaults 3150001 and 3150002. The recorded byte sizes are 3,788 and 1,376 bytes. Each `computedExportSha256` matches its `originalCurrentDatabaseTextSha256`. The comparison report identifies the June record as an internal-review draft and the August record as a specification with unresolved design and process fields. The ledger’s hash and disposition statements are confirmed by `docs/recovered-gyroid-database-text-manifest.json` and `docs/lattice-source-recovery-specification-comparison.md`.

The associated limitation is also confirmed. Both original stored file objects are recorded as unavailable with HTTP 403. The recovered database text is therefore verified text evidence, not a recovered original file object.

### E-03 — historical 15,000-psi lattice intent: VERIFIED AS HISTORICAL INTENT

The June comparison section records TPMS gyroid intent, Ti-6Al-4V Grade 5 via SLM, nominal 2-mm cells, nominal 0.25-mm wall thickness, a 15,000-psi target, and proposed safety factor 2.0. The same section labels the analysis, optimized STL, and experimental verification as future deliverables. The ledger correctly classifies these as source-provided historical intent rather than test results.

### E-04 and E-05 — measured STL identity and geometry findings: VERIFIED AS PRIOR MEASUREMENT RECORD

The materials package records the binary STL filename, Vault 2730001, 324,084-byte size, SHA-256 beginning `5c0d2f6e` and ending `dec1`, 6,480 triangles, and raw extents of approximately 10.433 × 10.5 × 10.5 coordinate units. It also records 1,476 boundary edges, 360 failed vertex-link checks, 108 edge-connected components, and 42 vertex-connected components. The package labels these as dated prior measurements and states that it did not reparse the source in that package. The ledger’s limitation is accurate.

### E-06 — recovered generator description: VERIFIED

Both preserved reviewer reports describe Vault 3420001’s `generateLatticeSTL` function as emitting simplified ASCII STL grid patches, accepting but not using `wallThickness`, and lacking gyroid/TPMS construction, solidification, and closure logic. Both reports state that no invocation, parameter set, environment record, conversion record, or output-hash binding connects it to the measured binary STL.

### E-07 — source-to-STL lineage and reviewer disposition: VERIFIED

The Lattice Engineer review records `REVISE` and requires the actual generating CAD/model or source, complete parameters, units, topology declaration, executed revision/environment, output-hash binding, and conversion record. The Archimedes review records the same core gap and also distinguishes recovered database text from unavailable original objects. The ledger accurately reports both dispositions and the unresolved controlling revision.

### E-08 — material and process evidence gap: VERIFIED AS OPEN

The materials package records Ti-6Al-4V Grade 5 and SLM as intended material/process statements. It separately lists missing alloy and lot evidence, powder history, machine/build configuration, atmosphere, orientation/supports, layer data, post-processing, and inspection records. The cited records do not contain those artifacts. The ledger correctly leaves this item open.

### E-09 — FEA and pressure-performance evidence gap: VERIFIED AS OPEN

The package states that no linked FEA deck, solver/version, material model, mesh/convergence record, load case, boundary condition, result file, or reviewer-approved acceptance criterion is present. It also states that there is no physical build, fixture, metrology, or pressure/compression test report. The comparison report classifies the 15,000-psi target and the August placeholder safety factor as claims or placeholders, not validation. The ledger’s conclusion is confirmed.

### E-10 — QRLS documentary docket status: VERIFIED

The patent docket identifies application 64/077,578 as Quantum Resonance Lattice Structure and records an explicitly accorded 2026-05-29 filing date with a formal Filing Receipt. It also records a 2026-11-04 missing-parts notice for a missing provisional cover sheet, insufficient basic fee, and unreceived surcharge, with a printed $325 balance. The ledger accurately reports that later cure, accepted response, fee/entity resolution, extension evidence, and current live status are not established in the supplied package.

### E-11 — AMIL documentary docket status: VERIFIED

The docket identifies application 64/077,647 as Adaptive Molecular Interface Layer and records an explicitly accorded 2026-05-29 filing date with a formal Filing Receipt. It also records a 2026-11-05 missing-parts notice for a missing cover sheet/compliant ADS, insufficient basic fee, and unpaid surcharge, with a printed $325 balance. The ledger accurately reports that later cure, accepted response, fee/entity resolution, extension evidence, and current live status are not established in the supplied package.

### E-12 — non-provisional readiness and planning marker: VERIFIED WITH LEGAL LIMITATION

The docket report calculates a conditional twelve-month planning marker of 2027-05-29 for both QRLS and AMIL from the documented filing dates. It expressly says this is not a legal deadline, expiration determination, or assurance of benefit entitlement. The next-downloads list requires later notice responses, acknowledgments, accepted cover-sheet/ADS records, fee/entity records, extension evidence, and subsequent correspondence. The ledger correctly treats non-provisional readiness as an open legal and technical gate.

## Ledger-level assertions

The statement that the source-text hashes match is confirmed by a deterministic check of both manifest records. The statement that sprint 240001 remains active is confirmed by both `sprintBefore` and `sprintAfter` in `docs/lattice-source-comparison-registration.json`. The same registration records `geometryChanged: false` and `externalRelease: false`.

The statement that the evidence does not establish a qualified gyroid, validated manufacturing process, passed FEA, achieved 15,000-psi performance, cured QRLS/AMIL status, or non-provisional readiness is consistent with every cited review and docket record. These are evidence-status conclusions, not independent technical or legal determinations.

## Remaining evidence items

The following items remain genuinely unresolved in the preserved record:

1. The contemporaneous CAD or generator artifact that produced the measured binary STL.
2. Its exact revision, complete parameters, units, topology/feature definition, execution environment, and reproducible output-hash receipt.
3. Controlled material, process, inspection, and post-processing records tied to the selected design revision.
4. FEA inputs, solver outputs, convergence evidence, acceptance criteria, and physical test records.
5. QRLS and AMIL responses to the documented missing-parts notices, their acknowledgments, accepted cover-sheet/ADS records, fee/entity resolution, extension evidence, and later official disposition.
6. Practitioner-confirmed ownership, inventorship, priority/benefit, notice-period treatment, and non-provisional filing strategy.

These are not newly discovered failures. They are the same open items already identified by the source-baseline reviews, the materials package, and the patent docket package.

## Source files checked

- `docs/axi-150001-source-evidence-ledger-20261209.md`
- `docs/recovered-gyroid-database-text-manifest.json`
- `docs/lattice-source-comparison-registration.json`
- `docs/lattice-source-recovery-specification-comparison.md`
- `docs/validation-packages/lattice-materials-v1/README.md`
- `docs/source-baseline-review-lattice-engineer.md`
- `docs/source-baseline-review-archimedes.md`
- `/home/ubuntu/exports/axi-patent-official-intake-20261202/PATENT-DOCKET-UPDATE.md`
- `/home/ubuntu/exports/axi-patent-official-intake-20261202/NEXT-DOWNLOADS.md`
