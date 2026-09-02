# Axi Sovereign, LLC — Exact System Architecture Map

**Status:** Architecture reconstruction and implementation map  
**Prepared by:** Manus AI  
**Date:** 2026-09-01  
**Primary sources:** the owner-supplied white paper, the owner-supplied GitHub repository, and the current Axi Sovereign, LLC runtime

## Executive conclusion

The intended product is an **agent-led autonomous R&D and IP-licensing organization**, not a recovery dashboard. Its visible center is one persistent Boardroom in which the Chairman and the active agents can speak naturally, agents can respond concurrently, agents can refer work to one another, and the system can carry ideas into research, engineering, evidence, and licensing workflows.

The exact GitHub repository contains the original Boardroom product surface. The source directly describes streaming dialogue, live meeting behavior, strategy sessions, agent summons, cross-referral banners, interruption, transcript archiving, voice input/output, and a live feed. The repository is therefore the primary behavioral reconstruction reference. It is not currently runnable as-is in the isolated environment because its static check reports concrete compatibility errors across 17 files. This is a runtime and dependency-alignment problem, not proof that the application source is absent.

The current Axi Sovereign, LLC project implements a **controlled subset** of that architecture: source-backed agent routing, authenticated Boardroom sessions, bounded roundtables, one-shot research cycles, persistent research sprints, an authenticated SSE compatibility stream, evidence and hash controls, and a prepared-but-paused scheduled worker. It does not yet reproduce the original repository’s full live-meeting, voice, referral, or autonomous research organization.

## 1. Product mission and operating model

The white paper describes Axi Sovereign, LLC as a sovereign autonomous research and development platform. The functional intent is a continuously operating Hive that turns questions and opportunities into coordinated research, technical concepts, evidence packages, and licensable product candidates. The revenue focus is IP licensing: agents should identify defensible opportunities, develop them through research and engineering workstreams, and prepare technically grounded licensing packages.

The operating model has five practical properties:

1. **One room:** the Boardroom is the shared operating environment. The Chairman can address one agent, several agents, or the whole room without leaving the session.
2. **Agent collaboration:** agents have specialized roles, understand related domains, refer work to other specialists, and contribute attributed messages to a common transcript.
3. **Autonomous continuity:** approved research work can continue when the Chairman is not actively typing, subject to bounded budgets, resumable state, and safe stop conditions.
4. **Evidence-linked development:** hypotheses, sources, experiments, engineering artifacts, reviews, and decisions are recorded with provenance rather than disappearing into chat.
5. **Commercial progression:** promising research can become a technical package, a reviewable IP opportunity, and eventually a licensing workflow. Revenue figures, patent status, customer claims, and performance claims require their own evidence.

The Dynamic Root is treated as confidential Axi Sovereign, LLC trade-secret subject matter. The architecture may record restricted metadata, custody references, access decisions, and hash-linked events. It must not reproduce, transmit, publish, or operationalize the protected substance merely because it appears in a document or prompt.

## 2. Layered system architecture

