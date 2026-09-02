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

No Neon record, branch, schema, endpoint, role, or credential was modified. No database content has yet been imported into the current recovery database.

## Restoration boundary

The historical Neon database is the canonical source for original agent identities, Boardroom history, transcripts, research records, Vault metadata, forensic events, standing directives, projects, and related continuity data. Migration into the current deployment must be additive, reversible, owner-scoped, and provenance-preserving. Password hashes, API keys, and other authentication material must not be copied into the reconstructed application.
