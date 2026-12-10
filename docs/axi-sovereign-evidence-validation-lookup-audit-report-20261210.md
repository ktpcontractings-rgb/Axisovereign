# Evidence validation and lookup mechanics audit

**Project:** Axi-Sovereign
**Audit date:** December 10, 2026
**Scope:** `server/evidenceHashValidation.ts`, its focused tests, the Master Evidence Register adapter in `server/db.ts`, and the adapter seam tests.
**Audit type:** Source review and offline behavioral verification.

## Audit conclusion

The Evidence Core contract correctly implements byte hashing, owner-scoped lookup, same-owner duplicate retry handling, cross-owner denial, supersession metadata, and human-readable verification reports. The focused suite passed all 11 tests. TypeScript checking, the application build, and whitespace validation also passed.

The implementation is ready as a bounded source contract and as an adapter seam to the existing Master Evidence Register. It is not yet a durable production hash-validation service. Receipt state is still held in memory before registration, and the register adapter does not reconstruct or query a durable receipt catalog for service restart recovery. Concurrent database retries also need transaction-level duplicate handling before this path is used as a production intake endpoint.

## Components reviewed

| Component | Role | Finding |
|---|---|---|
| `EvidenceHashValidationService` | Computes byte digests, stores source-only receipts, verifies bytes, handles retries and supersession | PASS |
| `lookup(ownerId, receiptId)` | Returns a receipt only within the requested owner scope | PASS |
| `registerEvidenceHashReceipt()` | Writes a receipt into the existing Master Evidence Register | PASS for bounded adapter behavior |
| `appendForensicEvent()` integration | Links register insertion to the existing forensic hash chain | PASS for append behavior |
| Focused unit and seam tests | Exercise lookup, retry, isolation, correction, and adapter propagation | PASS: 11/11 |
| Durable receipt recovery | Rehydrates the in-memory contract from persisted records after restart | UNVERIFIED / not implemented |
| Concurrent duplicate insert handling | Protects simultaneous retries at the database transaction boundary | PARTIAL |

## Hash intake and byte verification

`sha256Bytes()` hashes the supplied `Uint8Array` directly with Node's SHA-256 implementation. The contract records the resulting lowercase hexadecimal digest and the original byte length. It does not hash a decoded text representation or a filename. This preserves byte-level identity for binary artifacts.

The `verify()` method recomputes the digest from the supplied bytes and compares it with the receipt digest. It returns either `match` or `mismatch`. A mismatch includes both the expected and computed digests in the report. The human-readable report states that a matching digest is an integrity result and does not add an engineering, legal, clinical, manufacturing, or release conclusion.

The contract also validates externally supplied digest strings with a strict 64-character lowercase hexadecimal rule. The focused test confirms acceptance of a canonical SHA-256 value and rejection of an invalid value.

## Receipt identity and duplicate retry behavior

A receipt is identified by an internally generated ID such as `ehr_1`. A retry is treated as the same active receipt only when these values all match:

- owner ID;
- source key; and
- SHA-256 digest of the supplied bytes.

A matching retry returns the original receipt with `idempotent: true`. It does not create a second receipt. It records a verification event with `idempotentRetry: true`, so retry activity remains visible in the in-memory audit trail.

A changed source key or changed byte digest creates a new receipt. A receipt with the same bytes under another owner does not match the original owner-scoped search and does not reuse the original receipt.

The focused test suite confirms the same-owner retry path. It also confirms that a different owner cannot obtain the existing receipt through the lookup or verification APIs.

## Owner-scoped lookup and denial behavior

`lookup()` first requires a non-empty owner scope. It then resolves the receipt through an owner-and-receipt-ID check. A receipt owned by another principal returns `null` rather than leaking metadata or signaling ownership through a distinct success response.

`verify()` uses the same owner-scoped lookup. A missing receipt or cross-owner receipt produces the same owner-scope failure. The returned receipt is copied before its metadata is returned, which prevents a caller from mutating the stored object through the lookup result.

The register adapter applies the same boundary in the database path. It requires the numeric owner ID, register version, and generated source key in its existing query predicates. The final register read also includes the owner predicate.

## Master Evidence Register linkage

The adapter stores each persisted receipt under a dedicated source key:

```text
evidence_hash_receipt:<receipt-id>
```

The register row uses the existing schema without a migration. The mapping is:

