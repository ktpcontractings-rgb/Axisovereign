# Axi Sovereign, LLC — Deployment Readiness

## Recovery posture

This is a **clean rebuild**, not a restoration of the prior production database. The verified sanitized Axi-Sovereign source archive informed the architecture, route intent, data model, and recovered agent roles. No files are copied from the raw public repository, and no historical database rows, storage objects, session transcripts, passwords, API keys, or deployment credentials are included in this project.

## Included recovery scope

| Capability | Status in the clean rebuild | Data posture |
|---|---|---|
| Public Axi Sovereign, LLC landing experience | Implemented | Public content only |
| Boardroom sessions and recovered agent profiles | Implemented | Fresh per-user sessions |
| AI-assisted Boardroom response | Implemented server-side | Requires managed model availability; no client-side key exposure |
| Vault ingestion and SHA-256 integrity record | Implemented | New objects only; administrator-restricted |
| Truth Ledger and forensic event chain | Implemented | Begins at clean recovery genesis |
| Archived Boardroom transcripts | Implemented | New transcripts only; stored through managed object storage |

## Excluded historical data

Historical user records, previous Vault files, original transcripts, live database rows, prior external API keys, and historical uploads are not available in this new database. The interface communicates this boundary explicitly and must continue to do so unless independently verified recovery material is later supplied.

## Credential rotation and reconnection checklist

| System | Required action before production use | Owner decision |
|---|---|---|
| Manus OAuth | Confirm the correct workspace and access policy; test administrator access. | Required |
| Managed LLM service | Confirm the available model catalog and set appropriate model/cost controls before wider use. | Required |
| Object storage | Perform an administrator Vault upload, verify the returned object URL, and test access policy. | Required |
| External AI seats / APIs | Do not restore prior keys. Create new provider keys only after a reviewed integration design. | Optional |
| Voice / transcription services | Reconnect only with newly issued credentials and explicit retention policy. | Optional |
| Email, webhooks, notifications | Rebuild each integration from fresh credentials; validate destination and least privilege. | Optional |

## Temporary deployment validation

Before any custom-domain change, validate the temporary Manus URL with the following tests:

1. Confirm the landing page, `/boardroom`, `/agents`, `/vault`, `/ledger`, and `/recovery` routes render correctly.
2. Sign in as the workspace owner and confirm the Boardroom can create a new session and preserve a new message.
3. Confirm a non-administrator cannot ingest a Vault document.
4. As the administrator, upload a non-sensitive test document under 5 MB; verify its SHA-256 record, storage location, and new ledger event.
5. Archive a new Boardroom session and verify the transcript object and fresh forensic event.
6. Re-run `pnpm check` and `pnpm test` before creating a deployment checkpoint.

The completed temporary-deployment evidence is recorded in `TEMPORARY_DEPLOYMENT_QA.md`. Dynamic managed Boardroom generation should be revalidated before cutover if it is required at launch. Until then, the application preserves fresh messages and returns a clearly labeled non-generative continuity protocol rather than implying that any agent advice was generated.

## Custom-domain cutover

Do not change `axisovereign.com` or `www.axisovereign.com` until the temporary deployment tests pass. Once approved, open the recovered project’s **Settings → Domains** area and connect both hostnames using the project-specific DNS values displayed there. In the registrar control panel, update only the website records for `@` and `www`; preserve MX, SPF, DKIM, DMARC, and other unrelated DNS records. Verify both hostnames on the temporary deployment before making either hostname canonical.
