# Original Historical Domain Assessment — 2026-09-04

## Scope

This note records the current state of the original Axi Sovereign restoration after the checksum-verified Boardroom, Vault metadata, and Truth Tax continuity work. Historical rows remain data only. No historical instruction, commercial statement, technical result, or metadata value is treated as present-day verification.

## Completed continuity domains

| Domain | Restored state | Boundary |
|---|---|---|
| Original agent directory | 42 provenance-backed active profiles, including SIGMA and Archimedes | Browser receives safe identity/role metadata only; prompts and source references remain server-side |
| Boardroom sessions | 89 historical sessions | Imported continuity sessions remain inactive so the current live room cannot be displaced |
| Boardroom messages | 11,507 distinct historical messages | Content is preserved in LONGTEXT; browser access remains owner-scoped through the canonical history UI |
| Transcript archives | 25 historical transcript records | Archive metadata and messages are available; stale object pointers are not exposed as download URLs |
| Vault metadata | 9 historical Neon Vault records inserted into the current Vault table with original IDs, timestamps, hashes, and source references | All 9 are restricted, pending, and `authorization_required`; no historical object bytes were copied or fabricated |
| Truth Tax ledger | 502 historical records in an isolated read-only table | 476 `forensic_verification` and 26 `quantum_validation` records; amounts, cumulative values, nested metadata, provenance paths, and original IDs stay server-side |
| Agent memory | 81 knowledge entries, 92 learning sources, and 1,107 agent documents restored into a separate provenance table | Selected mapped records are available only as bounded historical continuity context in protected server-side Boardroom prompts; unmapped records remain null and no memory bodies are exposed through browser roster responses |

## Vault object audit

The checksum-verified nine-row Vault pointer audit found six HTTPS pointers returning authorization-required status on the historical CloudFront host and three relative pointers. The audit wrote only aggregate host/status counts. The canonical File Manager disables unavailable-object downloads and displays recovered records as metadata-only; managed-storage downloads remain available for newly archived records.

## Truth Tax interpretation boundary

The historical `truth_tax_ledger` table is a production verification ledger whose actual event types are `forensic_verification` and `quantum_validation`. It is not evidence of the owner-described LiDAR infrastructure-monitoring business model or its proposed recurring pricing formula. The restored Ledger page is read-only and exposes only original record ID, event type, mapped agent name when available, proof hash, and timestamp.

## Source inventory and remaining domains

The preserved pg_dump archive contains additional historical tables including 156 research sprints, 52 research tasks, 52 research hypotheses, 52 research handoffs, 2,001 forensic-log records, 74 user-file records, and 55 action items. It also contained 81 agent-knowledge entries, 92 learning-source records, and 1,107 agent-document records, which are now restored in the separate historical agent-memory table. The protected `content-export/` directory currently contains row exports for users, Boardroom sessions/messages, transcripts, Vault documents, and Truth Tax ledger only. The aggregate counts are recorded in `ORIGINAL_NEON_REMAINING_DOMAIN_COUNTS_2026-09-04.json`; no row bodies were written to that receipt.

No current import has been made for research, forensic-log, user-file object bytes, session-context, task-progress, external API keys, outreach, invoices, action items, or other remaining domains. The restored agent-memory table intentionally does not activate unmapped profiles or expose source pointers through browser contracts. No raw historical credentials or external-service secrets are to be restored. Any future extraction must be schema-first, owner-scoped, reversible, and metadata-only where object availability is not proven.

## Visual verification record

The canonical original-shell Vault route rendered successfully after the nine-row import and showed the recovered inventory without exposing storage keys or stale URLs. The original public landing page and canonical one-room Boardroom also rendered successfully in the final 390px mobile capture, including the live-room composer, SIGMA and Archimedes controls, summon directory, voice controls, and archive controls. The follow-up Ledger capture required an authenticated session in the browser context; the browser correctly redirected unauthenticated access to the managed login page. The route’s TypeScript contract, 78-test suite, and source-level privacy assertions passed; authenticated Ledger visual review remains a follow-up check rather than a claim of completion.

## Validation

The historical Vault, Truth Tax, and agent-memory changes passed TypeScript, all 83 tests across 27 test files, and the production build. Live count-only verification confirmed 502 historical Truth Tax rows (476 `forensic_verification`, 26 `quantum_validation`), including 16 source-defined unassigned-agent sentinel rows, while the clean current ledger remained at 14 rows. It also confirmed 81 knowledge entries, 92 learning sources, and 1,107 agent documents in the separate historical-memory table; 56 records remain unmapped to current profiles and therefore do not become active runtime agents. The build emitted only the existing Vite large-chunk warnings. No DNS, external deployment, external communication, paused Hive schedule, or Dynamic Root disclosure occurred.

## Voice transcription repair — 2026-09-04

The reported Boardroom voice-input failure was traced to a contract mismatch in the shared push-to-talk and live-meeting pipeline. Managed storage upload responses can be relative browser paths, while the protected transcription procedure validates `audioUrl` as an absolute URL and the server-side Whisper helper must fetch the object itself. The repaired path now uploads the audio, resolves the stored key through the authenticated managed `v1/storage/downloadUrl` endpoint, returns only that temporary fetchable URL to the protected transcription mutation, and keeps the storage key server-side in the mutation response.

The repair covers both `useVoiceInput` and `useLiveMeeting`, which share the same upload-to-transcription contract. Storage and route regression tests now verify the authenticated download-URL request, relative-key normalization, absolute-URL boundary, and protected route contract. Live Meeting additionally isolates recorder chunks, queues one segment while transcription is busy, suppresses repeated short-turn callbacks, retries with browser-selected microphone defaults after advanced-constraint rejection, estimates an ambient-noise floor, requires a speech-energy peak before upload, discards noise-only segments, and reports empty recognition once without sending it to the Boardroom. These controls are adaptive energy gating, not biometric speaker recognition. TypeScript, all tests, and the production build pass. A real microphone capture still requires authenticated browser permission and owner testing; the browser session has reported no available microphone, so no voice recording or credential was fabricated for automated validation.
