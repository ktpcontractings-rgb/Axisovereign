# Axi Sovereign, LLC — Future Owner-Controlled Infrastructure Migration Runbook

**Document status:** Planning and control framework only.  
**Prepared by:** Manus AI  
**Last updated:** 2026-08-28  
**Scope:** A future, owner-authorized migration from the clean managed recovery candidate to infrastructure selected and controlled by Axi Sovereign, LLC.

> **No owner-controlled server, database, object store, identity provider, worker fleet, or production DNS cutover is represented as deployed by this document.** This is a migration procedure to be performed only after a target environment is provisioned, independently secured, tested, and explicitly approved.

The current recovery candidate is a clean environment. It does not represent historical production data, prior uploads, credentials, Dynamic Root source, patent materials, manufacturing results, simulations, machine-ready G-code, or completed technical-package delivery. Any future migration must preserve that boundary rather than treating a database export as proof that historical materials were recovered.

## 1. Migration principles and scope boundary

The migration goal is **portability with evidence continuity**, not a claim of self-hosting already achieved. A destination should receive a source-controlled application build, an explicitly scoped database export, an object inventory, verified checksum manifests, and an audit export. It must not receive raw historical screenshots, exposed credentials, confidential recovery artifacts, or source material not approved for transfer.

| Principle | Required operating control | Prohibited inference |
|---|---|---|
| Fresh-environment separation | Export only the current clean database and current managed object inventory after review. | That historical production data or confidential materials were restored. |
| Least privilege | Create distinct destination roles for database migration, object transfer, application runtime, audit review, and break-glass recovery. | That all operators should receive administrative credentials. |
| Evidence continuity | Carry SHA-256 identifiers, frozen technical-package manifests, forensic/ledger exports, and third-party provenance receipt metadata. | That any hash proves technical validity, legal sufficiency, safety, performance, ownership, or patent status. |
| Secrets isolation | Transfer secret *references* and rotate destination credentials; never export plaintext secret values in source, tickets, manifests, or logs. | That a source control history or recovery archive is an acceptable secret store. |
| Staged cutover | Rehearse restore and permissions in a non-public destination before a limited production cutover. | That a successful file copy alone establishes availability or security. |

The database procedure must be treated as a controlled logical migration. MySQL documents that `mysqldump` produces SQL statements capable of reproducing database object definitions and table data, but it also identifies privilege requirements and scale limitations; it is not a substitute for a restore rehearsal or a backup strategy sized to the actual destination. [1]

## 2. Preconditions and stop conditions

The following gates must all be satisfied before any data-transfer command, external DNS update, or identity cutover is approved. “Owner” below means the authorized Axi Sovereign, LLC decision maker; this runbook does not determine corporate authority, IP rights, legal sufficiency, or contract effect.

| Gate | Required evidence | Stop if |
|---|---|---|
| Destination ownership and access | Named owner, security operator, platform administrator, and emergency contact; documented key custody. | The target account, host, or identity authority is ambiguous. |
| Environment design | Written target diagram separating public application, private database, private object storage, secrets manager, audit archive, and external/local engineering worker. | A production database or object store would be publicly reachable without an approved access design. |
| Data-transfer inventory | Reviewed table list, object manifest, exclusions list, counts, byte totals, and source/destination checksums. | Any raw historical artifact, secret, sensitive screenshot, or unclassified upload appears in scope. |
| Identity plan | Destination OAuth/OIDC issuer, redirect URIs, role mapping, session invalidation plan, and administrator enrollment path. | The cutover would reuse a managed-platform session key or accept unverified redirect URIs. |
| Rollback plan | DNS rollback, app rollback, database restore point, object-transfer checkpoint, and named decision authority. | Rollback depends on untested manual improvisation. |
| Validation rehearsal | Non-public restore completed against a destination test environment and independently checked. | Counts, manifests, permissions, or smoke tests disagree. |

