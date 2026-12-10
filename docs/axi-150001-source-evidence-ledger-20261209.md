# Work order 150001 — source evidence ledger

**Prepared:** 2026-12-09
**Scope:** Read-only evidence preparation for the 15,000-psi lattice sprint, AMILand QRLS.
**Execution state:** The queued work-order state was not changed. No new research cycle was started. No source bytes, geometry, database, production wiring, DNS, or external filing was changed.

## Current disposition

The records support a historical Ti-6Al-4V gyroid-lattice workstream and preserve exact database-text exports for two specifications. They do not establish a controlling design revision, a source-to-STL generation receipt, a validated FEA result, a physical 15,000-psi result, or a qualified manufacturing process.

The QRLS and AMIL provisional applications have documentary filing receipts and filing dates in the supplied docket. Both also have later missing-parts notices. The supplied records do not establish a later cure, accepted response, current live status, fee settlement, or a confirmed non-provisional filing plan.

## Evidence classes

| ID | Subject | Evidence class | Verified record | Open issue | Source |
|---|---|---|---|---|---|
| E-01 | June lattice specification | Historical source text | Original agent document 194 was recovered as Vault 3150001. Its exact current database text is 3,788 UTF-8 bytes with SHA-256 `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9`. It is labeled Draft v0.1 for internal review and simulation. | It is not a controlling approved design. The original stored file object was not retrieved. | `docs/recovered-gyroid-database-text-manifest.json`; `docs/lattice-source-recovery-specification-comparison.md` |
| E-02 | August lattice specification | Historical source text | Original agent document 674 was recovered as Vault 3150002. Its exact current database text is 1,376 UTF-8 bytes with SHA-256 `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e`. It records unresolved cell and strut values and placeholder process/FEA fields. | It does not supersede or control the June draft. The original stored file object was not retrieved. | `docs/recovered-gyroid-database-text-manifest.json`; `docs/lattice-source-recovery-specification-comparison.md` |
| E-03 | Historical engineering intent | Source-provided claim | The recovered text describes a TPMS gyroid, Ti-6Al-4V Grade 5, SLM intent, a nominal 2-mm cell, a nominal 0.25-mm wall, a 15,000-psi target, and a proposed safety factor of 2.0. | These are draft or historical intent statements, not measured strength or qualification results. | `docs/lattice-source-recovery-specification-comparison.md`, lines 40–52 |
| E-04 | Measured STL identity | Prior measurement record | Vault 2730001 records a 324,084-byte binary STL with SHA-256 `5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1`, 6,480 triangles, and raw extents about 10.433 × 10.5 × 10.5 coordinate units. | The STL has unresolved units and revision mapping. It is not watertight under the recorded checks. This ledger does not reparse it. | `docs/validation-packages/lattice-materials-v1/README.md`, lines 21–29 |
| E-05 | STL topology and closure | Prior measurement record | The prior report records 1,476 boundary edges, 360 vertex-link failures, 108 edge-connected components, and 42 vertex-connected components. | No topology acceptance rule, repair decision, or approved re-export exists. The STL must not be silently repaired or treated as a qualified solid. | `docs/validation-packages/lattice-materials-v1/README.md`, lines 23–27 |
| E-06 | Recovered generator | Source candidate | Vault 3420001 contains `artifactGeneration.ts`. The reviewed function emits simplified ASCII grid patches, accepts `wallThickness` without using it, and lacks a gyroid equation, TPMS extraction, solid-wall construction, or closure logic. | It is not bound to the binary STL. No invocation, environment, parameter manifest, conversion record, or output-hash receipt was recovered. | `docs/source-baseline-review-lattice-engineer.md`, lines 20–38; `docs/source-baseline-review-archimedes.md`, lines 26–37 |
| E-07 | Source-to-STL lineage | Review finding | Dr. Kael Struthers and Archimedes independently recorded `REVISE`. Both identified the missing source revision, complete parameters, units, topology definition, execution environment, and output-hash binding. | The controlling CAD/generator revision remains unidentified. | `docs/source-baseline-review-lattice-engineer.md`, lines 46–62; `docs/source-baseline-review-archimedes.md`, lines 43–60 |
| E-08 | Material and process | Evidence gap | The records state Ti-6Al-4V Grade 5 and SLM intent. | No alloy certificate, lot, powder history, machine configuration, atmosphere, orientation, supports, layer data, heat treatment/HIP, or inspection record is bound to the selected design. | `docs/validation-packages/lattice-materials-v1/README.md`, lines 39–43 |
| E-09 | FEA and pressure performance | Evidence gap | The June text proposes an analysis method and target. The August text contains placeholders. | No solver deck, solver/version, material model, mesh/convergence record, boundary condition, result file, acceptance criterion, physical specimen, fixture, or test report is supplied. The 15,000-psi target is not demonstrated. | `docs/validation-packages/lattice-materials-v1/README.md`, lines 39–43; `docs/lattice-source-recovery-specification-comparison.md`, lines 82–85 |
| E-10 | QRLS provisional application | Documentary docket record | Application 64/077,578 is titled Quantum Resonance Lattice Structure. The supplied formal Filing Receipt accords 2026-05-29. The docket also records a notice mailed 2026-11-04 identifying a missing provisional cover sheet, insufficient basic fee, and unreceived surcharge, with a printed $325 balance. | No response acknowledgment, accepted cover sheet/ADS, fee/entity resolution, extension evidence, or later official disposition is supplied. Live status is not verified. | `/home/ubuntu/exports/axi-patent-official-intake-20261202/PATENT-DOCKET-UPDATE.md`, lines 23–31, 41–43; `NEXT-DOWNLOADS.md`, lines 9–13 |
| E-11 | AMIL provisional application | Documentary docket record | Application 64/077,647 is titled Adaptive Molecular Interface Layer. The supplied formal Filing Receipt accords 2026-05-29. The docket records a notice mailed 2026-11-05 identifying a missing cover sheet/compliant ADS, insufficient basic fee, and unpaid surcharge, with a printed $325 balance. | No response acknowledgment, accepted cover sheet/ADS, fee/entity resolution, extension evidence, or later official disposition is supplied. Live status is not verified. | `/home/ubuntu/exports/axi-patent-official-intake-20261202/PATENT-DOCKET-UPDATE.md`, lines 27–31, 45–47; `NEXT-DOWNLOADS.md`, lines 11–13 |
| E-12 | Non-provisional readiness | Open legal/technical gate | The docket provides conditional twelve-month planning markers of 2027-05-29 for QRLS and AMIL. | These are not legal deadlines or filing assurances. A registered patent practitioner must confirm notice periods, cure status, priority/benefit, inventorship, ownership, disclosure support, and the non-provisional filing strategy. | `/home/ubuntu/exports/axi-patent-official-intake-20261202/PATENT-DOCKET-UPDATE.md`, lines 59–67; `NEXT-DOWNLOADS.md`, lines 23–31 |

