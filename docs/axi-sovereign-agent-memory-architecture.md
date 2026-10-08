# Axi-Sovereign Agent Memory and Collaboration Architecture

**Status:** Target architecture and first implementation slice  
**Date:** 2026-10-08  
**Scope:** Persistent per-agent memory, cited daily intake, fast conversation, multi-agent collaboration, and owner-controlled sovereignty.

## Executive decision

The platform should use a **two-layer memory model**:

1. **Durable memory:** every authorized message, handoff, source, citation, hash, and review state remains queryable in the owner-scoped database. This is the system of record and is not limited to the prompt window.
2. **Derived context:** each request retrieves only the most relevant memories into a bounded prompt. This is a performance control, not deletion or forgetting.

The retrieval target is a **hybrid pipeline**:

- metadata and authorization filters first;
- exact/lexical retrieval for names, dates, IDs, and quoted text;
- dense semantic retrieval for paraphrases and concepts;
- reciprocal-rank fusion of candidate lists;
- optional reranking only for research requests that justify the latency;
- provenance-aware context budgeting before model inference.

This follows current hybrid-retrieval guidance: vector search is strong for concepts, lexical search is strong for identifiers, metadata is the security boundary, and expensive reranking must be measured rather than assumed. The current deployment remains MySQL/TiDB-backed, so the first slice uses existing exact search and an adapter boundary for a future vector index. No external vector database, embedding provider, or private server is claimed to be active by this document.

## Current implementation versus target

| Capability | Current recovery platform | Target state |
|---|---|---|
| Durable messages | Boardroom messages persist owner-scoped | Keep all authorized messages indefinitely under retention policy |
| Historical agent memory | Restored, provenance-labeled records exist | Add memory lifecycle, contradiction links, and retrieval evaluation |
| Exact recall | Session ID and keyword search | Add date ranges, agent, source, and evidence-status filters |
| Semantic recall | Not active as a production vector index | Add provider-neutral embedding/index adapter and hybrid fusion |
| Daily intake | Hive worker design exists; daily success is not yet verified | Cited source ingestion with visible run status and review states |
| Memory writing | Handoffs and messages are persisted | Extract proposed durable memories, deduplicate, and review before promotion |
| Fast conversation | Small-talk lane exists for SIGMA | Add explicit SIGMA/Archimedes fast lane, then expand to five leaders |
| Cross-agent work | Reciprocal handoffs and specialist/leader hierarchy exist | Low-latency collaboration bus with traceable packets and deadlines |
| Sovereignty | Owner-scoped database/Vault controls exist | Portable memory store, self-hosted vector adapter, key separation, export/recovery |

## Runtime lanes

### Fast conversation lane

For greetings, acknowledgements, short status questions, and direct conversation:

- one selected leader by default;
- SIGMA or Archimedes can be selected as a second participant;
- no specialist fan-out;
- no expensive reranker;
- retrieve a small personal continuity slice plus exact recent turn context;
- stream the first response immediately;
- persist the exchange after or during the response.

**Design goal:** conversational first token in roughly 1–3 seconds when the managed model is available. This is a target to measure, not a current guarantee.

### Research lane

For evidence, engineering, legal, historical, or multi-domain requests:

- query understanding and intent classification;
- early owner/agent/source/date filters;
- lexical and semantic candidate generation in parallel;
- reciprocal-rank fusion;
- optional cross-encoder/reranker on a small candidate set;
- context budget and provenance labels;
- specialist work, department leaders, SIGMA synthesis;
- persistent handoffs and audit events.

**Design goal:** preserve evidence quality and provenance even when it is slower.

## Memory lifecycle