OAuth migration is a security architecture change, not a cosmetic configuration update. OAuth guidance calls for protected redirect handling, transaction-bound protection such as PKCE or OpenID Connect nonce handling where applicable, end-to-end TLS, and least-privilege/audience-bound tokens. [4] The destination identity provider and application must be tested with a new registration; existing managed-session material must not be copied or reused.

## 3. Target architecture to provision before migration

The intended architecture supports a small public application tier and separate controlled data and engineering boundaries. A future destination may use owner-managed hardware, a private cloud, or a third-party environment selected by the owner. That selection remains open. The managed candidate must continue to run separately until validation succeeds.

| Plane | Future destination responsibility | Minimum migration evidence |
|---|---|---|
| Application edge | TLS termination, reverse proxy, rate limits, DNS, health checks, and versioned deployment rollback. | A non-public staging URL, certificate plan, and rollback procedure. |
| Application runtime | Node/TypeScript application with runtime-only service identity and no embedded credentials. | Reproducible build artifact, dependency lockfile, configuration inventory, and startup smoke test. |
| Identity and authorization | Owner-selected OAuth/OIDC provider; admin/user roles; short-lived sessions and revocation process. | New client registration, approved redirect URIs, role mapping, and login/logout test. |
| Data plane | MySQL-compatible database under private network access and managed backup/restore. | Schema migration history, logical export checksum, row-count comparison, and restore rehearsal. |
| Object plane | Private object storage for allowed current uploads and evidence artifacts, with inventory/checksum export. | Object-key inventory, version/retention setting record, and source/destination checksum comparison. |
| Audit plane | Append-only or otherwise tamper-evident export storage for forensic events, ledger entries, manifest records, and migration logs. | Ordered event export, hash-chain verification result, retention owner, and reader access list. |
| External/local engineering plane | Separately administered CAD/mesh/solver/slicer/machine-review environment, never the public application container. | Executor identity, tool/version record, input/output checksums, parameter manifest, controlled log reference, and receipt record. |

The current managed deployment is not the place to run resource-intensive or machine-affecting workloads. A future external/local worker must record actual tool and environment identity through the provenance receipt model, while the application preserves only the reviewed metadata and verified artifact references. It must not claim that the managed app executed the work.

## 4. Database export, restore, and verification procedure

The migration operator should create a destination **test** database first. Do not point the public application or production domain at it. Record the command version, source database engine/version, time window, privileged role used, database/schema names, dump checksum, and export operator in the private migration log. Never put connection strings or passwords in this runbook, source control, chat, or a public ticket.

> MySQL states that logical backups generated by `mysqldump` contain SQL statements to reproduce object definitions and table data. It also notes that restore requires the privileges needed to execute the statements in the dump. [1]

| Step | Controlled action | Verification evidence |
|---|---|---|
| 4.1 Scope review | Enumerate active tables and exclude legacy compatibility/archive materials, raw confidential uploads, and any table not approved for transfer. | Signed-off schema/table scope list and exclusion log. |
| 4.2 Consistent export | Use a least-privileged migration role and a consistent logical-export method appropriate to the source database and its transaction model. | Export timestamp, tool/version, command *template without secrets*, byte count, SHA-256, and error output review. |
| 4.3 Protected transfer | Encrypt in transit and at rest; place export only in controlled staging storage with expiry/retention settings. | Source and destination object checksum/size match and access-log review. |
| 4.4 Test restore | Restore only into the non-public destination test database. Apply schema migrations in recorded dependency order. | Restore log, migration IDs, row counts by table, and application schema compatibility check. |
| 4.5 Integrity review | Compare key counts and deterministic hashes where practical; review frozen technical-package manifest hashes and audit chain order. | Comparison report, exceptions list, and accountable reviewer sign-off. |
| 4.6 Production preparation | Create a final restore point and repeat the proven export/restore procedure in the approved production database during a defined window. | Final export hash, final restore report, and explicit cutover approval. |

