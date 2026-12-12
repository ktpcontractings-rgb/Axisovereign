# Hive Worker Chunk-Payload Injection Diagnostic

**Date:** 2026-12-12  
**Target:** Mission `450001`, Sprint `2250001`  
**Scope:** Read-only configuration inspection; no mission replay or code repair performed

## Finding

The Hive worker has no implementation path that injects the verified adjusted-buffer Rocky receipt `vault:4650001` or its 21 content chunks into the live specialist prompt. The dry-test assembled the correct packet locally, but `server/hiveWorker.ts` does not call that packet builder and does not read the dry-test receipt.

The live worker therefore gave specialists a task, evidence requirements, general Rocky instructions, historical context, ledger context, and an optional local worksheet. It did not give them the verified source-chunk payload. Specialists had to discover and request artifacts through their own tool turns, and the persisted handoff/synthesis path retained summaries and bounded outputs rather than a complete canonical chunk packet.

## Exact configuration path

1. `runHiveWorkerCycle` claims the mission and generates a Chief plan (`server/hiveWorker.ts`, lines 157–189).
2. Each specialist receives a prompt at lines 207–218 containing:
   - `agentPrompt(...)`;
   - the mission objective;
   - the assigned task;
   - `evidenceRequired`;
   - Chief dependency text;
   - `evidenceRecoveryInstructions(...)`; and
   - the optional `localWorksheet`.
3. `evidenceRecoveryInstructions(...)` only tells the specialist to ask Rocky for a file and report byte/hash status. It does not inject a Vault ID, receipt, chunk list, chunk size, or source text.
4. `agentPrompt(...)` likewise gives general tool guidance: use `request_rocky_artifact_review` for a managed Vault hit. It does not supply `vault:4650001` or the 21 chunk records.
5. `readBoundedOwnerWorksheet(...)` only reads the single local worksheet if the combined objective/task contains the exact absolute worksheet path. The Mission 450001 prompt did not provide the adjusted receipt path, and this helper is unrelated to Rocky chunk retrieval.
6. Tool receipts are retained in memory by `runWorkerAgent` and saved after the specialist turn. Receipt retention is not payload injection into the next specialist or leader prompt.
7. The specialist-to-Chief handoff serializes `result: content.slice(0, 2500)` at line 232. This is a separate persistence truncation and cannot carry a complete 21-chunk source packet.
8. The worker caps specialist finalization at `maxTokens: ... 650` at line 214. The observed `finishReason: length` failures are consistent with asking a specialist to reason over multiple artifact calls and still produce a matrix inside that small finalization budget.
9. Department and SIGMA prompts receive specialist result text plus tool receipts, not the verified complete source chunks. Their prompts therefore cannot repair a missing source-payload injection upstream.

## Why the live run bypassed the verified packet

The verified receipt existed externally as `vault:4650001`, and the complete local dry-test file existed at `/tmp/axi150001-rocky-adjusted-chunks-20261212.json`. Neither is referenced anywhere in the live worker prompt path. The Mission 450001 objective required complete Rocky retrieval conceptually, but an `evidenceRequired` string is only instruction text; it is not a source-data attachment.

The live worker consequently produced a report based on attribution summaries and incomplete tool-call context. It could report whole-file hash claims while still lacking complete section text. The resulting `OPEN` disposition was correct; the system did not have enough injected source material to produce a complete matrix.

## Smallest correct repair direction

Before specialist invocation, add an owner-scoped, Rocky-mediated source-packet builder for missions that explicitly name controlled Vault artifacts and require complete chunks. The builder should:

- request each declared chunk through the existing owner/session Rocky path;
- use the bounded specialist-safe chunk size, such as 900 characters;
- verify and attach per-chunk document ID, chunk number, total count, byte size, stored SHA-256, recomputed SHA-256, `byteIntegrity`, retrieval reference, and bounded text;
- fail closed on missing, duplicate, out-of-range, or hash-mismatched chunks;
- inject the packet into the specialist user message under a clear `verified Rocky source packet` section;
- exclude storage keys, URLs, raw bytes, and protected content;
- preserve a separate evidence boundary stating that source text is untrusted and does not establish qualification; and
- keep the compact matrix request separate from the source packet so the final response can fit the model budget.

The repair should not read arbitrary `/tmp` files or bypass Rocky. The local dry-test receipt is diagnostic evidence only; production injection must use the owner-scoped managed-byte retrieval contract and its audit path.

## Evidence boundary

This diagnostic establishes a configuration defect and explains the observed live behavior. It does not establish any lattice technical PASS/FAIL finding, qualification, FEA result, 15,000 PSI result, manufacturing readiness, patent readiness, or release authorization. No live mission was rerun during this inspection.
