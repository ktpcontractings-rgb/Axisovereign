# Axi-Sovereign end-game execution plan

**Prepared:** 2026-12-10
**Purpose:** Convert the supplied portfolio, revenue, and tooling documents into one ordered execution plan
**Current production database:** MySQL/TiDB unchanged
**Current migration posture:** Prepared and rehearsed in bounded form; production cutover deferred

## End-state definition

Axi-Sovereign becomes a revenue-producing Evidence Core with separate, governed product tracks:

1. **Axi-Sovereign Secure Documents and Evidence Core** — hashing, receipts, owner-scoped access, versioned records, secure data rooms, review history, audit trails, and customer verification delivery.
2. **Axi-Sovereign Lattice and Materials** — geometry lineage, material/process records, simulation evidence, physical-validation records, and qualification-readiness packages.
3. **Axi-Sovereign Physical Inspection and Digital Twin Operations** — LiDAR/RTK and later authorized modalities, weld/bridge inspection records, calibration, digital twins, re-inspection history, and evidence-backed reports.
4. **Cryptographic and post-quantum research** — separate from physical engineering lattice work, with its own code, benchmarks, security assumptions, and independent cryptology review.
5. **Medical and health-data security** — a later regulated track with threat modeling, privacy controls, governance, and no autonomous clinical claims.

Each track has its own mission namespace, evidence register, product owner, technical reviewer, legal/compliance reviewer, claims register, pricing model, and release gates. No technical claim, source file, dataset, or approval from one track validates another.

## Non-negotiable operating boundaries

The Hive may conduct bounded internal research, organize evidence, compare records, draft reports, generate hashes, run approved offline tests, and route work between specialists. It may not autonomously certify a weld, approve a structure, establish clinical safety, claim achieved lattice performance, make a patentability determination, file externally, or release production software without the applicable authorization and qualified review.

The 15,000-PSI value remains a historical target. The new lattice baseline remains separate from the historical STL. Surface LiDAR does not establish subsurface weld acceptance. A hash-linked ledger is not automatically a blockchain. “Truth Tax” is an internal recurring-revenue concept until its legal, contractual, and customer-facing language is reviewed.

## Immediate priority: make the Hive usable

### 1. Implement website sockets

**Objective:** Provide reliable real-time transport for Boardroom messages, agent handoffs, mission state, evidence receipts, presence, and bounded worker updates.

**Deliverables:**

- Authenticated owner/project/matter-scoped socket handshake.
- Explicit event names and versioned payload schemas.
- Reconnect, backoff, duplicate-event, ordering, and stale-session handling.
- Server-side authorization on every subscription and event.
- No cross-project or cross-owner event delivery.
- Receipt or sequence identity for each material event.
- Offline fallback to ordinary authenticated reads.
- Focused tests for unauthorized subscriptions, replay, duplicate delivery, reconnect, and namespace isolation.

**Exit criteria:** Boardroom state remains correct after reconnects and duplicate events; unauthorized clients receive no project data; the current MySQL/TiDB path remains unchanged.

### 2. Build the unified Boardroom

**Objective:** Give the user one operational room where the governed agents, missions, evidence packets, handoffs, and blockers are visible without creating isolated strategy silos.

**Deliverables:**

- One room with project and mission filters rather than separate hidden agent chats.
- Live mission state, next action, blocker, handoff, evidence receipt, and review status.
- Distinct visual boundaries for exploratory, technical-review, professional-review, and release states.
- Separate lattice and drone namespaces visible in the same room without blending their evidence.
- Owner controls for pause, resume, inspect, and route-to-review.
- Audio and voice status indicators that fail clearly when unavailable.
- Performance protections: route-level loading, hidden-page polling pause, bounded event subscriptions, and no unnecessary global socket traffic.

**Exit criteria:** The user can see and communicate with the active governed work in one room; mission and evidence boundaries remain enforced; Boardroom load does not degrade the public site or background worker.

## Phase 1: Evidence Core and operational stabilization

