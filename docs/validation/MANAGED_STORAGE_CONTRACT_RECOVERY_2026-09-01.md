# Managed Storage Contract Recovery — 2026-09-01

The reconstructed `server/storage.ts` initially used a legacy JSON endpoint, `POST /v1/storage/put`, which returned HTTP 404 during the opportunity package upload. The repair uses the current multipart pattern: `POST /v1/storage/upload?path=<normalized-key>`, bearer authorization in the request header, and a `FormData` field named `file`. The returned storage URL is persisted with the normalized key.

The platform’s file-storage capability and intended server-side use are described in the official Manus cloud-infrastructure documentation: <https://manus.im/docs/website-builder/cloud-infrastructure>.

The exact multipart helper pattern was corroborated against a publicly visible Manus-generated `server/storage.ts` implementation: <https://huggingface.co/Felipe2231/impulso-digital-site/blob/main/server/storage.ts>.

The repaired adapter was verified with a mocked contract test and a live upload. The uploaded technical-package object returned HTTP 200 on retrieval, and its downloaded SHA-256 matched the Vault record: `61a1235a942b05bc4478e44a7f6aa86b9ee5d250d456071dcc66a7d0ea550a22`.

These references establish implementation provenance only; the application test suite and live hash comparison are the acceptance evidence for this project.
