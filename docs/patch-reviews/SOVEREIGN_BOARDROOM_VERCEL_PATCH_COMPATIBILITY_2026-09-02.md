# Sovereign Boardroom Vercel Patch Compatibility Assessment

**Reviewed:** 2026-09-02  
**Patch:** `sovereign-boardroom-vault-vercel-fix.patch`  
**Raw patch SHA-256:** `f040702a3192862262c20f6ea979882421f7d9456ea47ca7ed76b00db1dea7c2`  
**Current Axi checkpoint before review:** `71faddd5`  
**Disposition:** Do not apply the patch to the current Axi Sovereign project

## Executive assessment

The patch is not a Vercel output or routing fix. It changes five legacy source paths, four of which do not exist in either the current Axi Sovereign project or the surviving audited repository copy. A non-mutating `git apply --check` failed on every target. The one present target, `shared/agents.ts`, already contains the proposed compatibility export in a source-backed twenty-profile adapter, and the patch context does not apply.

The two Manus shared files establish that Vercel completed a Vite build and marked deployment `dpl_3ePWeULHRMR9qu8v41WNAzXMbfjw` ready.[1] [2] Runtime inspection established that the public alias responds `200` with `Content-Type: application/javascript` and serves the compiled Node/Express server bundle at `/`, rather than rendering the client application.[3] The patch contains no Vercel output-directory configuration, serverless handler, routing rewrite, or SPA fallback capable of correcting that behavior.

## Artifact relationship

| Supplied artifact | What it is | Relationship |
|---|---|---|
| Uploaded `.patch` | Eight hunks affecting five legacy source files | Source-compilation patch from a different tree; not a deployment configuration fix |
| First Manus shared file | Vercel deployment-status JSON | Reports framework `vite`, target `production`, state `READY`, and aliases |
| Second Manus shared file | Errors-filtered Vercel build-log text | Reports one chunk-size warning and successful completion in `/vercel/output` |
| Public Vercel alias | Runtime response | Serves 372,628-byte JavaScript server bundle at the website root |

## Hunk-by-hunk disposition

| Patch target/change | Current-project comparison | Disposition |
|---|---|---|
| `server/agentResearchRouter.ts`: import tRPC from `./_core/trpc` | File absent. Current research and Boardroom routes are consolidated under `server/routers.ts`, `server/boardroomStream.ts`, and the bounded Hive worker. | **Incompatible; do not apply** |
| `server/artifactVerificationWorkflow.ts`: import tRPC from `./_core/trpc` | File absent. Current Vault, forensic, ledger, licensing, provenance, and build-to-test guards use current database contracts. | **Superseded; do not apply** |
| Add `verifyArtifactIntegrity()` that fetches arbitrary `fileUrl` and buffers the response | No URL allowlist, private-network protection, byte limit, content-type restriction, or request timeout is present. This creates server-side request and memory-risk paths. It also labels a hash match as `isValid`, which can be confused with technical validity. Current Vault verification is storage-bound and explicitly separates identity from technical approval. | **Unsafe and semantically weaker; reject** |
| Add `logVerificationToLedger()` and artifact approval ledger writes | Legacy function signatures and ledger fields do not match the current immutable forensic/ledger helpers. Arbitrary input details are copied into records without the current evidence and release gates. | **Incompatible; reject** |
| `server/searchHistoryRouter.ts`: import tRPC from `./_core/trpc` | File absent. No current requirement or verified data contract justifies restoring this legacy router. | **Not applicable** |
| `server/taskRouter.ts`: rename legacy artifact generators and auto-generate STL/G-code | File absent. The patch supplies generic dimensions and FDM defaults (`200`, `60`, `50`) and calls automatic lattice STL/G-code generation. Those defaults are not Ti-6Al-4V LPBF parameters and bypass the current external-job, machine/material, dry-run, review, and build-to-test gates. | **Conflicts with real-R&D boundaries; reject** |
| `server/taskRouter.ts`: adapt research-paper generator signature | File absent and unrelated to the confirmed Vercel root-output failure. | **Not applicable** |
| `shared/agents.ts`: add `generateAgentCryptoHash()` | File exists, but the current source-backed adapter already exports this unused compatibility function. The patch’s repeated seed output is not a cryptographic evidence hash and must not be used for provenance or security. | **Already represented; no change** |

## Confirmed Vercel issue

The external alias is not failing because these legacy TypeScript imports are missing. The build completes, but the public root is mapped to the server bundle instead of `dist/public/index.html`. The current project’s build intentionally produces both `dist/public` for the React client and `dist/index.js` for the long-running Express server. Vercel requires a deliberate deployment architecture: either an appropriate serverless adapter and route map for the full stack, or a separated frontend deployment pointing to a separately hosted backend. Simply selecting the server bundle as the static output exposes source structure and does not run the Boardroom backend.

A passive scan of the 372,628-byte public bundle found no high-confidence API-key-shaped values or private-key markers. It did expose server implementation and environment-variable identifiers including database, JWT, OAuth, managed Forge, owner, port, and ElevenLabs configuration names. Environment-variable names are not secret values, but their presence confirms that the Node server bundle—not the intended client build—was published at the public root.

The Axi Sovereign project already has managed Manus hosting with its database, authentication, object storage, SSE Boardroom route, scheduled Hive callback, and custom-domain support. Moving this full stack to Vercel would be a separate deployment project with compatibility risk; it is not necessary to operate the current live site.

## Decision

No patch hunk is accepted into the current codebase. The supplied patch and two deployment records are preserved as provenance. No application source, database record, secret, DNS record, domain, schedule, or external deployment was changed by this assessment.

## References

[1]: https://manus.im/share/file/fcc9cd06-68b0-430b-a1a3-3d052faadf27 "Shared Vercel deployment-status JSON"
[2]: https://manus.im/share/file/a69b56d4-1d7a-4a89-8394-a0824ab9b198 "Shared Vercel build-log excerpt"
[3]: https://ktpcontractings-rgb-sovereign-board-tau.vercel.app/ "Reported Vercel production alias"
