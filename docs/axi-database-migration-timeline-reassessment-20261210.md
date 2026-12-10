# Axi-Sovereign database migration timeline reassessment

**Review date:** 2026-12-10
**Production database:** MySQL/TiDB remains unchanged
**Migration status:** Prepared and rehearsed in bounded form; production cutover remains on hold
**Decision basis:** Current lattice and drone progress, Phase 4 rehearsal report, existing Hive contracts, and the attached portfolio roadmap

## Decision

Do not resume a production database migration yet. Continue the migration as a preparation and architecture lane while the lattice and drone projects establish stable evidence namespaces, register fields, reviewer boundaries, and repeatable internal outputs.

The current R&D progress is enough to refine the evidence model. It is not enough to justify a production cutover. The Phase 4 result was a bounded synthetic MySQL 8.4 to PostgreSQL 17 rehearsal. It passed its stated rehearsal scope but did not establish source-family completeness, production role/RLS posture, authoritative mappings, backup/restore readiness, or application cutover readiness.

## Current project position

### Lattice design

The new lattice lane has a controlled baseline ID and revision, but Checkpoint A remains `PENDING / NOT PASSED`. Topology, feature convention, units, coordinate system, design parameters, execution identity, owner acceptance, and technical acceptance remain open.

The immediate lattice outputs are the Checkpoint A closure packet and technical review schedule. No geometry, FEA, fabrication, physical validation, external disclosure, or filing is authorized by the current state.

### Drone weld inspection

The drone project has a separate mission and evidence namespace. Its first bounded outputs are a Baseline Evidence Register v1, System Interface Map v1, and a smallest reproducible synthetic demonstration.

The synthetic audit passed namespace-isolation and synthetic-versus-physical boundary checks. Reviewer identity, physical calibration, custody receipts for real files, qualified NDE ground truth, and field performance remain open. No flight, swarm command, inspection certification, or external release has occurred.

### Migration

The disposable cross-engine rehearsal passed with seven synthetic source rows, four approved imports, two quarantined rows, one excluded row, four transactional target writes, reconciliation success, and rollback cleanup. The rehearsal also demonstrated fail-closed duplicate-destination detection.

That result is a reusable engineering asset. It is not permission to migrate production data. Production remains on MySQL/TiDB.

## Why the migration timeline changes

The attached portfolio roadmap separates the Axi-Sovereign Evidence Core from the lattice/materials and physical-inspection product tracks. That separation should be reflected in the migration plan.

The migration must preserve product-line and source-family boundaries before it moves data. A lattice design record, a drone inspection record, a historical source export, a synthetic test result, and a practitioner review must not become one undifferentiated record family in the target database.

The Master Evidence Register is therefore a dependency for migration design, not a reason to cut over immediately. Its project namespace, source class, evidence class, custody receipt, reviewer, and authorization fields need to be stable enough to map into the target schema.

## Revised timeline

### Phase M0 — Maintain production and preserve migration assets

**Timing:** Now through the first R&D evidence milestones
**Status:** Active

Keep MySQL/TiDB as the production system. Preserve the Phase 4 rehearsal, migration manifest, quarantine rules, duplicate-target checks, rollback behavior, and disposable cleanup evidence.

Do not change production connection strings, secrets, DNS, deployment flags, schedules, or live database data. Do not run Neon or another target against production data.

**Exit criteria:**

- Production wiring remains unchanged.
- The cross-engine rehearsal remains reproducible from disposable inputs.
- The migration hold and its reasons are recorded.
- No unreviewed migration script is presented as production-ready.

### Phase R1 — Advance the two R&D tracks in parallel

**Timing:** Immediate next work
**Status:** Active

For the lattice, run the bounded Checkpoint A definition sessions. For drone inspection, run the first bounded architecture and evidence-register cycle. Keep separate mission keys, evidence registers, hashes, owners, and reviewers.

**Lattice exit criteria:** Checkpoint A passes only after its topology, feature convention, units, parameters, provenance, execution identity, owner disposition, and technical review are complete.

**Drone exit criteria:** Baseline Evidence Register v1 and System Interface Map v1 exist with namespace validation, receipt requirements, explicit gaps, and synthetic/physical boundaries recorded.

Progress in either project must not be used as technical evidence for the other.

### Phase E1 — Stabilize the shared Evidence Core contract

**Timing:** Begin in parallel with R1; complete before migration mapping is refreshed
**Status:** Design and contract work only

Define the Master Evidence Register fields required by the attached roadmap. At minimum, the contract should distinguish:

- product line and project namespace;
- source family and source class;
- mission and register identity;
- original bytes and SHA-256 receipt;
- parameter, unit, coordinate, and calibration context;
- derived-input and output hashes;
- reviewer identity and disposition;
- superseding corrections;
- authorization state; and
- prohibited interpretations.

Map the lattice and drone structures into this common contract without merging their technical claims or acceptance rules.

**Exit criteria:** Versioned register contract, field ownership, namespace uniqueness rules, cross-project rejection tests, and a decision on which fields are required, optional, deferred, or quarantined.

### Phase M1 — Refresh the migration manifest from the stabilized contract

**Timing:** After E1 and after both R&D tracks produce their first register versions
**Status:** Not ready to start production mapping

Update the source-to-target mapping for product-line and evidence-register fields. Keep historical exports, synthetic fixtures, lattice design records, and drone inspection records in distinct target classes or tables as required by the reviewed model.

Re-run source accounting, duplicate-target detection, quarantine disposition, type-conversion review, principal/matter mapping review, and idempotency analysis.

**Exit criteria:**

- Every source family has an explicit disposition.
- Every target table and column has an owner and type-conversion rule.
- Cross-project namespace collisions fail closed.
- Quarantine custody, retention, access, audit, and promotion rules are reviewed.
- Representative records reconcile without unsupported classification.

### Phase M2 — Disposable and non-production rehearsal

**Timing:** After M1; separately authorized

Run the expanded rehearsal only against disposable or explicitly approved non-production endpoints. Include representative lattice and drone register records, evidence receipts, superseding corrections, reviewer states, quarantined records, and rollback/restart failure injection.

Do not use real production records until endpoint identity, role privileges, TLS validation, backup/restore, and rollback procedures are separately approved.

**Exit criteria:**

- Schema and data reconciliation pass for each approved source family.
- Restart, connection-loss, duplicate-destination, and transaction-rollback tests pass.
- Scope and role tests deny cross-project or cross-owner access.
- Audit receipts survive correction and supersession tests.
- Application reads and writes are verified against the target in a controlled non-production environment.

### Phase M3 — Production readiness review

**Timing:** Only after M2 and after R&D evidence contracts are stable

Prepare, but do not execute, a production cutover plan. It must cover authoritative source counts, final manifest hash, backups, restore proof, TLS and role verification, application compatibility, migration window, dual-read or rollback strategy, monitoring, incident ownership, and user-visible impact.

**Exit criteria:**

- Production target identity and role bindings are verified.
- Backup and restore evidence is current.
- Cutover and rollback rehearsals are accepted.
- Application and Hive runtime compatibility is proven.
- Owner approval and any required technical/security review are recorded.
- A separate production migration authorization exists.

### Phase M4 — Separately authorized cutover

**Timing:** Not scheduled

Execute only after the M3 readiness gate passes and the owner authorizes the exact target, data scope, window, commands, rollback path, and external operational consequences. A successful rehearsal does not authorize this phase.

## Updated dependency order

1. Keep production on MySQL/TiDB and preserve the migration rehearsal.
2. Advance lattice Checkpoint A and the drone first-cycle evidence/interface outputs in separate Hive missions.
3. Stabilize the Master Evidence Register and product-line/source-family contract.
4. Refresh migration mappings and quarantine rules against that contract.
5. Run an expanded disposable rehearsal.
6. Verify non-production application compatibility, custody, roles, TLS, backup, and rollback.
7. Conduct a production readiness review.
8. Seek separate authorization for cutover.

## What can happen now

The following work can proceed without a migration cutover:

- lattice Checkpoint A definition review;
- drone evidence-register and interface-map work;
- Master Evidence Register field design;
- namespace and cross-project rejection tests;
- migration manifest review and offline mapping updates;
- disposable rehearsal planning; and
- preservation of the existing MySQL/TiDB production path.

The following work remains deferred:

- production data movement;
- Neon or target production provisioning;
- production role or TLS changes;
- application database cutover;
- DNS or deployment changes;
- destructive or irreversible migration steps; and
- claims that the migration is complete.

## Revised timing conclusion

The migration is not cancelled and the previous preparation is not wasted. It is moved behind a clearer dependency gate. R&D should first produce stable, separately governed evidence structures and repeatable internal outputs. Migration design can continue in parallel at the contract and mapping level. Production migration should resume only after the Evidence Core contract, lattice/drone namespaces, and non-production rehearsal all support a controlled cutover decision.
