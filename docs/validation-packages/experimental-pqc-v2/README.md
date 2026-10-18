# Experimental PQC validation package — expanded v2

**Classification:** INTERNAL-ONLY  
**Status:** Pending independent review; expanded metadata coverage does not constitute technical, legal, or commercial approval.  
**Supersedes for package coverage only:** AXI-PQC-VALIDATION-20261018-v1. Version 1 remains unchanged as its original snapshot.

## What expanded

Version 2 incorporates the current owner-scoped Master Evidence Register after historical indexing. It adds record-level provenance for restored historical messages, continuity documents, transcript metadata, Truth Tax ledger rows, and redacted historical staging records. Each record preserves a current register ID, source family, original ID where known, source date where recorded, historical digest/reference, and an artifact-resolution state. This package contains metadata only. It does not include message bodies, memory bodies, transcript bodies, raw Vault objects, private keys, CAD/STL/G-code, source code, credentials, storage keys, or URLs.

The snapshot contains **459** records routed to the selected product line(s), including **5** records with a Vault reference. The presence of a reference does not establish that the claim is true or that its underlying bytes were re-retrieved.

## Included historical families

- **historical_boardroom_message:** 417 indexed metadata records
- **historical_agent_memory:** 37 indexed metadata records
- **vault_document:** 5 indexed metadata records

## Artifact state

- **historical_text_preserved:** 454 — historical text is preserved server-side; no managed file is linked
- **managed_bytes_available:** 4 — managed bytes are available to authorized server-side tools; this package did not retrieve them
- **authorization_required_metadata:** 1 — metadata/pointer only; authorization is still required

A stored historical hash is an identity/provenance reference only. The only status that says managed bytes are available means an authorized server-side tool may retrieve them under its existing audit and owner-session requirements; this package does not perform that retrieval. Metadata-only, authorization-gated, duplicate, and unresolved records remain evidence gaps.

## Claim-to-artifact linkage

The register now maintains one bounded claim-to-artifact relation state for every indexed historical record. When a historical claim names a current Vault record, the package shows its Vault ID and resolution. When no record was linked in the recovered source, it records `no_artifact_link` or an unresolved/metadata-only state rather than inventing an artifact relationship. The package does not turn a Boardroom statement, agent memory, transcript row, or historical ledger proof into engineering, cryptographic, legal, ownership, or performance validation.

## Review gates

No PQC conformance, security proof, key generation, entropy claim, execution result, BKZ comparison, branch provenance verification, or release authorization is established.

Reviewers must independently assess source relevance, resolve links through the authorized Vault path, recompute hashes only from actual retrieved bytes, and record a separate dated response bound to the v2 manifest. **@archimedes** are requested reviewers. This request is proposed only and is not an acknowledgment.

## Package boundary

The PQC v2 package contains only cryptographic-routed metadata and remains separate from lattice/materials records. The lattice/materials v2 package contains only lattice/materials-routed metadata and remains separate from cryptographic records. Keyword/product-line routing can be incomplete or overinclusive; records must be reviewed before any domain conclusion. No external distribution is authorized.