Do not include database users or grants in a general application export unless the destination plan specifically calls for a separately reviewed identity migration. The destination should create new least-privileged roles rather than importing broad privileges. MySQL’s own documentation identifies distinct privileges needed for dumping and reloading objects, which reinforces the need to scope migration roles narrowly. [1]

## 5. Object storage and integrity procedure

The object migration is an inventory-and-verification task. The data team must list each allowed object key, classification, source record ID, byte size, content type, source SHA-256 where recorded, current storage locator, destination locator, transfer timestamp, and result. Excluded source items must be marked “excluded” without copying their bytes.

Amazon S3 documents checksum verification during the object lifecycle and supports checksum algorithms including SHA-256. It also describes integrity reports for checksum operations at scale. [2] Equivalent controls should be selected if the destination object store is not S3-compatible.

| Object class | Transfer rule | Destination handling |
|---|---|---|
| Current verified Vault artifacts | Transfer only when listed in an owner-approved inventory and preserve recorded checksum/metadata. | Private storage; application access through authorization-checked, expiring retrieval paths. |
| Current pending/rejected Vault records | Preserve status and metadata only if approved for migration; do not treat a status as technical validation or release. | Private quarantine/review area with restricted access. |
| Frozen package manifests and provenance receipts | Export database records and ledger entries; do not create a public file-delivery portal from them. | Private audit/evidence store with retention and reader roles. |
| Historical screenshots or exposed credentials | **Do not transfer, open, OCR, render, or republish.** Follow containment and credential rotation procedures separately. | Excluded; record only the existing containment decision. |
| Dynamic Root materials | **Do not transfer unless the owner supplies a separately approved confidential source/test package and destination security plan.** | Excluded by default; never put in a public application bucket or general migration archive. |

No object may be considered “validated” merely because a checksum matches. Integrity confirms that compared bytes match; it does not establish engineering performance, safety, ownership, trade-secret status, patent scope, legal entitlement, or fabrication readiness.

## 6. Application, identity, and secrets transition

The target application should start with disabled public traffic, a dedicated destination configuration, and a new application identity. The owner must approve the service names, domains, redirect URIs, recovery contacts, and administrator enrollment before cutover.

| Control | Destination requirement | Verification |
|---|---|---|
| Secrets manager | Store destination-only database, storage, OAuth, signing, and integration secrets outside source code. Centralize ownership, access controls, rotation, and audit logging. | Role-access review and no-secret source scan. |
| Secret rotation | Treat existing managed credentials as non-portable; create new destination credentials and revoke/rotate old values according to a documented sequence. | Rotation record with timestamps and service verification. |
| OAuth/OIDC | Register a new client, allow only explicit HTTPS redirect URIs, retain state/nonce or PKCE protections as applicable, and restrict resource/token audiences. | New login, logout, session-expiry, non-admin denial, and admin-role tests. |
| Storage authorization | Keep objects private by default; authorize retrieval per resource and role. | Attempted anonymous/non-admin access is denied. |
| Logs | Redact secrets and sensitive identifiers; retain event time, actor, action, resource, and outcome needed for audit. | Security review of representative logs. |

OWASP recommends centralized and standardized secret management, least-privilege access, lifecycle controls such as rotation/revocation/expiration, and secure auditing. [3] The procedure must transfer **configuration requirements**, not secret values. If an incident response or exposure is suspected, rotate before cutover rather than assuming a copied secret remains safe.

## 7. Audit, ledger, package-manifest, and provenance continuity

The destination must preserve the distinction between an integrity record and a factual conclusion. The migration package should therefore include exports of the following active records, each with table/schema version, export timestamp, source count, and checksum:

| Record family | Destination verification |
|---|---|
| Forensic events and Truth Ledger entries | Verify order, `previousHash` continuity where applicable, event hash field presence, and count. Investigate gaps; do not silently re-chain or overwrite values. |
| Vault document metadata | Verify document record IDs, filename metadata, classification, SHA-256, status, and storage-migration mapping. File access remains restricted. |
| License packages, artifact links, and frozen manifests | Verify package number/version, package metadata hash, frozen manifest hash, and artifact ID/checksum snapshot. A changed artifact set must use a new superseding package record. |
| Independent prototype engagements and returned evidence | Verify named independent fabricator/originator, limited purpose, package-manifest hash, and preserved artifact snapshot. Do not re-label a third-party receipt as Axi Sovereign testing or manufacturing. |
| External-tool provenance receipts | Verify source/result hashes, input/parameter manifests, tool/vendor/version, executor reference, log reference, and explicit result classification. Do not infer tool execution or result validity from a receipt alone. |

If a restored record’s hash does not match its recorded source field, stop use of that record, preserve the discrepancy, and open a human review item. Do not repair the value in place or rewrite an audit event to make verification pass.

## 8. Cutover and rollback sequence

Domain changes are the final operational step, not the migration mechanism. The current `axisovereign.com`/`www.axisovereign.com` bindings must remain untouched until the replacement environment passes the controlled validation below and the owner explicitly authorizes the change.

1. Deploy the destination application to a non-public staging endpoint with destination identity, storage, and database configuration.
2. Run functional and security checks: authentication, non-admin denial, administrator workflows, Vault ingestion/review, immutable package manifest gate, provenance receipt gate, audit export, and controlled object authorization.
3. Compare staging database/object/audit inventories with the final approved export. Resolve every discrepancy or formally exclude it.
4. Create a final managed-environment checkpoint and destination restore point. Record build identifiers, schema migration IDs, export checksums, and the rollback decision owner.
5. Obtain explicit owner authorization for a limited production cutover. No DNS record should be guessed from a `manus.space` address or a historical configuration.
6. Use the exact domain/DNS instructions supplied by the destination platform or hosting control plane. Preserve existing MX, SPF, DKIM, DMARC, and unrelated registrar records unless the owner has separately approved a mail change.
7. Validate apex and `www` HTTPS behavior, application login, administrator and non-administrator authorization, storage access, audit logging, and rollback readiness.
8. If validation fails, restore the previously documented DNS/application configuration, stop public traffic to the new destination if necessary, retain migration artifacts for investigation, and do not discard the managed recovery candidate.

## 9. Current status and owner decisions still required

| Area | Current state | Owner action required before cutover |
|---|---|---|
| Owner-controlled infrastructure | Not provisioned or validated in this recovery record. | Select a target environment and accountable operators. |
| External/local engineering worker | Architecture/provenance receipt only; no worker is connected or operated by this deployment. | Provide target host/tool/machine/material/safety and access model for a separate implementation. |
| Dynamic Root | Owner-attested as validated; no canonical complete reproducibility package is available in the recovery candidate. | Supply separately approved confidential source/test evidence and destination controls before any migration or operationalization. |
| Managed LLM capability | The continuity protocol remains the safe fallback; no dynamic provider recovery is represented by this runbook. | Decide whether restored dynamic generation is a cutover requirement and test it separately, without sensitive source material. |
| Domain/DNS | No custom-domain or registrar change has been made. | Give explicit authorization only after destination validation and exact target records are supplied. |

## References

[1] [MySQL, “mysqldump — A Database Backup Program.”](https://dev.mysql.com/doc/en/mysqldump.html)  
[2] [Amazon Web Services, “Checking object integrity in Amazon S3.”](https://docs.aws.amazon.com/AmazonS3/latest/userguide/checking-object-integrity.html)  
[3] [OWASP Cheat Sheet Series, “Secrets Management Cheat Sheet.”](https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html)  
[4] [OWASP Cheat Sheet Series, “OAuth 2.0 Protocol Cheat Sheet.”](https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html)