| Layer | Intended responsibility | Exact-repository evidence | Current Axi Sovereign, LLC implementation | Status |
|---|---|---|---|---|
| Chairman experience | Natural-language entry into one persistent shared Boardroom | `client/src/pages/Boardroom.tsx` | `client/src/pages/AxiWorkspace.tsx` with shared participant controls and SSE display | Partial port |
| Agent roster | Specialized agents with prompts, divisions, colors, order, and optional knowledge references | `shared/agents.ts` with `AgentDef` fields | `shared/axi.ts` with 20 source-backed profiles, routing keywords, evidence, and boundaries | Controlled subset |
| Shared session | Resume active session, load context, persist messages, archive transcript | `trpc.session.*`, `trpc.boardroom.*`, database helpers | Boardroom sessions/messages, bounded history, archive and hash-linked transcript path | Partial implementation |
| Realtime transport | Token-level concurrent agent responses and room events | Original `/ws` WebSocket protocol; original client SSE hook | Authenticated `POST /api/boardroom/stream` SSE adapter | Compatibility seam |
| Smart routing | Select relevant specialists and suggest additional agents | `suggestAgentsForQuery`, cross-referral utilities | Deterministic source-backed keyword routing and bounded four/five-agent selection | Implemented control |
| Cross-referral | Agent recommends another specialist; Chairman can summon them | Referral tags, banners, summon/dismiss behavior | Roundtable and routed cycle support; full referral UI/logic not restored | Gap |
| Live meeting | Voice input, listening, transcription, interruption, and voice output | `useLiveMeeting`, `useVoiceInput`, ElevenLabs hooks | Authenticated on-demand ElevenLabs playback is implemented for seven exact active-agent mappings; hands-free input, interruption, and remaining reviewed mappings are still gaps | Partial implementation |
| Research engine | Start, delegate, continue, review, and resume research tasks | White-paper operating model; partial repository support | One-shot objective-routed cycle opens a research sprint; worker callback is prepared | Partial implementation |
| Evidence graph | Relate documents, claims, sources, artifacts, reviews, and uncertainty | White-paper intent; repository data modules | Vault metadata, hashes, attribution, audit events, portability records | Controlled contract |
| Truth ledger | Cryptographic chain of custody for records and transcripts | Original transcript hash and ledger patterns | SHA-256 forensic chains, ledger entries, secret-free export | Implemented control |
| Engineering workbench | CAD/mesh/simulation/slicing/G-code/physical-test provenance | Repository dependencies and white-paper intent | Metadata-only external engineering job contracts and evidence gates | Evidence gated |
| IP/licensing pipeline | Convert defensible technical opportunities into reviewable packages and license workflows | White-paper commercial intent; repository licensing modules | Admin-controlled opportunity candidates, packages, manifests, delivery receipts, filing evidence registers, and a visible opportunity-to-licensing handoff | Controlled contract |
| Persistent execution | Continue approved research in the background | White-paper autonomy intent | Platform-managed worker callback and durable job row; recurring schedule currently paused | Prepared, paused |
| Sovereign infrastructure | Migrate database, storage, identity, audit, tools, and backups to owner-controlled hardware | White-paper/private-infrastructure intent | Portability manifest and migration runbook | Planned adapter |

## 3. Original Boardroom behavior reconstructed from source

The original page is not a static form. It is a real conversation surface with a persistent state machine. On mount it obtains or resumes an active session, loads prior context, loads messages, and periodically refreshes the transcript when no stream is active. The Chairman types ordinary text into one room and can target selected agents, use mentions, or leave targeting empty for smart routing.

When a message is sent, the original client opens a streaming request and renders agent responses as they arrive. The server emits `agents_responding`, `smart_routing`, `agent_stream_start`, `agent_stream_chunk`, `agent_stream_end`, `agent_referral`, `interrupt_halt`, `all_agents_complete`, and `error` events. Each response is attributed to its originating agent and persisted to the session transcript. Concurrent responses are represented as separate streaming cards rather than one opaque combined answer.

The original room also supports live-meeting behavior. Voice transcription can send speech into the same Boardroom route; an interruption command can abort active streams and stop voice output; voice synthesis can speak agent chunks in real time; and the interface shows connection, streaming, and speaking states. Strategy sessions can be started, archived with a SHA-256 transcript hash and previous-chain reference, and resumed later. Cross-referral banners let one agent recommend specialists and let the Chairman summon or dismiss them.

The original server protocol in `server/websocket.ts` accepts a `boardroom_message` containing `sessionId`, `content`, and optional `targetAgentSlugs`. It saves the user message, loads active agents, routes or selects targets, caps simultaneous responses at five, assembles the most recent 40 messages, and streams every responding agent in parallel. Agent prompts explicitly describe the shared Sovereign Boardroom, ongoing dialogue, Chairman authority, and the ability to reference other agents’ messages. Completed responses are persisted with agent identity and scanned for referral tags.

## 4. Agent architecture

