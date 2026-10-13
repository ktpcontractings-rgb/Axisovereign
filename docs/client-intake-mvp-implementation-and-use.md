# Axi-Sovereign Client Intake MVP — implementation and use

**Branch:** `feature/client-intake-mvp`  
**Deployment posture:** development preview; not merged into the engineering baseline, pushed to an external repository, or published to the production domain by this work.  
**Preview:** https://3000-ii0q4g0zox95bgakbor55-e9810cb5.us1.manus.computer/client-intake

## What is implemented

The provided Python examples are workflow references, not deployed FastAPI code. The implementation uses the existing React/Express/tRPC/Drizzle application and its configured managed storage. There is no second port-8000 service.

1. Authenticated users submit an artifact and declared manifest.
2. The server derives ownership from authentication, validates the request, computes SHA-256 from received artifact bytes, and stores the artifact and canonical manifest as separate managed objects.
3. A database transaction records the pending intake, hash-verifiable receipt, audit event, and proposed recipient-bound handoffs. A retry key prevents duplicate accepted submissions; changed content cannot reuse the same key.
4. The UI shows the owner’s submissions, hashes, validated manifests, warnings, inventory, handoffs, and authorized download controls.
5. The owner selects an active Boardroom session and runs **one bounded reviewer at a time**. A database uniqueness lock prevents concurrent intake evaluations for the same owner across server instances.
6. Evaluation retrieves both stored objects again, recomputes SHA-256, checks the canonical manifest, and locally extracts bounded evidence. It does not run uploaded scripts, install dependencies, execute G-code, repair meshes, or start fabrication.
7. The selected active agent receives derived evidence and returns a schema-validated response. The response is hashed and recorded with identity, model, request handoff, UTC timestamp, and evidence hashes. Its handoff completion, reciprocal response, Boardroom message, and audit record commit together.
8. Dashboard counts and timestamps come from stored records. Agent memory growth and artifact retrieval latency remain **not measured**; no invented values are returned.

## How to use it

1. Open the preview and sign in using the existing Axi account.
2. Select **Client Intake** in the sidebar.
3. Enter a client reference, service tier, and technical domain.
4. Choose an artifact up to **5 MiB**. ZIPs are supported; you need not unpack a compliant package.
5. Edit the JSON manifest or load a sidecar JSON file. If relying on a root ZIP `manifest.json`, clear the sidecar text first. If both are supplied, they must agree.
6. Submit. Inspect the accepted record and download the receipt, artifact, or canonical manifest as needed.
7. Open an active Boardroom session if none exists. In the submission inspector, select that session and use **Run bounded evidence review** for one assigned reviewer.
8. Read the actual response and remaining evidence gaps. Repeat with the next assigned reviewer only after the current review finishes.

**A submitted service tier is a requested scope, not an order confirmation, invoice, certification, or qualification claim.**

## API contract

All operations are protected tRPC procedures under `/api/trpc`. Frontend access uses the existing typed client and session authentication; there are no new public FastAPI endpoints.

| Procedure | Purpose | Important inputs / output |
|---|---|---|
| `clientIntake.submit` | Validate and persist intake | UUID retry key, plain filename, canonical Base64 bytes, client reference, tier, domain, manifest JSON text; returns owner-safe receipt and metadata |
| `clientIntake.list` | Paginated owner history | Limit 1–50, bounded offset; UI currently shows the latest 25 |
| `clientIntake.get` | Receipt/manifest/inventory | Submission UUID; returns exact receipt payload, digest, and canonicalization label |
| `clientIntake.download` | Audited download authorization | Submission UUID and `artifact` or `manifest`; ownership checked before issuing a temporary provider link |
| `clientIntake.reviewQueue` | Recipient handoff status | Submission UUID; statuses are requests/review activity, not approval |
| `clientIntake.evaluate` | Actual bounded review | Submission UUID, active owned session ID, assigned reviewer slug; returns actual structured findings and response digest |
| `clientIntake.evaluations` | Recorded review activity | Owner-scoped run state, timestamp, disposition, findings, and response hash |
| `clientIntake.metrics` | Observed intake metrics | Recorded counts and timestamps; unknown memory/latency metrics are null |

The server never accepts a client-supplied owner ID. A client reference is a label inside that authenticated owner’s namespace, not an authentication principal or independent organization membership.

## Manifest example

```json
{
  "schemaVersion": 1,
  "runtime": {
    "name": "python",
    "version": "3.11.9",
    "platform": "linux"
  },
  "dependencies": [
    { "name": "numpy", "version": "1.26.4" },
    { "name": "fpylll", "version": "0.6.4" }
  ],
  "source": {
    "revision": "REPLACE_WITH_ACTUAL_COMMIT_OR_REVISION",
    "units": "mm",
    "generator": "generator.py"
  }
}
```

These versions are example **declared metadata**, not detected environment versions. The intake checks pinned version syntax and duplicate dependency names; it does not demonstrate runtime reproducibility, dependency provenance, software correctness, or PQC security. Missing/placeholder revision data and unresolved manufacturing units create warnings.

An optional `expectedArtifactSha256` may be supplied for a standalone file/package. A ZIP cannot generally embed its own final container digest inside itself without a circular dependency; use a sidecar if asserting the ZIP’s digest.

## Routing

| Domain | Assigned request recipients |
|---|---|
| Manufacturing | `lattice-engineer` (Dr. Kael Struthers), `archimedes`, `legal-ops-director` (Director James Caldwell) |
| Cryptology | `archimedes`, `cassandra-voss`, `legal-ops-director` |
| General | `archimedes`, `cassandra-voss` |