| Register field | Stored value |
|---|---|
| `sourceKind` | `evidence_hash_receipt` |
| `sourceFamily` | `hash_validation` |
| `productLine` | `secure_documents` |
| `productTrack` | `secure_documents` |
| `sha256Hash` | Receipt SHA-256 |
| `evidenceLabel` | `byte_integrity_verified_claim_unvalidated` |
| `recordStatus` | `pending_review`, or `superseded` for a superseded receipt |
| `classification` | `internal` |
| `artifactResolution` | `not_applicable` |
| `sourceRef` | Original source key |

The register entry hash is computed from the mapped candidate fields. The notes preserve byte length and receipt time. They state that the receipt records byte integrity only and do not establish the truth of the source contents or any qualification decision.

A repeated register write for the same owner, register version, and receipt source key returns the existing row with `idempotent: true`. The existing database uniqueness index on `(ownerId, registerVersion, sourceKey)` provides the structural duplicate boundary.

## Supersession behavior

The contract creates a distinct receipt for every correction, including a correction whose replacement bytes are identical to the prior bytes. The new receipt records `supersedesReceiptId`. The prior in-memory receipt becomes `superseded`.

When the corrected receipt is persisted, the adapter searches for the prior receipt under the same owner and register version. If found, it updates that prior register row to `superseded` and recomputes its entry hash. It then inserts the corrected receipt as a new register row. The correction reason is preserved in receipt metadata and the register notes.

The focused tests confirm distinct same-byte correction identities and propagation of the supersession relationship to the register writer.

## Audit-chain behavior

Each in-memory receipt event includes:

- an owner ID;
- a per-owner sequence number;
- the receipt ID and SHA-256 digest;
- the previous event hash; and
- the current event hash.

`verifyAuditChain()` recomputes each event hash and checks both sequence continuity and previous-hash linkage within the requested owner scope. The focused test confirms a valid owner-specific chain and excludes another owner's events from the returned trail.

The database adapter also appends `MASTER_EVIDENCE_HASH_RECEIPT_REGISTERED` to the existing `forensic_events` table. The event includes the owner ID, register version, receipt ID, receipt digest, register entry hash, receipt hash, byte length, and explicit false authorization fields. The event hash incorporates the latest global forensic hash, the register record ID, and the receipt hash.

The in-memory audit chain and the database forensic chain are related controls with different storage scopes. The current implementation does not claim that the in-memory chain alone is a durable audit record.

## Test evidence

The following verification completed on December 10, 2026:

| Check | Result |
|---|---:|
| Evidence Core unit tests | 8 passed |
| Master Evidence Register adapter seam tests | 3 passed |
| Combined focused suite | 11 passed |
| TypeScript check | Passed |
| Production application build | Passed |
| `git diff --check` | Passed |
| Working tree after commit | Clean |

The verified implementation is committed on `main` at commit `90a8816`.

## Findings requiring follow-up

### Durable receipt catalog recovery — open

The contract's receipt map is in memory. A process restart loses receipt objects unless they were separately registered and a future startup path reconstructs them. The current adapter writes to the Master Evidence Register, but the service does not yet load persisted hash receipts back into its own lookup and retry catalog.

The next increment should define a durable receipt lookup by owner, register version, source key, and digest. It should also distinguish a register row from a full receipt record if additional retry metadata is required.

### Concurrent duplicate retries — partial

The adapter checks for an existing row before inserting. The existing unique index protects the final database state, but two concurrent requests can both pass the initial read and one can receive a duplicate-key error. The service needs a transaction or bounded duplicate-key recovery path that re-reads the owner-scoped existing row and returns it as an idempotent retry.

### Receipt-to-register atomicity — partial

The current sequence inserts the Master Evidence Register row and then appends the forensic event. If the event append fails after the register insert, the register row can exist without its corresponding event. Production use needs a transaction covering the register insert and forensic append, or a durable pending-event recovery protocol.

### Owner identity binding — open at integration boundary

The service uses string owner IDs while the current MySQL register uses numeric owner IDs. The adapter requires an explicit numeric owner ID and verifies the receipt against its string form. The authenticated request layer that supplies this numeric owner must remain authoritative and must never derive owner scope from request payload data.

### Live database verification — not performed

No live MySQL/TiDB database test was run for this increment. The adapter seam is tested with an offline mock. Database behavior, duplicate-key recovery, transaction rollback, and forensic-event continuity against a real database remain unverified.

## Release boundary

This audit covers source code and offline tests only. It does not authorize production database migration, schema changes, secret changes, deployment changes, external communication, evidence publication, engineering qualification, patent filing, or customer delivery.

The current implementation supports the next development step: durable owner-scoped receipt lookup and transactional retry handling using the existing Master Evidence Register and forensic-event tables.