## Supported claims

The evidence supports these statements:

1. A historical Ti-6Al-4V gyroid-lattice program was documented in two recovered database-text records.
2. A prior binary STL was measured and its identity and geometry findings were recorded.
3. The recovered placeholder generator does not explain that binary STL on the current record.
4. QRLS and AMIL have documentary provisional filing receipts dated 2026-05-29.
5. QRLS and AMIL each have a later missing-parts notice in the supplied docket.
6. The source-baseline reviewers recorded `REVISE` and preserved the missing source-to-output controls.

## Claims not supported by this ledger

This ledger does not support a claim that the lattice has achieved 15,000 psi, that the geometry is a qualified gyroid, that a manufacturing process is validated, that FEA has passed, that QRLS or AMIL is cured and active, that a non-provisional application is ready to file, or that any filing has been submitted.

## Smallest next evidence gate

Recover one contemporaneous CAD or generator artifact for the measured STL with its exact revision, complete parameter manifest, units, topology/feature definition, execution environment, and reproducible output-hash record. In parallel, obtain the later QRLS and AMIL notice responses and acknowledgments, accepted cover-sheet/ADS records, fee/entity-status resolution, extension evidence if any, and subsequent official correspondence. A qualified patent practitioner must reconcile those records before any non-provisional filing decision.

## Existing review boundary

Sprint 240001 remains active in the preserved comparison registration. The source recovery did not change sprint state, geometry, or external-release state. This ledger is a preparation artifact only; it is not an engineering release, manufacturing instruction, legal opinion, patent filing, or patent-practitioner approval.
