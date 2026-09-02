# Manus Shared Vercel Build Log

**Source URL:** `https://manus.im/share/file/a69b56d4-1d7a-4a89-8394-a0824ab9b198`  
**Shared filename:** `2026-09-02_09-18-27.472957161_vercel_get_deployment_build_logs_32efafd3.txt`  
**Review mode:** Passive browser inspection; no downloaded code executed

The shared file is an errors-filtered Vercel build-log excerpt associated with the supplied deployment record. It reports a Vite warning that some minified chunks exceed 500 kB, then reports `dist/index.js` at 363.9 kB, successful bundling, and `Build Completed in /vercel/output [37s]`.

| Observation | Classification |
|---|---|
| Chunk-size message | Performance warning, not a build failure |
| Server bundle | `dist/index.js`, reported 363.9 kB |
| Build result | Completed successfully |
| Output location | `/vercel/output` |

This log corroborates the first shared file’s `READY` deployment state. It does not prove that frontend routing, serverless API routes, database access, authentication, storage, or agent workflows function at runtime. It is separate from the uploaded source patch and does not itself authorize applying any patch hunk.
