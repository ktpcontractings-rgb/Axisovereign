# Axi Sovereign, LLC — GitHub Snapshot Comparison

**Source:** [ktpcontractings-rgb-sovereign-boardroom-vault](https://github.com/ktpcontractings-rgb/ktpcontractings-rgb-sovereign-boardroom-vault)  
**Branch:** `main`  
**Latest visible commit:** `8563f87` — “Update technology page proprietary process wording”  
**Visible history:** 2 commits; 1 branch; 0 tags; no releases.

## Snapshot inventory

The public snapshot visibly contains `client`, `dist/public`, `drizzle`, `node_modules`, `patches`, `server`, `shared`, `sovereign-hosting`, TypeScript checking/audit scripts, password-setting scripts, endpoint/login test scripts, `package.json`, `pnpm-lock.yaml`, `render.yaml`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, and a repository `todo.md`. Its package manifest declares a React/Vite/Express/tRPC/Drizzle stack with S3, OAuth-adjacent, database, voice, PDF, Three.js, and other dependencies, but the manifest itself is not proof that the corresponding services, credentials, data, or deployment state still exist.

## Directly absent or not represented by the visible snapshot

The repository does not visibly provide the historical database contents, Vault object bytes, protected screenshots in usable form, secret values, environment configuration, provider/billing state, Manus deployment history, custom-domain ownership or DNS state, or the original external service accounts. It also does not provide evidence of the complete historical 42-profile configuration; the public snapshot’s roster artifacts are not sufficient to activate the remaining 22 profiles.

The repository also does not visibly provide the real gyroid G-code, machine/controller/firmware profile, material and slicer profiles, safety envelope, dry-run record, simulation logs, physical-test results, or independently reviewed engineering evidence. It does not contain a reproducible canonical Dynamic Root source-and-test package that authorizes operationalization or public disclosure.

## Safety and completeness boundary

The repository is a partial source snapshot, not a complete backup. It contains built output and `node_modules`, as well as diagnostic and password-related scripts, so it must not be executed or imported unchanged. The current Axi Sovereign, LLC recovery project selectively preserves safe source-backed functionality and adds stronger evidence, authorization, provenance, and secret-exclusion boundaries. Any additional archive, branch, local copy, export, or equipment recovery should be intake-registered separately.

## Exact-repository validation update — 2026-08-30

The owner-supplied repository was cloned read-only into an isolated audit directory at commit `8563f876f5477afb3e05fc1b396e574ad2c37f33`. Git reports 59,738 tracked paths, including the application source, generated output, and a tracked `node_modules` tree. The declared scripts are `dev`, `build`, `start`, `check`, `format`, `test`, and `db:push`.

The exact repository was not assumed incomplete from its two-commit history. Its declared static check was run without starting the server or connecting to external services. `pnpm check` failed with 108 TypeScript errors across 17 files, so the chained production build did not run. Concrete failures include missing `generateAgentCryptoHash`, missing `useToast`, a missing `quantum` tRPC router member, Zod 4 `z.record` calls using the older one-argument signature, Drizzle decimal defaults typed as numbers, missing `./trpc` imports in several routers, procedures imported from `routers` but not exported, async artifact-generation signature mismatches, and content unions passed to `JSON.parse` or string-returning functions. These are demonstrated compatibility/build blockers, not proof that the original source code was absent.

The current conclusion is therefore precise: the repository may contain the complete historical application source, but it is not runnable as-is in the isolated current environment. A source-compatible repair pass or a matching historical dependency/runtime environment is required before it can be used as the live deployment baseline. No repository server, database migration, credential script, or external endpoint was executed; no custom-domain setting was changed.

## Original Boardroom behavior confirmed from source

The exact repository contains `client/src/pages/Boardroom.tsx`, a substantially richer Boardroom implementation than the current recovery shell. Its source directly references `useBoardroomSSE` for real-time streaming, `useLiveMeeting` for live-session behavior, streaming agent cards, a live feed, strategy-session labels, cross-referral banners, agent summoning, interrupt handling, transcript/archive state, voice controls, and periodic message refresh. The source includes a direct “Address the team to begin the strategy session” empty state, per-agent streaming start/chunk/end handling, referral summon/dismiss actions, and new strategy-session creation.

This confirms that the current recovery project did not reproduce the original Boardroom experience. It is more accurate to say the public repository contains a rich original Boardroom source file, while its runnable state still has concrete compatibility errors and requires the original supporting hooks, routers, database/runtime configuration, provider state, and dependency alignment. The next implementation should port or repair this Boardroom behavior rather than continue expanding the form-first recovery shell.

## Boardroom dependency comparison

The original repository’s Boardroom surface is materially larger than the current recovery shell. The source snapshot contains a 1,535-line `client/src/pages/Boardroom.tsx`, a 205-line SSE hook, a 440-line live-meeting hook, a 543-line voice-synthesis hook, a 728-line agent-definition module, a 270-line cross-referral module, a 220-line mention module, and a 250-line WebSocket server. The current `client/src/pages/AxiWorkspace.tsx` is 215 lines and does not contain the original Boardroom feature set or equivalent supporting hooks. This measured comparison—not an assumption based on repository history—explains the user-visible difference and identifies the exact porting surface.

## Runtime configuration inventory

A static scan of the exact repository references these environment variables: `BUILT_IN_FORGE_API_KEY`, `BUILT_IN_FORGE_API_URL`, `DATABASE_URL`, `ELEVENLABS_API_KEY`, `JWT_SECRET`, `NODE_ENV`, `NODE_ID`, `OAUTH_SERVER_URL`, `OWNER_OPEN_ID`, `PORT`, `SYNC_API_KEY`, `SYNC_INTERVAL_SECONDS`, `SYNC_REMOTE_URL`, `VITE_APP_ID`, and `VITE_FRONTEND_URL`. Their presence in source does not establish that values or corresponding external services exist. In particular, the repository expects voice credentials and synchronization configuration not present as verified values in the current recovery project. No secret values were copied or requested during this audit.

## Exact Boardroom port attempt and concrete adapter gaps

A non-routed staging copy of the original Boardroom and its support modules was compiled against the current recovery project and then removed after inspection. The original UI expects `trpc.agent.list`, `trpc.boardroom.newSession`, `trpc.boardroom.transcripts`, `trpc.session.getActiveSession`, `trpc.session.getContextForPrompt`, and `trpc.voice.*` contracts that the current router does not expose. The original Boardroom also expects a richer archive mutation response and a real `/api/boardroom/stream` SSE endpoint. These are concrete adapter gaps, not proof of missing original source. The unintegrated copy was removed so the validated current application remains buildable; original source remains in `/home/ubuntu/exact-repo-audit` for controlled porting.

## Controlled Boardroom stream adapter

The current Axi Sovereign, LLC runtime now exposes an authenticated `POST /api/boardroom/stream` SSE-compatible endpoint and `/api/boardroom/ping`. It preserves owned-session checks, active source-backed profiles, a five-agent stream cap, bounded recent history, participant attribution, persistence, and explicit continuity fallback. The current Boardroom client renders response-level agent stream events. This is a controlled compatibility layer rather than a claim that the original repository’s entire live-meeting, voice, transcript, or background-worker stack has been restored.
