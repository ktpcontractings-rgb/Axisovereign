# Original Axi Sovereign Neon Database Discovery

**Status:** Historical production source located and preserved read-only  
**Inspection date:** 2026-09-02  
**Project:** `hidden-butterfly-74782380`  
**Branch:** `production` (`br-delicate-water-aqldjuv0`)  
**Database:** `neondb`  
**Branch state:** Archived  
**Repository alignment:** The Neon project and the original repository were both created on 2026-05-20.

## Surviving original records

| Data domain | Rows |
|---|---:|
| Agents | 42 |
| Boardroom sessions | 89 |
| Boardroom messages | 11,507 |
| Meeting transcripts | 25 |
| Session summaries | 35 |
| Standing directives | 8 |
| Research sprints | 156 |
| Research tasks | 52 |
| Research handoffs | 52 |
| Monetized ideas | 49 |
| Patent candidates | 52 |
| Projects | 23 |
| Vault documents | 9 |
| Forensic log | 2,001 |
| Truth Tax ledger | 502 |
| Users | 1 |

The roster includes the original active **SIGMA** and **Archimedes** records and 40 additional active profiles. The surviving agent table retains slug, name, title, division, specialty, protected system prompt, cryptographic hash, status, avatar color, sort order, and timestamps.

## Truth Tax clarification

The historical `truth_tax_ledger` contains 476 `forensic_verification` events and 26 `quantum_validation` events dated from 2026-06-05 through 2026-08-22. These entries contain no amount values. This ledger is a historical verification ledger and must not be conflated with the owner-described LiDAR monitoring business model or its proposed recurring 1%-of-asset-value pricing.

## Preservation backup

A complete PostgreSQL 17 custom-format database dump and a schema-only SQL snapshot were created through a read-only connection and stored outside the deployable project tree with owner-only file permissions.

| File | Size | SHA-256 |
|---|---:|---|
| `axi-sovereign-original-neon-20260902.dump` | 6.8 MB | `aa515da4a1ee2d27ead5dafcccf12928628d4b91682b91788ef7aa1733f9196e` |
| `axi-sovereign-original-neon-schema-20260902.sql` | 108 KB | `9e14b1e2b0d67fe42abbae5019dc9f1d7ec68ee90668321fec59c0aa6092edf1` |

Local protected path: `/home/ubuntu/axi-original-neon-preservation/`

No Neon record, branch, schema, endpoint, role, or credential was modified. The preserved local dump remains the read-only source of truth for selective restoration.

## Restored continuity status

The original **42 active agent profiles**, **89 Boardroom sessions**, **11,507 Boardroom messages**, and **25 meeting transcript records** have now been restored into the current managed database through owner-scoped, idempotent imports. Each imported record retains an original Neon identifier, a local provenance reference, and the available original timestamps. Protected agent system prompts remain server-side and are excluded from the browser roster contract.

| Imported domain | Source rows | Verified imported rows | Runtime policy |
|---|---:|---:|---|
| Agents | 42 | 42 | Active original directory; one transition-only profile is excluded from original-runtime selection |
| Boardroom sessions | 89 | 89 | Imported inactive; historical `originalIsActive` retained so history cannot replace the present live room |
| Boardroom messages | 11,507 | 11,507 | Preserved without truncation; `content` widened to `LONGTEXT` after two original records exceeded MySQL `TEXT` |
| Meeting transcripts | 25 | 25 | Archive metadata, chain hashes, and original object pointers preserved; object availability remains to be verified |

The largest restored original message is **96,839 characters**. The bounded import receipt records exact counts, pre-import snapshot table names, owner mapping, active-session policy, and the three source-file checksums without message bodies or system prompts. The session, message, and transcript COPY-file SHA-256 values are respectively `95c82c5a4d6d9c847179f4545f48696569a362d1da63a9a2263299c3b4f5bab8`, `58b8cad76781653adceee2986bbf0d5201a1bcea35932277142a552a6c19ef2e`, and `10edf4f11d37dc04f3893ef428b9c1a469cea2ed0fb1dbd1258b38ed94920766`.

TypeScript, **73 regression tests across 24 test files**, and the production build passed after restoration. Desktop and mobile views of the canonical `/boardroom` route were rechecked: the current live room remained active; SIGMA, Archimedes, and the complete 42-agent summon directory remained present; session history, archive, files, voice controls, and the mobile composer remained reachable. The temporary failed-import diagnostic was removed after remediation so confidential historical message text was not retained in a local terminal log.

## Restoration boundary

The historical Neon database is the canonical source for original agent identities, Boardroom history, transcripts, research records, Vault metadata, forensic events, standing directives, projects, and related continuity data. Remaining work is deliberately domain-by-domain: verify original transcript/Vault object availability; then assess research sessions/tasks/handoffs, standing directives, projects, forensic events, and the historical Truth Tax ledger through reversible adapters. Password hashes, API keys, and other authentication material must not be copied into the reconstructed application. Historical instructions or commercial/performance claims remain records, not present authority or independently verified facts.
