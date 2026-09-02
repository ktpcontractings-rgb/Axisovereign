# Manus Shared Vercel Deployment Record

**Source URL:** `https://manus.im/share/file/fcc9cd06-68b0-430b-a1a3-3d052faadf27`  
**Shared filename:** `2026-09-02_09-16-39.205264179_vercel_get_deployment_171cbde5.json`  
**Review mode:** Passive browser inspection; no code or downloaded artifact executed

The shared file is a Vercel deployment-status response, not a repository export and not the source patch itself. It reports:

| Field | Reported value |
|---|---|
| Deployment ID | `dpl_3ePWeULHRMR9qu8v41WNAzXMbfjw` |
| Project ID | `prj_MxdLSfMmL2oRMZ5de20QuXvRk5a1` |
| Project name | `ktpcontractings-rgb-sovereign-boardroom-vault-e5qf` |
| Framework | `vite` |
| Target | `production` |
| Type | `LAMBDAS` |
| Region | `iad1` |
| State | `READY` |
| Deployment URL | `ktpcontractings-rgb-sovereign-boardroom-vault-e5qf-2wrag3mun.vercel.app` |
| Aliases | `ktpcontractings-rgb-sovereign-board-tau.vercel.app`; `ktpcontractings-rgb-sovereig-theodore-lewis-pridemores-projects.vercel.app` |
| Creator username | `ktpcontractings-rgb` |

`READY` establishes only that Vercel marked this deployment ready. It does not establish that the frontend routes, tRPC/API backend, database, authentication, storage, Boardroom, agents, or custom-domain behavior function correctly. The uploaded patch must therefore be reviewed against the actual source and runtime contract independently of this deployment-status file.

## Runtime verification

The deployment-specific URL redirected to Vercel authentication, indicating deployment protection. The reported public alias `https://ktpcontractings-rgb-sovereign-board-tau.vercel.app/` did not render the Axi Sovereign interface. It served a large JavaScript server bundle as plaintext beginning with compiled `server/_core/index.ts`, authentication, database, and schema code.

This is a confirmed output/routing misconfiguration. The `READY` deployment and successful build log are real, but the public alias is not a functioning Boardroom application. Serving the server bundle at `/` also exposes internal implementation details and should not be treated as a valid production deployment. No login was attempted, no configuration was changed, and no code from that deployment was executed.