1. **Capture:** store the original message or source reference with owner, agent, session, timestamp, hash, and provenance.
2. **Normalize:** create searchable chunks without changing the original bytes or transcript.
3. **Propose:** extract candidate facts, preferences, commitments, questions, and summaries as `proposed` memories.
4. **Validate:** attach citations, detect duplicates/contradictions, and label claims as current, historical, unverified, superseded, or restricted.
5. **Promote:** make only accepted memories available as durable agent context; keep the source message available for inspection.
6. **Retrieve:** apply metadata scope before lexical/vector ranking; return source labels and confidence boundaries.
7. **Correct:** allow supersession and human review rather than silently overwriting history.
8. **Export:** provide a manifest of memory IDs, source references, hashes, lifecycle state, and retention state without exposing secrets.

“Continuously learning” in this architecture means the **authorized memory corpus and retrieval quality improve over time**. It does not mean the underlying model weights retrain automatically from unreviewed conversations.

## Data model additions planned

- `agent_memory_items`: normalized durable memories with owner, agent, source message/document, kind, lifecycle state, citation, hash, and optional embedding reference.
- `agent_memory_links`: duplicate, supports, contradicts, supersedes, and derived-from relationships.
- `agent_intake_runs`: source, retrieval window, start/end, status, citation count, accepted/proposed/rejected counts, and run hash.
- `agent_retrieval_evaluations`: labeled queries, expected sources, recall/precision observations, latency, and reviewer.
- `agent_continuity_settings`: owner-controlled prompt-window size; changing it never deletes durable memory.

## Security and sovereignty rules

- Owner and agent scope are enforced in the data layer and rechecked in every retrieval path.
- Dynamic Root and secret-bearing content never enter embeddings, external rerankers, or public responses.
- Restricted memories can retain hashes and metadata while withholding content.
- Every derived memory points back to an original source; summaries are not replacements for source evidence.
- External providers receive only the minimum approved context for the selected lane.
- A future in-house deployment can replace MySQL/TiDB, the embedding provider, and the vector adapter without changing agent contracts.

## Implementation phases

### Phase 1 — foundation (safe to implement now)

- owner-configurable continuity window;
- exact full-history date/session/keyword recall;
- fast SIGMA/Archimedes lane with bounded retrieval;
- provider-neutral retrieval interface;
- retrieval traces with latency and source counts;
- architecture diagram and visible system status.

### Phase 2 — semantic retrieval

- choose and operate an owner-controlled embedding model;
- build a separate vector index adapter (self-hosted Qdrant or PostgreSQL/pgvector after infrastructure validation);
- backfill only approved, non-restricted records;
- fuse lexical and dense candidates with RRF;
- evaluate against a labeled query set before enabling by default.

### Phase 3 — daily cited intake and memory writing

- scheduled source connectors;
- citation-preserving ingestion;
- proposed memory extraction;
- duplicate/contradiction review;
- visible intake health dashboard;
- replayable, idempotent runs.

### Phase 4 — five-leader collaboration fabric

- direct low-latency leader-to-leader messages;
- asynchronous specialist jobs for research;
- shared event trace and handoff state;
- interruption, cancellation, retry, and timeout policies;
- latency and quality evaluation by lane.

## Acceptance criteria

The system is not “continuously learning” until it can show, for a selected agent:

- the exact source record for a recalled statement;
- the memory lifecycle state and citation;
- the last successful intake run;
- the retrieval path used and its latency;
- which memories were supplied to the response;
- whether the response used exact, semantic, or fused retrieval;
- whether the record was restricted, historical, unverified, or current.

## External references consulted

- Oracle Developers, *Hybrid Retrieval for Agent Memory: Vector, Lexical, and Metadata Together* (2026-08-25): https://blogs.oracle.com/developers/hybrid-retrieval-for-agent-memory-vector-lexical-and-metadata-together
- Qdrant documentation, *Hybrid and Multi-Stage Queries*: https://qdrant.tech/documentation/search/hybrid-queries/
- pgvector documentation, *Indexing and HNSW*: https://github.com/pgvector/pgvector

These references inform the design pattern only. They do not establish that any external service is connected to this deployment.
