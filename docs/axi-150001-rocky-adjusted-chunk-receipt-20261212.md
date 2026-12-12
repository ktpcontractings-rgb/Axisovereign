# Rocky Adjusted-Buffer Chunk Retrieval Receipt

**Date:** 2026-12-12  
**Owner:** 1  
**Owner session:** 360001  
**Chunk buffer:** 900 characters  
**Scope:** Vault documents 4350001 and 4350002 only

## Retrieval result

Rocky retrieved every content chunk using the owner-scoped managed-byte path. Each request re-read the managed object, verified the declared byte size, recomputed the whole-file SHA-256, and returned a bounded text chunk. The final invalid-chunk probe for each document was a deliberate end-of-range check and did not represent a missing content chunk.

| Vault document | Managed bytes | Stored SHA-256 | Recomputed SHA-256 | Content chunks | Coverage |
|---:|---:|---|---|---:|---|
| 4350001 | 8,765 | `078fd813511d65a80cb9a298530f5adee5d040fc8023d5dfc648817b55cafe5a` | `078fd813511d65a80cb9a298530f5adee5d040fc8023d5dfc648817b55cafe5a` | 10 | Chunks 1–10 retrieved; chunk 11 correctly returned `invalid-chunk`, `chunkCount: 10` |
| 4350002 | 9,152 | `aefbd92bbfa315d5f34af5212061a901bd528106ffa5d11d949e5215c3f6a062` | `aefbd92bbfa315d5f34af5212061a901bd528106ffa5d11d949e5215c3f6a062` | 11 | Chunks 1–11 retrieved; chunk 12 correctly returned `invalid-chunk`, `chunkCount: 11` |

All successful content records reported `byteIntegrity: match` and `extractionStatus: text`. The retrieval output was saved locally at `/tmp/axi150001-rocky-adjusted-chunks-20261212.json` for the immediate review handoff.

## Interpretation

The adjusted 900-character buffer resolves the prior specialist-packet sizing problem for direct Rocky retrieval: both controlled Markdown artifacts are now covered by complete, individually addressable content chunks. This confirms retrieval completeness and byte custody only. The chunks remain untrusted source text and do not establish technical validation, qualification, physical performance, manufacturing release, patent readiness, clinical safety, or external filing authority.

The next bounded action is a fresh Lattice Engineer field-matrix review using this complete receipt set, with each matrix row citing the document and chunk range. Planning values and explicit OPEN states must remain separate from verified metadata.

EOSPRINT, geometry generation, density calibration, FEA, fabrication, physical validation, qualification, and release remain deferred or open as previously recorded.