These are actual active roster identities checked during implementation. Assignment creates a request, not a spoken response or legal sign-off. Legal-agent output is not a licensed lawyer’s opinion; cryptology/manufacturing review is not independent laboratory validation.

## Status semantics

- **Pending intake:** durable receipt accepted; not approved.
- **Proposed handoff / ready for evaluation:** assigned review request exists; evaluation has not started.
- **Running evaluation:** bounded execution lease acquired.
- **Completed evaluation:** actual agent output recorded after byte checks. This does not change the immutable intake receipt’s pending-review status into approval.
- **Failed evaluation:** no completed decision or approval recorded; stored failure code supports a safe retry.
- **ACCEPT_EVIDENCE:** agent finds evidence sufficient within a bounded review scope. It does **not** mean technically valid, manufacturing qualified, patent cleared, or release authorized.
- **REVISE / REJECT_EVIDENCE:** evidence gaps or deficiencies, not automatic findings that the underlying technology is invalid.

The API rejects `VERIFIED_TRACED` / `REVISED_APPROVED` shortcuts. Model-returned engineering or release approval flags cannot be true.

## Recorded end-to-end test

A harmless internal synthetic script fixture was uploaded and never executed. This is **not customer evidence**.

- Submission: `96f6b31d-b531-41cd-9481-c376a13316b0`.
- Actual reviewer: Archimedes.
- Evaluation: `ff204972-8152-4c1a-8736-5977805fb4c5`.
- Response SHA-256: `9c02d910550b74c36649c7c2f7a7b2116b6d29eda7c6c6bcf7ac5fff0b195324`.
- Observed response: `ACCEPT_EVIDENCE`; engineering/release approval flags were false.
- Accepted-submission and completed-review retries were idempotent.
- A cross-owner read was denied.
- Sprint 240001 remained **active** before and after.

**Interpretation correction:** the test agent’s original response recommended some already completed byte checks and referred to legacy tools unavailable in this intake lane. The original response/hash is preserved, not rewritten. Subsequent prompt construction explicitly identifies the performed checks, supplies receipt ownership/timestamp, and prohibits promises about unavailable tools. This reinforces that agent prose must be checked against execution receipts; it does not invalidate the actual server hash results.

Browser success/empty/error state, receipt inspector, and review-button rendering were tested with **explicitly mocked API data**, not by bypassing real authentication. The mobile file-input overflow detected during testing was corrected. This does not constitute a real client sign-in or physical-phone upload acceptance test.

## Security and limits

- Artifact limit: 5 MiB; manifest limit: 64 KiB.
- ZIP inspection is in memory, with bounded count/expanded size, CRC verification, traversal and unsafe-entry rejection, and no nested archive expansion or filesystem extraction.
- Credential-pattern and filename screening are heuristic checks, **not malware or comprehensive secret scanning**.
- Intake submission attempts are limited per owner in the running application process; distributed production rate limiting is a separate hardening gate.
- Uploaded bytes are stored outside database columns; keys are not returned in list/detail metadata. Downloads use owner authorization and temporary provider URLs; recipients must protect issued links.
- Receipt hashes establish byte identity/tamper detection within the recorded scheme. They are **not digital signatures, trusted timestamp certificates, WORM guarantees, or proof that a database administrator cannot alter both data and hashes**.
- Extraction is bounded (e.g., first PDF page), so a review may not cover the entire submitted document/package.
- Model analysis receives bounded derived content through the configured external model service. This MVP is **not wholly on-premises** or an approved regulated-data hosting solution.
- Existing Vault/global projections do not automatically receive raw client submissions. No new broad agent file permissions are granted.

## Before an enterprise or regulated-data launch

1. Approve data-processing terms, retention, regional hosting, tenant/organization membership, and who may review a client package. Current isolation is account-owner scope, not a complete enterprise organization/role system.
2. Add approved malware/SCA/secret-scanning quarantine and sandboxed parsing; do not execute customer code in the web process.
3. Adopt signed provenance/attestations and independently anchored/WORM audit storage if required. Avoid “unassailable” or “immutable” marketing without that implementation and verification.
4. Add distributed rate limits and independently tested parser concurrency/resource controls, operational alerts, and retention cleanup for unreferenced uploads.
5. For heavier/longer work, move agent runs to a durable worker queue that fits deployment timeouts. The current lane is bounded request execution plus durable run state, not a general unattended evaluation worker.
6. Add external client onboarding, explicit consent for external model processing, and identity/access review. Do not expose this internally validated branch as a broadly available enterprise intake without those gates.
7. Obtain legal and independent engineering sign-off before any qualification, licensing, production, fabrication, or export claim.
8. Review and merge the feature branch only after acceptance; publish both backend and frontend together. This work does not prove deployment on the production custom domain.

## Validation and reproducibility

Application checks use `pnpm check`, `pnpm test`, `pnpm build`, and `git diff --check`. The reusable `scripts/smoke-client-intake.ts` performs an owner-scoped synthetic smoke test and verifies unchanged Sprint 240001 state. Running it again reuses the existing fixture/review; it does not manufacture a second completion.

Generated migrations `0012`–`0014` are additive and were reviewed before application: intake submissions, evaluation runs, and one-running-review-per-owner uniqueness. No historical source bytes or sprint state were modified.

### Final acceptance results

- Full application regression: **63 test files / 297 tests passed**.
- TypeScript application and smoke-script checks passed.
- Production build and whitespace/diff checks passed.
- Idempotent live synthetic intake/review recheck passed; original response reused, not regenerated.
- Desktop/mobile UI checks passed with explicitly mocked APIs; no runtime errors or horizontal overflow.
- Development preview returned HTTP 200. Real client/phone sign-in and upload are not claimed.