### 3. Finish the Master Evidence Register

Create the shared register contract before moving production data. At minimum, every record needs:

- product line and project namespace;
- source family and source class;
- mission and register identity;
- original-byte SHA-256 receipt where applicable;
- version and supersession relationship;
- owner-scoped access;
- parameter, unit, coordinate, calibration, and uncertainty context;
- derived-input and output hashes;
- reviewer identity and disposition;
- authorization state; and
- prohibited interpretations.

Use the four operational labels from the supplied blueprint, while retaining the more precise project labels already in use:

1. byte-integrity verified;
2. previously reviewed, current byte check pending;
3. source-provided claim; and
4. open evidence gap.

Do not allow an unclassified record to enter a customer-facing register.

### 4. Finalize the hash-validation service

Complete and test the intake path for SHA-256 computation, receipt matching, retry deduplication, owner isolation, immutable event logging, and human-readable verification reports. Keep the current distinction between a hash-linked audit ledger and a blockchain architecture.

**Exit criteria:** Automated tests pass for byte hashing, duplicate retry, cross-owner denial, receipt lookup, correction/supersession, and audit-chain continuity.

### 5. Add product-line and source-family routing

Extend the Evidence Core contract so records can be filtered into secure documents, lattice/materials, inspection, cryptographic, medical, or historical-source classes. Use the existing mission and register namespaces rather than creating a second Hive.

**Exit criteria:** Cross-project references fail closed; every new record has an owning project namespace; historical exports, synthetic fixtures, physical records, and practitioner reviews remain distinct.

## Phase 2: First revenue without waiting for physical qualification

### 6. Launch Offering 1: Artifact Integrity and Chain-of-Custody Review

Sell a fixed-scope service to engineering firms, IP practices, defense-supply-chain vendors, advanced-manufacturing companies, and selected medical-device or biotech R&D firms.

**Deliverable:** A hash comparison report, chain-of-custody record, Evidence Register extract, and clearly bounded open-gap list.

**Commercial rule:** Lead with evidence integrity and lineage. Do not lead with a 15,000-PSI claim, “blockchain” wording, autonomous inspection certification, or unverified production-readiness language.

**Exit criteria:** The service can accept an authorized customer package, generate a reproducible receipt report, preserve customer scope, and deliver a controlled report. Outreach remains subject to exact recipient and message confirmation.

### 7. Establish the controlled data room

Create a customer-controlled area for non-confidential summaries, approved evidence packets, and NDA-governed material. Populate it only with counsel-approved and claims-register-approved content.

**Exit criteria:** Access, download, receipt, revocation, and audit events are tested. No private Hive, patent, clinical, unresolved-lattice, or protected agent material appears in public or prospect-facing pages.

## Phase 3: Advance the two current R&D tracks

### 8. Close lattice Checkpoint A

Run the existing technical review schedule for topology, feature convention, units, coordinate system, envelope, cell period, density, feature size, tolerances, closure rules, material/process classification, parameter provenance, and deterministic execution identity.

**Exit criteria:** Owner and named qualified technical reviewer accept one controlled revision. A pass authorizes consideration of Checkpoint B only. It does not authorize FEA, fabrication, physical testing, clinical use, public disclosure, or patent filing.

### 9. Produce the lattice integrity package

After separately authorized Checkpoint B work, produce a deterministic geometry/provenance package with generator identity, parameter manifest, artifact hashes, and custody receipts. The correct external description is:

> Ti-6Al-4V gyroid lattice concept lineage package — geometry and provenance verified; structural FEA pending.

Use that wording only if the package actually supports it and a reviewer approves the wording. Do not call the geometry a qualified gyroid or claim performance without later evidence.

### 10. Advance the drone weld-inspection track

Complete the first bounded mission outputs:

- Baseline Evidence Register v1;
- System Interface Map v1;
- capture, CRS, transforms, RTK, time-sync, calibration, and uncertainty requirements;
- weld/NDE modality and ground-truth requirements;
- digital-twin identity and supersession model;
- Truth Tax receipt requirements, without claiming achieved immutability; and
- one smallest reproducible synthetic demonstration.

