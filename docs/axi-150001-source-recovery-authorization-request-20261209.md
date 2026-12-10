# Authorization request — source-text recovery for Order #150001

**Requested action:** Authorize one read-only recovery attempt for the exact source-text exports associated with original agent documents **194** and **674**.

**Purpose:** Close the local-baseline gap before attempting source-to-STL lineage verification for the 15,000-psi lattice sprint. The recovered text would be compared byte-for-byte with the already recorded hashes and used only as historical evidence.

## Exact records in scope

1. Original agent document **194**
   - Historical title: `Technical Specification: Ti-6Al-4V TPMS Gyroid Lattice for 15,000 PSI Compressive Load`
   - Recorded source date: 2026-06-24
   - Recorded recovered-text SHA-256: `0f5c0e25bae289ffd6257fbbd6b2d525fb1202e2de084d63e5f9ca87db9c6fa9`
   - Recorded Vault reference: **3150001**
   - Recorded memory reference: **30235**

2. Original agent document **674**
   - Historical title: `Technical Specification - 15000 PSI Ti-6Al-4V Gyroid Lattice`
   - Recorded source date: 2026-08-05
   - Recorded recovered-text SHA-256: `fc3273780b6beda539a55a3cfbf2a5506e0fb5b3c10c7c9ed9e7e574c6d7663e`
   - Recorded Vault reference: **3150002**
   - Recorded memory reference: **30713**

The preserved metadata associates these records with the historical source project `hidden-butterfly-74782380` and branch `br-delicate-water-aqldjuv0`. Those identifiers are routing metadata only; they do not authorize access beyond the two specified document texts.

## Requested read-only operations

- Retrieve the current exact text export for document 194, if the authorized connector or source system permits it.
- Retrieve the current exact text export for document 674, if the authorized connector or source system permits it.
- Preserve returned bytes without rewriting, normalization, added headers, or newline changes.
- Compute SHA-256 locally and compare each result with its recorded expected digest.
- Record the source identifier, retrieval timestamp, returned byte size, response status, and digest.
- Save the two text exports and a small machine-readable receipt in a private, non-deployable project path.
- Update the baseline manifest only with the new local paths and verified hashes.

## Explicit exclusions

This authorization would not permit:

- Any INSERT, UPDATE, DELETE, migration, branch change, schema change, or database write.
- Retrieval of other documents, agent records, user records, credentials, file objects, source code, attachments, or unrelated project data.
- Access-control bypass, alternate credentials, URL guessing, or retrying a denied object through an unapproved route.
- Retrieval or modification of the STL, CAD, generator, FEA, manufacturing, AMIL, QRLS, or patent-portal records.
- Changes to MySQL/TiDB production wiring, Neon configuration, secrets, DNS, deployment, or checkpoints.
- Starting a research cycle, repairing geometry, regenerating a mesh, running FEA, fabricating a part, or making a performance claim.
- Patent-portal access, payment, external communication, legal advice, or filing a non-provisional application.
- Printing credentials or sensitive source content in chat or logs.

## Acceptance criteria

The recovery attempt is successful only if both returned texts satisfy all of the following:

1. The source system identifies the requested document ID.
2. The returned content is stored without transformation.
3. The local byte size and SHA-256 are recorded.
4. The computed digest matches the corresponding expected digest above.
5. The receipt records whether the original source object itself was retrieved or whether only a database-text export was returned.
6. The baseline manifest records the new local paths and remains unchanged for all prior entries.

A single-document success is partial. A digest mismatch is a failure requiring quarantine of the returned bytes and no substitution. An HTTP 403, missing record, connector denial, or unavailable source is recorded as an unresolved blocker without further retries or bypass attempts.

## Proposed owner authorization

> I authorize one read-only recovery attempt for the exact current text exports of original documents 194 and 674, using only an authorized connector or source-system path. The attempt may retrieve no other data and may perform no database or infrastructure writes. Returned bytes must be preserved unchanged, hashed locally, and compared with the recorded SHA-256 values. Any denial, mismatch, or missing record must be reported as a blocker. No external filing, communication, payment, deployment, checkpoint, geometry change, FEA run, fabrication, or production change is authorized by this request.

**Authorization status:** Draft only. No recovery attempt has been made under this document.
