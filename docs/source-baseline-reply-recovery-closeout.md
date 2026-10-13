# Saved source-baseline request: reply recovery and actual reviews

**Date:** October 13, 2026. **Owner session:** 300001. **Saved request:** message 6300001, persisted at 15:58:25 UTC (11:58:25 AM UTC−04:00). The owner did not need to resend this request.

## Observed failure versus implementation findings

The owner screenshot shows the saved request and a generic generation-error banner. Owner-scoped database inspection confirms that the request was saved and that Rocky successfully retrieved source artifacts during that turn. No assistant review response from that turn was found. Both requested handoffs were still `proposed` before this recovery.

The development log did not contain a contemporaneous production model-failure reason for that request. The screenshot alone does not establish a provider outage, billing issue, permission denial or exact model failure. None is asserted here.

Inspection identified concrete reply-path defects that can cause this class of failure:

1. The tool loop declared all model-returned tool calls in an assistant message, but executed and answered only the first three. Unanswered declared calls make a follow-up tool conversation incomplete. The repaired loop answers **every** declared call, executes no more than three operations per round, and explicitly marks skipped operations as not executed.
2. Tool-assisted speaking agents had small answer budgets (650 tokens in the ordinary speaker path), and finalization could return null or truncated text without recovery. Final tool-round output now has a minimum budget of 2,400 tokens. Empty, truncated, or tool-only finalization receives **one** no-tools retry with the same evidence-bearing message history and a minimum 4,000-token output budget. This does not replay tool effects. A failed retry throws an error rather than inventing speech.
3. The model helper mapped every `maxTokens` value to `max_tokens`. It now uses `max_completion_tokens` for explicitly selected GPT models and `max_tokens` for Gemini/Claude, while preserving explicitly supplied raw token parameters. HTTP-200 service-error/invalid envelopes are rejected rather than silently treated as absent content.

These defects were repaired and regression-tested. They are not represented as conclusively proven causes of the exact production failure, because the failed turn's model error was not available.

## Actual recipient-bound execution

The unchanged saved owner request was resumed through a strictly type-checked internal execution script. Both exact original recipients were used:

| Recipient | Request handoff | Actual response handoff | Boardroom message | Response time UTC | Disposition |
|---|---:|---:|---:|---|---|
| Dr. Kael Struthers, `lattice-engineer`, agent row 4 | 2520001 | 2760013 | 6330001 | 2026-10-13 16:04:47.295 | REVISE |
| Archimedes, `archimedes`, agent row 2 | 2520002 | 2760026 | 6330002 | 2026-10-13 16:05:03.675 | REVISE |

These are actual synthetic-agent model responses, not Manus-written statements attributed to an agent and not human engineering signatures. The selected model `claude-haiku-4-5` was present in the live project model catalog during this execution. Earlier failed/other-agent statements were preserved.

Each reviewer received actual authorized Rocky results for Vaults **3420001, 3420002, 3150001, 3150002, 3180001 and 3060001**. Each managed document's bytes were retrieved and its SHA-256 recomputed successfully. Vault 3060001 is a **prior geometry report**; retrieving that report does not constitute a new measurement of STL 2730001. No duplicate ZIP or STL byte verification was performed.

Each exact response was stored, timestamped and hashed through the canonical recipient-bound review recorder. The original request packet and its hash remain unchanged. Request status now indicates **completed review activity**, not accepted geometry or completed Sprint 240001.

### Exact response integrity

- Dr. Struthers: `cfd756889fe85d5523652f2dd3598181918bc165e93090554ff49889410cf9db`.
- Archimedes: `d0c0ec197dc9cdfa2d9d1f38307d12afa3d802046dbc319be9920743316362bb`.

Live verification recomputed both response hashes, both reciprocal-packet hashes and both unchanged original request packet hashes. It also verified the recorded Boardroom agent IDs and exact response text.

## What both reviews concluded

The recovered placeholder generator is not established as the direct producer of the previously measured binary, 6,480-triangle STL. It emits ASCII grid patches and does not implement the necessary gyroid construction or use the supplied wall-thickness parameter. This does **not** prove that another generating implementation never existed.

The June **0.25-mm wall** and August **0.5-mm strut** statements are not interchangeable geometric definitions. Neither retrieved specification is established as the controlling STL revision. The August specification contains unresolved fields/placeholders, and no revision authority or source-to-output hash binding was recovered.

**Next bounded engineering dependency:** obtain the generating CAD/source revision, exact inputs and units, plus a generation/export record binding them to STL 2730001's hash. Use original session 20 / messages 9787 and 9791 (restored as session 60089 / messages 640830 and 640834) to target the missing generating implementation. Do not repeat the already completed duplicate-ZIP identity review.

## Validation and current boundaries

- Focused behavioral/security regressions: **26/26 passed**.
- Complete suite: **60 test files, 255 tests passed**.
- TypeScript application check and execution-script type check: passed.
- Production build: passed.
- `git diff --check`: passed.
- Local website returned HTTP 200.
- Sprint 240001 verified **active** after both reviews.

No original source module was executed, mesh changed, machine instructions run, engineering approval recorded, package externally released, or licensing/manufacturing representation authorized. The fix is in the current workspace and is checkpointed separately; this report does not assert publication of this turn's code changes. Persisted reviewer messages are database records and can appear in an existing deployed site even when its runtime code remains older.