The original agent-definition shape is a deliverable-producing role model: each agent has a slug, name, title, division, specialty, system prompt, avatar color, sort order, and optional knowledge-base reference. The roster is intended to behave like a specialized organization rather than a list of unrelated chatbots.

The current source-backed model preserves the important routing vocabulary while adding explicit evidence and authority boundaries. The verified engineering-oriented profiles are:

| Profile | Verified role in current runtime | Intended R&D contribution |
|---|---|---|
| SIGMA | Chief strategy and physics planning profile | Coordinate objectives, decompose work, synthesize domains, identify next actions |
| Archimedes | Cryptographic integrity and Truth Ledger profile | Hashing, custody, evidence verification, uncertainty separation |
| Lattice Engineer | Infrastructure and systems engineering profile | Infrastructure, networks, reliability, deployment planning |
| Dr. Kaelen Morrow | Molecular and materials engineering profile | Materials hypotheses, molecular engineering, manufacturing test planning |
| Quantum Materials Integrator | Quantum-materials research framing profile | Models, classical baselines, diagnostics, failure-analysis methodology |
| Lattice Engineering Agent | TPMS and hierarchical lattice specialist | Gyroid/TPMS research, simulation planning, additive-manufacturing interfaces |
| Dr. Patricia Huang | Research methods and reproducibility profile | Hypotheses, methods, validation criteria, peer-review planning |
| Dr. Zade Sterling | Software, AI, security, and infrastructure architecture profile | System architecture, reliability, portability, rollback planning |

The remaining source-backed profiles cover legal-information research, regulatory and compliance issue mapping, finance planning, operations, executive synthesis, marketing, HR, and geopolitical risk. They are operational personas in the application, not verified real persons or professional relationships. The owner-described 42-profile historical roster and the remaining 22 definitions are not activated from unsupported names or screenshots.

## 5. Dynamic Root-centered lattice/materials R&D flow

The intended R&D path is not “fill out a research form.” The Boardroom should allow a natural objective such as a lattice optimization or materials question to enter the Hive. SIGMA decomposes it; the lattice and materials specialists contribute domain analysis; Archimedes identifies evidence and provenance requirements; the research-methods profile defines validation; infrastructure profiles define reproducible compute and storage; and commercial/legal-information profiles map licensing and review requirements.

The system should then create a durable research work item containing the objective, hypothesis, accountable owner, participating agents, evidence references, constraints, review state, and completion requirements. Agents can continue public-source research and internal synthesis, but claims about the Dynamic Root, material performance, simulation, printability, safety, patent rights, or revenue remain dependent on attributable evidence. A real G-code or physical experiment may be registered only when the artifact and qualified review exist; the system must not manufacture a result from an objective.

The commercial transition is:

> **Boardroom idea → research objective → specialist collaboration → evidence package → technical-package candidate → qualified IP review → licensing opportunity.**

That flow is the central revenue architecture. The licensing system should help Axi Sovereign, LLC prepare packages for counterparties to license, while production runs, prototypes, independent testing, and manufacturing remain performed and evidenced by the relevant external parties.

## 6. Current runtime architecture

The current application is a React 19/Vite frontend with an Express 4 backend, tRPC 11 contracts, Drizzle ORM over MySQL/TiDB, Manus OAuth, S3-backed storage helpers, and built-in managed LLM access. Authentication is established through the server context; protected procedures require an authenticated owner session, and administrator procedures gate sensitive governance operations.

The current Boardroom backend exposes session creation, owned-session message retrieval, proposals, focused-agent chat, bounded roundtable responses, autonomous objective cycles, transcript archiving, and the authenticated SSE stream. The current stream preserves owned-session checks, active-profile routing, recent-history bounds, per-agent event attribution, message persistence, and explicit continuity fallback. The current autonomous cycle routes an objective to up to four active source-backed profiles, opens a research sprint, records a system message, invokes the managed model, persists each response, and returns the routed agents and responses. The scheduled worker additionally runs an evidence-labeled Sigma synthesis; when a real synthesis is available, it records a secret-free opportunity candidate linked to the sprint, Boardroom session, and run hash for human commercial review.

