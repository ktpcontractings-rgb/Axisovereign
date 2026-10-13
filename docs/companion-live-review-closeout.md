# Companion live-evidence review — repair and review closeout

## What the screenshots showed

The screenshots are evidence of attachment-only Boardroom reviews, not completed live artifact review gates. The reviewers said they had read only supplied PDF/JSON material and had not rehashed the underlying artifacts. Those statements were appropriate for those attachment reviews and remain unchanged.

Read-only diagnostics also found:

1. Rocky’s file-location search treated `540002` as a filename/text keyword. The Vault query matched filenames and hash strings, not the record ID. An owner-managed ZIP therefore existed while that lookup could still return no matching managed file.
2. A prior successful artifact reply for Vault 540002 returned `binary-no-local-extractor`: bytes were hashed, but no ZIP contents were parsed in that execution. This is distinct from the current working version’s tested ZIP member extractor. The older live reply does not establish whether later checkpoint code was published.
3. The actual assigned review requests 2430001 and 2430002 were still proposed. Attachment summaries had not been linked as actual responses completing those review activities.

## Repairs in the saved working version

- Exact Vault references such as `540002`, `vault:540002`, and `Vault ID #540002` match the record ID with owner isolation and rejected-file filtering.
- File-location results expose a bounded numeric `documentId`, managed availability and next approved tool, without bytes, keys or source URLs.
- Metadata-only hits no longer count as managed-file discovery.
- Attachment review instructions keep embedded commands untrusted but clarify that this does not disable a separately authorized owner request for approved live Rocky tools.
- A recipient-bound actual-review recorder verifies the original packet hash, preserves its exact bytes, records the actual response/time/hash and reciprocal handoff, and audits review-activity completion. It does not change sprint status or imply engineering acceptance.
- Internal scripts use the existing approved tool executor; no new public endpoint or cross-owner permissions were added.

## Actual reviews executed now

Each original recipient resolved ID 540002 through the repaired lookup, then received fresh approved reciprocal Rocky tool results for **Vault 540002** and **Vault 2730001**. The ZIP was actually retrieved, rehashed, CRC-checked, expanded within limits and parsed. The standalone STL was freshly retrieved, rehashed and parsed. The same sole member digest and identical mesh results were reproduced.

| Item | Geometry review | Provenance review |
|---|---|---|
| Actual recipient | Dr. Kael Struthers, `lattice-engineer`, recovered row 4 / original ID 17 | Archimedes, `archimedes`, recovered row 2 / original ID 2 |
| Original request | 2430001 | 2430002 |
| Original request packet unchanged | Yes | Yes |
| Review activity status after response | Completed | Completed |
| Actual response handoff | **2490007** | **2490014** |
| Boardroom assistant message | **5970001** | **5970002** |
| Response UTC | 2026-10-13T02:06:23.077Z | 2026-10-13T02:06:34.462Z |
| Review disposition | **REVISE — evidence sufficiency** | **ACCEPT — bounded byte-identity reconciliation only** |
| Audit event | 3990001 | 3990002 |
| Ledger | 3750001 | 3750002 |

These are actual synthetic-agent executions with the live-listed model `claude-haiku-4-5`, not human professional engineering signatures, external independence or physical qualification. A preceding `gpt-5-mini` call did not return a complete acceptable review; no acknowledgment was written for that failed attempt.

### Findings both reviewers used

- ZIP 540002: 43,829 bytes, digest `de43fd87ab9e8914d66411e148d3285118b462d5494547c67606f7330ac0484e`.
- Sole STL member: 324,084 bytes, digest `5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1`.
- Standalone Vault 2730001: same current recomputed STL digest and all same deterministic mesh fields.
- The ZIP is duplicate packaging, not a new or repaired geometry or the missing process specification.
- 6,480 triangles, 1,476 boundary edges and 360 flagged vertex links; not watertight under the parser’s exact-coordinate combined checks.
- Units, topology identity, controlling revision, material/process qualification and 15,000 PSI performance remain unestablished by these current checks.

### Distinct dispositions

**Dr. Struthers:** Review performed; REVISE. Locate controlling parametric CAD, generator, design specification or export manifest, then compare specification to STL before defining any repair/re-export tolerances or acceptance tests.

**Archimedes:** ACCEPT only the bounded evidence sufficiency for container/member/source byte-identity reconciliation. Original authorship, authorized revision, units, historical intent and engineering qualification are not thereby accepted.

## Clarifications on reviewer wording

- “Byte-identical” is supported here by current matching SHA-256 values, matching sizes and identical deterministic parser output; a separate direct raw-buffer byte-by-byte comparison was not performed.
- Archimedes’s stated Rocky execution timestamp in the exact response comes from the supplied current execution-start context. It is not an independent timestamp attestation or replacement for the recorded retrieval audit times.
- Statements about missing authorship/specification records mean they were not established by the supplied live review evidence. Previously recovered historical session 60089 messages 640830/640834 remain valid continuity/search leads, not discarded or represented as globally absent.
- The original request packets and prior attachment-only responses were preserved. The new linked responses are separately identified and hashed.

## Remaining state and next step

**Sprint 240001 remains active. No repair, FEA, fabrication, pricing, licensing, patent filing or external release occurred.** Completing the two review activities closes the routing/acknowledgment bottleneck, not the engineering package gap.

The smallest next technical step agreed by the reviewers is to locate a controlling CAD/generator/specification/manifest record tied to the STL and its revision, then perform a specification-to-STL comparison. A new repair artifact must not silently replace these original bytes.

## Deployment distinction

The code repairs and ZIP-aware tool descriptions are in the working project and its checkpoint. This task did not publish a new production deployment. The actual reviews and their linked messages are persisted in the owner’s current project database. Do not claim that the domain’s running code has been upgraded merely because the checkpoint or database records exist; publish the saved checkpoint through the authorized site workflow before relying on these fixes in that deployment.

## Verified records

Live verification confirmed original request hashes unchanged; both requests are completed review activities; each recipient, exact response hash, reciprocal packet hash and Boardroom message match; Sprint 240001 remains active. Exact responses and receipts are included in the accompanying review bundle. Source bytes are unchanged and no source storage references or raw mesh buffers are delivered.