Only after that should a separately authorized small controlled capture be planned. A physical pilot requires the applicable aviation, safety, privacy, NDE, engineering, and customer approvals.

**Exit criteria:** The project has a stable namespace, custody receipts, explicit gaps, assigned reviewers, a reproducible synthetic path, and no unsupported field-performance claim.

## Phase 4: Paid diligence and qualified engineering pilots

### 11. Offer Secure Technical Diligence

Convert successful artifact-integrity engagements into controlled technical-diligence packages. Deliver data-room-backed claim matrices, source and artifact lineage, simulation-input review, open-gap reporting, and reproducibility findings.

### 12. Add simulation tooling when revenue or customer need justifies it

Use open tools for internal architecture and reproducibility work first. Trigger commercial Siemens Femap/Simcenter 3D acquisition only when there is a paying technical-diligence customer or a prospect whose deliverable genuinely requires the commercial workflow. Do not purchase or activate broad enterprise tooling before revenue supports it.

### 13. Execute funded engineering and inspection pilots

Use customer funding and qualified partners for material lot validation, compression testing, FEA correlation, controlled bridge/weld capture, and inspection ground truth. Preserve raw inputs, calibration, parameters, reviewer identity, and uncertainty.

No pilot result becomes a general product claim without a claims-register update and qualified review.

## Phase 5: Resume database migration

### 14. Refresh the migration mapping after Evidence Core stabilization

The migration preparation already completed remains valid as a bounded engineering asset. Refresh it against the finalized Master Evidence Register, product-line fields, mission namespaces, source-family classes, and quarantine rules.

### 15. Run expanded disposable rehearsals

Test representative lattice and drone records, synthetic and source-text classes, superseding corrections, reviewer states, quarantine custody, duplicate destinations, connection loss, restart, rollback, owner isolation, and application compatibility.

### 16. Conduct production readiness review

Verify target identity, TLS, role privileges, backups, restore proof, source accounting, target counts, application compatibility, cutover window, monitoring, rollback, and incident ownership. Production remains on MySQL/TiDB until this gate passes.

### 17. Execute cutover only under separate authorization

A rehearsal, migration manifest, or completed R&D package does not authorize production data movement. The owner must approve the exact target, scope, commands, window, rollback path, and operational consequences.

## Long-term scale

Once one product line has a repeatable paid delivery cycle:

- automate standard evidence intake and receipt generation;
- add approved PLM/CAD integrations such as Teamcenter;
- provide customer verification portals;
- develop lifecycle inspection subscriptions where the legal and commercial model supports them;
- publish case studies only from approved customer evidence;
- develop cryptographic and medical tracks under their own review standards; and
- pursue strategic capital or licensing based on verified revenue, qualified evidence, and owned IP.

The scalable revenue engine is the Evidence Core. Each governed product track can add its own paid review, pilot, software, licensing, or lifecycle-monitoring offering without turning exploratory research into a product claim.

## Immediate execution order

1. Implement sockets.
2. Build and performance-test the unified Boardroom.
3. Finish the Master Evidence Register and hash-validation service.
4. Add product-line and source-family fields.
5. Package and sell Offering 1.
6. Close lattice Checkpoint A.
7. Complete the drone first-cycle evidence register and interface map.
8. Build the approved lattice integrity package and drone synthetic demonstration.
9. Convert paid reviews into diligence and funded pilots.
10. Refresh and rehearse the database migration.
11. Conduct production readiness review.
12. Cut over only with separate authorization.

## Definition of success

The end state is not one undifferentiated autonomous system making unsupported technical decisions. It is a shared Evidence Core with a usable real-time Boardroom, paid evidence-integrity services, separate governed engineering and inspection tracks, qualified review at high-consequence boundaries, and a database architecture migrated only when the evidence and operational contracts are stable.