The persistent worker is a platform callback under `/api/scheduled/hive-research`. It authenticates a cron identity, resolves the durable worker row by platform task UID, skips orphaned or paused jobs idempotently, resumes or creates a Boardroom session, routes the worker objective to the most relevant active profiles, invokes up to four agents with a bounded per-agent token budget, persists attributed messages, and records a SHA-256 run hash plus a last-run summary. The previously created four-hour schedule is currently paused at the owner’s request; the job identity is retained for future authorization.

The database includes users, source-backed agents, Boardroom sessions/messages/proposals, research sprints, agent evaluation runs, Hive worker jobs, Vault documents, forensic events, transcript archives, ledger entries, licensing packages and receipts, engineering provenance records, and confidential IP evidence. The portability manifest includes the record families and migrations while excluding secret values, protected substance, object bytes, and presigned URLs.

## 7. Exact gaps between the original and current system

| Gap | Evidence | Required reconstruction work |
|---|---|---|
| Full original Boardroom page | Original page is 1,535 lines versus current shell’s much smaller implementation | Port the original page behavior through adapters instead of replacing it with forms |
| Original support hooks | SSE, live meeting, voice synthesis/input, referral, mention, and file-manager modules are separate dependencies | Repair or reimplement compatible contracts one at a time against the current runtime |
| Original backend contracts | Original expects agent/session/voice/transcript procedures not all present in current router | Add compatibility procedures with ownership and evidence checks |
| Original real-time transport | Original WebSocket contract fans out five agents and emits referrals and smart-routing events | Decide whether SSE compatibility is sufficient or restore WebSocket parity; preserve reconnect/abort semantics |
| Voice path | Original references ElevenLabs and transcription configuration | Protected server credential and exact-mapping playback are restored; next add owner-reviewed mappings, then hands-free input/interruption while keeping Dynamic Root out of the service |
| Persistent research organization | Scheduled and Chairman-triggered cycles now create durable sprints, apply agent/token budgets, route source-backed specialists, persist attributed work, synthesize through SIGMA, advance to human review, and stop safely on paused/stopped jobs or unavailable providers | A larger self-directed queue, multi-round debate engine, and continuous sub-cycle resumption remain future work rather than current claims |
| Cross-referral | Current routing selects specialists but does not yet reproduce all referral banners, summon, dismiss, and mention behavior | Port `shared/crossReferral.ts`, `shared/mentions.ts`, and compatible UI events |
| Licensing transition | Scheduled and live Boardroom cycles now create an unvalidated idea candidate only after real specialist output and a real SIGMA synthesis; the candidate links the session, sprint, and run hash to the existing human/counsel-governed licensing workspace | Continue improving the visible package-building handoff; no candidate is customer, revenue, patent, market, performance, or legal validation |
| Lattice computation | Current profiles can plan and route but do not execute physics-based simulation or materials computation | Add real tools, input artifacts, solver manifests, outputs, uncertainty, and qualified review; do not create placeholders |
| Historical state | Repository does not prove the old database, credentials, storage, provider state, or 42-profile runtime state | Recover only from additional attributable exports or rebuild state explicitly; do not infer it |

## 8. Runtime and deployment requirements

The exact repository references database, OAuth, built-in API, voice, synchronization, node identity, port, and frontend configuration. Static presence of a variable name is not proof that the value, account, or service exists. The current project has managed OAuth, database, storage, and LLM configuration, but the original voice and synchronization environment is not verified.

The current scheduled callback is compatible with platform-managed recurring execution, but the schedule remains paused by owner instruction. Chairman-triggered research works immediately in the shared Boardroom; the four-hour worker provides periodic research only when resumed. Neither path is represented as continuous thinking between executions.

Long-term sovereign migration should preserve the contracts at the storage, database, identity, model, scheduler, audit, and reverse-proxy seams. The portability export is intentionally secret-free and does not export Dynamic Root substance. Owner-controlled infrastructure should be validated with backups, key management, monitoring, rollback, and an independent restore test before it becomes the production authority.

