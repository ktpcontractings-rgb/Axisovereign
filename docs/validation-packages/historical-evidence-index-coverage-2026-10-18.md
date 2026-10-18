# Historical Evidence Index Coverage — 2026-10-18

**Classification:** INTERNAL-ONLY  
**Status:** Metadata/provenance index complete for restored row-level collections; source-dump count-only collections remain unexpanded.

## Individually indexed restored records

- Historical agent-memory family: 1,280
- Historical Boardroom messages: 11,507
- Historical meeting transcripts: 38
- Historical Truth Tax ledger rows: 502
- Historical staging rows: 2,079
- Total individually indexed restored records: 15,393
- Claim-to-artifact link states: 15,402
- Current MER records after reconciliation: 15,676

## Artifact-resolution states

- historical_text_preserved: 12,787
- metadata_only: 2,606

The index stores original IDs, recorded dates, source references, historical hashes, and explicit resolution state. It does not copy message/memory/transcript bodies into the Master Evidence Register. It does not retrieve source artifact bytes, recompute historical digests, infer missing claim-to-artifact links, or grant access to authorization-gated files.

## Source-dump count-only boundary

The preserved dump manifest (axi-sovereign-original-neon-20260902.dump) reports additional source table counts, but individual rows for the following categories are not restored into the current database and therefore are not individually indexed: research_sprints=156, research_tasks=52, research_hypotheses=52, research_handoffs=52, agent_conversations=0, action_items=55, session_context=0, task_progress_updates=0, quantum_simulations=0, quantum_verification_results=0. These count values establish historical source-dump scope only; they do not establish current content, claim validity, or byte availability.

## Package linkage

Expanded package AXI-PQC-VALIDATION-20261018-v2 records 459 cryptographic-routed metadata entries. Expanded package AXI-LATTICE-MATERIALS-EVIDENCE-20261018-v2 records 1,242 lattice/materials-routed metadata entries. Product-line routing is deterministic keyword discovery only and remains subject to independent review.

No technical, cryptographic, engineering, legal, manufacturing, licensing, or external-release approval is conveyed.
