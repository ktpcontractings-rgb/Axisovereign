# Rocky in the 24-hour autonomous review workflow

**Implementation status:** Built and tested in `feature/client-intake-mvp`. Not yet claimed as an activated production scheduler.

## What changes

New accepted client intakes now persist review jobs in the same database transaction as their receipt and review handoffs. Rocky (`research-retrieval-agent`) is first, followed by the existing domain reviewers:

| Domain | Automatic order |
| --- | --- |
| Manufacturing | Rocky → Dr. Kael Struthers (`lattice-engineer`) → Archimedes → Legal/IP Operations |
| Cryptology | Rocky → Archimedes → Cassandra Voss → Legal/IP Operations |
| General | Rocky → Archimedes → Cassandra Voss |

The automatic worker claims one internal review at a time for each owner. Durable owner locks and expiring leases prevent concurrent execution and permit bounded restart recovery. Completed evaluations are reused rather than replayed. Transient failures retry at most three attempts; access, integrity, missing/altered handoff, and unavailable-reviewer blockers remain explicit.

## Rocky's evidence stage

- Retrieve the actual managed intake artifact and manifest and recompute both SHA-256 digests.
- Inspect bounded contents without executing submitted code, installing dependencies, running machines, or changing source artifacts.
- Search the authenticated owner's internal evidence by the declared generator or package filename. Search hits are location leads, not verification.
- Inspect at most two companion owner-Vault documents, either explicitly referenced or one bounded managed search match. Each uses Rocky's canonical authorization and audit path.
- Pass Rocky's recorded findings and response-hash reference to the later reviewers.
- Record genuine model-generated review responses, recipient identities, timestamps, response hashes, and reciprocal handoffs. `ACCEPT_EVIDENCE` is not engineering or release approval.

An optional intake manifest field selects exact companions:

```json
{
  "evidenceReferences": [
    { "vaultDocumentId": 3420001 },
    { "vaultDocumentId": 3420002 }
  ]
}
```

This is an optional field within the existing version-1 manifest, not a complete replacement manifest. IDs must resolve to accessible owner documents. It does not grant new permissions.

## 24-hour shifts and activation

The workflow uses the site's platform-managed HTTP scheduler, not a browser tab, detached Sandbox process, or in-process timer. It checks for queued work at a nominal one-minute cadence, processes one reviewer step, and rolls into the next 24-hour shift without a daily restart. The cadence is not an instantaneous-response or delivery guarantee.

**Production activation requires publication of this checkpoint first.** The callback has a version health check, and scheduler activation rejects preview URLs or a published site lacking that version. After publication:

1. Open `/client-intake` while signed in.
2. A first accepted submission on the published site attempts scheduler registration automatically. For already queued work, use **Activate after publishing (one time)**.
3. Check that **Scheduler registered** is shown and that **Last server callback** advances. Registration alone is not proof of execution.
4. Subsequent queued reviews do not require Review clicks. The manual review control remains an optional intervention/retry path.

Pause is respected: submitting another artifact does not silently resume a paused registered queue. Already accepted pre-automation intake assignments are backfilled using their original receipt-bound reviewers; original receipts and completed reviews remain unchanged. These older receipts do not retroactively gain a new Rocky assignment.

## Verified execution

A harmless synthetic internal JSON artifact was submitted and processed by three actual automatic-worker steps, with no Review mutation:

| Reviewer | Actual evaluation ID | Recorded result |
| --- | --- | --- |
| Rocky | `fb7abf49-1643-41f1-aa75-7bd0cc415292` | ACCEPT_EVIDENCE |
| Archimedes | `04626190-f281-4155-9ea1-b1ef5e6fd811` | ACCEPT_EVIDENCE |
| Cassandra Voss | `4b282be2-0de8-405f-983c-8128a139fa57` | ACCEPT_EVIDENCE |

All approval fields remained false. This verifies the database-backed worker and real review recording; it does **not** assert that a platform-triggered production callback has occurred. Sprint 240001 remained unchanged during the smoke test. Two previously missing automatic jobs were backfilled without replaying completed reviews.

Desktop/mobile browser regressions used clearly mocked APIs and verified the automatic-shift controls, receipt inspector, missing-file error, and mobile width. They do not prove live authentication or production schedule activation.

## What “anytime evidence” means

- Managed database and Vault evidence can be requested without the Chairman approving every routine lookup, subject to the existing owner permissions, rate limits, availability, and bounded extraction.
- Other agents retain their existing Rocky delegation tools in Boardroom and Hive work. This change does not make the general Hive mission scheduler run every minute; that existing mission cadence is unchanged.
- Phone files are available only while the correct paired Android companion is online and polling. This update does not make an offline phone accessible or install an Android background service.
- The managed retrieval limit remains 5 MiB per artifact. Restricted Dynamic Root source, credentials, and unauthorized records remain withheld.
- Legal clearance, engineering qualification, fabrication, licensing, public release, and external transfers are not granted by an evidence review.

A conservative Chief continuation improvement also requeues clearly transient model/service failures within a three-observed-cycle cap. It does not automatically clear existing review/approval gates, missing evidence, or historical blocked work orders.

## Final acceptance

- Full regression suite: **65 files / 315 tests passed**.
- TypeScript check and production build: passed.
- Public preview version endpoint: `rocky-24h-v1`.
- Unauthenticated callback: HTTP 403; client-supplied owner IDs cannot authorize execution.
- Desktop/mobile mocked browser tests: passed.
- Real database-backed automatic smoke: Rocky, Archimedes, and Cassandra completed their actual recorded reviews without a Review mutation.
- Production publication and first genuine platform callback remain pending; no 24/7 uptime claim is made.