## 9. Truth boundaries that do not change the product mission

These boundaries are not a reason to make the site passive. They define what the autonomous Hive may do while preserving trust:

| Autonomous Hive activity | Separate approval or evidence gate |
|---|---|
| Public-source research, synthesis, debate, hypothesis generation, and next-action planning | Disclosure of Dynamic Root or any confidential IP |
| Cross-domain routing, agent referrals, and strategy-session continuity | Binding legal filing, agreement, or professional legal conclusion |
| Technical concept development and simulation planning | Physical machine execution, machine-specific G-code, or physical testing |
| Licensing-market research and technical-package drafting | Binding license offer, financial transfer, or revenue claim |
| Self-evaluation against reproducible cases and evidence-grounding checks | Promotion of an agent or claim as proven without observed evidence |
| Background execution of bounded research tasks | Unbounded loops, hidden activity, or irreversible production/domain changes |

The result should feel like an active research organization. The interface should not force the Chairman to manually create a row for every conversation. Forms and governance screens are secondary inspection surfaces; the shared Boardroom, live dialogue, agent referrals, autonomous research queue, and licensing progression are the primary product.

## References

[1]: https://github.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault "Owner-supplied Axi Sovereign, LLC Boardroom repository"
[2]: ./axi_sovereign_pdf_findings.md "Axi Sovereign PDF intake findings and provenance note"
[3]: ./GITHUB_REPOSITORY_COMPARISON.md "Exact-repository comparison and compatibility audit"
[4]: ./WHITEPAPER_IMPLEMENTATION_MATRIX.md "White-paper implementation matrix"
[5]: ./REAL_RD_OPERATING_MODEL.md "Axi Sovereign, LLC real R&D operating model"
[6]: ./AGENT_EVALUATION_FRAMEWORK.md "Axi Sovereign, LLC agent evaluation framework"
[7]: ./PORTABLE_SOVEREIGN_MIGRATION_RUNBOOK.md "Owner-controlled infrastructure migration runbook"

### Build-to-test package execution

Opportunity `AXS-OPP-2026-MTIY6O4U` is linked to draft package `AXS-LIC-2026-MTIZ8JAN`. The live package now has the versioned `AXS-BTT-1.0` work plan: twelve persistent, hash-identified records covering controlled intake, geometry review, Ti-6Al-4V material basis, machine-specific LPBF development, simulation reproducibility, build readiness, independent build execution, inspection/NDE, physical testing, simulation correlation, counsel review, and final release disposition. Each record has an accountable role, predecessor gates, required package-artifact roles, verified Vault evidence references, execution reference, reviewer identity/reference, review disposition, and release impact.

The confidential operations archive `AXS-LIC-2026-MTIZ8JAN_OPERATIONS_PACKAGE_v0.2.zip` is identity-verified in the Vault and linked as an `engineering_draft` specification. It contains the controlled workbook, artifact-manifest template, claim-evidence matrix, build traveler, and physical-test data schema. Its registered SHA-256 is `3bcf73b776436496d151f2869ca1c2eecd7550055c878a6f9e66e5cca863ac19`. This establishes file identity only. All twelve work items remain uncompleted; BTT-01 is ready. The application blocks predecessor skipping, evidence-free completion, premature manifest freezing, premature prototype engagement, and premature delivery.

> **Bottom line:** The system now operates as a Dynamic Root-protected, revenue-focused R&D Hive with one persistent Boardroom, source-backed specialist routing, real managed responses, separate SIGMA synthesis, evidence-linked research sprints, on-demand agent voices, a governed licensing-idea handoff, and an executable evidence-gated build-to-test workflow. Profiles 21–42 remain a future evidence-import phase. The geometry, machine/material inputs, G-code, FEA package, physical-test evidence, and accountable human signoffs are still required to complete the live work items; the application does not fabricate or infer them. Hands-free voice and the larger multi-round autonomous queue remain future implementation work rather than current claims.
