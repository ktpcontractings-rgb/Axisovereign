# Phase Four Cross-Engine Rehearsal Report

**Date:** 2026-12-07  
**Scope:** Disposable MySQL 8.4 source to disposable PostgreSQL 17 target  
**Production status:** MySQL/TiDB production wiring unchanged; no production URLs, secrets, data, DNS, deployment, or checkpoint used.

## Result

**PASS for the bounded synthetic cross-engine rehearsal.**

The rehearsal used the actual `mysql2` source driver, the actual `pg` target driver, the Phase Four `prepareMigrationPlan()` preflight planner, canonical payload hashing, and `reconcile()`.

| Measure | Result |
|---|---:|
| Synthetic source rows extracted from MySQL | 7 |
| Approved imports | 4 |
| Quarantined rows | 2 |
| Excluded rows | 1 |
| PostgreSQL target rows written in transaction | 4 |
| Reconciliation | PASS |
| Target transaction | Rolled back |
| Temporary target schema absent after rollback | PASS |

Extraction hash: `d533e70358a7442da63baa416ed2bb782e009e0f64479f23d53f180deb37d1a1`  
Manifest hash: `ab375de8fa855a3b27dee42d629af1f4231c2f6f5fc3721dff4ffcefb497f357`

## Negative-case behavior

The first run intentionally exposed a fixture error: both synthetic users were mapped to the same destination principal. The planner returned `PREFLIGHT_BLOCKED:DUPLICATE_DESTINATION` before any PostgreSQL target transaction began. The fixture was corrected so each source identity had a distinct deterministic principal destination; the planner was not weakened.

## Validation commands

- `pnpm check` — PASS before and after the harness change.
- `pnpm tsx scripts/validate-phase4-cross-engine.ts` with explicit disposable `PHASE4_TEST_MYSQL_URL` and `PHASE4_TEST_DATABASE_URL` — PASS.
- `git diff --check` — PASS.
- Disposable MySQL/PostgreSQL containers — removed; cleanup verification PASS.

## Files

- `/home/ubuntu/hive-cc-recovery/scripts/validate-phase4-cross-engine.ts`
- `/home/ubuntu/hive-cc-recovery/package.json`
- `/home/ubuntu/reports/axi-rnd-phase1-20261206/phase4-cross-engine-rehearsal-report.md`

## Limits

This is synthetic data and a disposable engine-compatibility rehearsal. It does not establish complete source-family coverage, authoritative principal/matter mappings, production PostgreSQL role/RLS posture, backup/restore readiness, application cutover readiness, or permission to migrate. Production remains on MySQL/TiDB and the production migration hold remains active.
