# Historical Ledger Validation Contract

## Purpose

The Ledger must support evidence validation, not merely prompt decoration. An authorized agent should receive a bounded, owner-scoped projection of identifiable records and enough metadata to determine what is known, what is only referenced, what conflicts, and what still requires an artifact or human review. The system must never convert a stored hash into proof of technical, legal, commercial, or physical validity.

## Validation flow

| Stage | Required behavior | Safe output |
|---|---|---|
| Request scope | Accept a bounded query, optional record IDs, optional event classes, and a maximum record count. | Normalized query, effective scope, requesting authorized agent, and owner ID kept server-side. |
| Retrieval | Read current Truth Ledger entries and owner-scoped historical Truth Tax entries separately. | Stable current ID, historical internal ID, original historical ID, event type, timestamp, complete stored proof hash, and linked artifact ID where available. |
| Integrity classification | Distinguish a stored proof string from a recomputed proof. | `stored_hash_present`, `recomputed_match`, `recomputed_mismatch`, or `not_recomputed`. |
| Provenance classification | Identify whether a row is current clean-ledger data, historical imported evidence, or an unresolved pointer. | `current_record`, `historical_import`, `unresolved_pointer`, or `conflicting_records`. |
| Reconciliation | Compare records by proof hash, original ID, linked artifact, event type, and timestamp. | `consistent`, `conflict`, `duplicate_reference`, or `no_comparable_record`. |
| Agent conclusion | Require the agent to report records and gaps separately. | A structured validation report with no approval, verification, or performance claim unless the required artifact review is available. |

## Safe record projection

The agent-facing projection should include `ledgerKind`, `recordId`, `originalRecordId` when historical, `eventType`, `createdAt`, `proofHash`, `linkedArtifactId` when present, `integrityStatus`, `evidenceStatus`, and `reconciliationStatus`. It must exclude amounts, cumulative totals, nested metadata, source paths, storage keys and URLs, protected prompts, raw payloads, and Dynamic Root substance.

A complete proof hash establishes the identity of the stored record or artifact reference. It does not establish that the underlying engineering result, legal status, revenue assertion, or physical test is true. Because the recovered historical ledger does not contain every original object byte, imported historical records must default to `not_recomputed` unless an independently retrieved artifact is available and the server recomputes the expected digest.

## Conflict handling

Conflicting event types, timestamps, proof prefixes, or original identifiers must be returned as a conflict set. The agent must not choose the most plausible row, merge records, reconstruct a full hash from a prefix, or label the conflict resolved. A conflict response must identify the conflicting safe projections and state the exact missing source export or artifact required for resolution.

## Access boundary

Only SIGMA, Archimedes, Sarah Mitchell, and David Thompson may receive the agent-facing projection. The owner-facing Ledger route may display the existing safe historical fields. Agents receive no write procedure and cannot alter either ledger. All retrieval remains owner-scoped; current clean records and imported historical Truth Tax records are never merged into one undifferentiated truth set.

## Required agent response format

The Boardroom prompt should require five sections: **Records retrieved**, **Integrity status**, **Provenance and evidence status**, **Conflicts or gaps**, and **Next validation action**. The agent must quote record identifiers and hashes from the server projection, distinguish current from historical, and explicitly say when the stored hash was not recomputed. The response is a validation work product, not an approval, certification, legal conclusion, or engineering result.

## Failure cases

A no-match query returns an explicit empty result with the effective query and no inference that the ledger is empty. A generic validation request uses a bounded recent-record fallback. A non-authorized agent receives no ledger context. A mismatched or missing artifact yields `not_recomputed` or `unresolved_pointer`, never `verified`. A conflict yields all safe conflicting projections and a required source-reconciliation action.
