# Four-hour Hive supervisor and blocker-escalation protocol

**Status:** Operational configuration for the active owner-scoped Hive worker

**Effective cadence:** Every four hours at the UTC heartbeat boundary, using `0 0 */4 * * *`.

**Supervisor:** Rowan Hale, `chief-of-autonomy`.

## Supervisor responsibility

Rowan supervises the active work order and owns the response to blockers. Rowan does not replace a domain specialist. Rowan identifies the blocker, records its evidence, selects the correct lane, summons the needed specialist, and keeps the work order moving when the next action remains inside the approved internal scope.

Every blocker must receive one of four dispositions:

- **Resolve in cycle:** the supervisor summons an in-lane specialist and the specialist returns a bounded answer before the cycle closes.
- **Route to next phase:** the current phase stores its packet and creates a persisted follow-up for the next callback.
- **Escalate for protected review:** the blocker requires qualified engineering review, legal review, safety review, owner authorization, or another protected boundary.
- **Remain blocked:** the required source, tool, service, or permission is unavailable. The exact reason and retry condition are recorded.

A blocked task must not be silently replaced with an unrelated task. A failed retrieval must not be rewritten as a negative finding. A failed tool call must not be reported as a successful operation.

## Blocker triage order

Rowan applies this order as soon as a worker or leader reports a blocker:

1. **Source and custody:** Ask Rocky to resolve the exact owner-scoped Vault reference, retrieve managed bytes, and recompute the SHA-256. Use the verified Vault document ID as the canonical source reference.
2. **Lane mismatch:** Route the question to the specialist whose declared division and specialty match the missing decision.
3. **Technical dependency:** Summon the relevant engineering specialist and keep the requesting specialist's packet separate from the response.
4. **Legal or compliance dependency:** Summon Sarah Mitchell or the appropriate legal/compliance agent. Legal agents review legal implications; they do not supply engineering facts.
5. **Security or infrastructure dependency:** Summon Cyrus Blackwell or the appropriate infrastructure agent for access, security, deployment, or systems questions.
6. **Cross-domain conflict:** Preserve both positions and send them to the relevant department leaders, then to SIGMA.
7. **Protected action:** Stop automatic execution at the boundary and record `REVIEW_REQUIRED`. This applies to fabrication, machine operation, external filing, external communication, payment, public disclosure, production release, and claims requiring qualified or professional approval.

## Lane-safe summons

A summon packet must include:

```json
{
  "missionKey": "LATTICE-RND",
  "missionId": 330001,
  "runId": "current-run-hash",
  "supervisor": "chief-of-autonomy",
  "blockerClass": "source|engineering|legal|security|cross-domain|protected-action",
  "requestedAgentSlug": "additive-manufacturing-engineer",
  "requestedLane": "engineering",
  "question": "One bounded question for the receiving specialist",
  "sourceReferences": [
    {"type": "vault", "documentId": 123, "retrievalReference": "vault:123", "sha256": "..."}
  ],
  "expectedOutput": "A bounded answer, missing fields, evidence references, and next action",
  "forbiddenConclusions": ["qualification", "release", "physical validation"]
}
```

Rowan may summon any active agent on demand. The summoned agent keeps its original lane. Summoning does not authorize an agent to perform work outside its specialty.

## Cycle phases

### Phase 1: supervisor intake

At the start of each four-hour callback, Rowan claims the owner-scoped mission, checks the active phase, checks open blockers, and reads the exact source references. The worker records the owner, mission, phase, run hash, and current supervisor.

### Phase 2: parallel lane execution

Rowan assigns multiple agents in parallel within the mission's lane. A lattice mission may use topology, additive manufacturing, materials/process, simulation, and metrology specialists. A drone-weld mission may use UAS, robotics, welding/metallurgy, visual metrology, and systems specialists. Legal agents join only for a defined legal, IP, disclosure, contract, compliance, or regulatory question.

### Phase 3: blocker interception

Each specialist packet must include `blockers`, `referrals`, `sourceReferences`, and `nextBoundedAction`. Rowan reviews these fields before department synthesis. A blocker that can be handled by an active in-lane specialist becomes an automatic summon. A blocker that needs another phase becomes a persisted continuation with an explicit dependency.

### Phase 4: department review

The relevant department leader reviews only the packets in that department. The leader preserves disagreements and identifies unresolved cross-domain questions. The leader does not upgrade an exploratory packet into validation or approval.

### Phase 5: SIGMA reconciliation

SIGMA compares department outputs. SIGMA may coordinate cross-domain referrals and summon any active agent. SIGMA records agreements, conflicts, evidence state, owners, and the next bounded action. SIGMA does not erase lane boundaries or convert a missing result into a pass.

### Phase 6: automatic continuation

If the next action is an internal task within the current owner scope, Rowan queues it automatically. No manual `Review` click is required for ordinary internal continuation. If the next action crosses a protected boundary, the mission becomes `REVIEW_REQUIRED` and does not execute that action automatically.

## Response-time limits

The four-hour schedule is the recurring cycle cadence. It is not a guarantee that every blocker receives a new model execution immediately after it appears.

A blocker discovered while the callback is running can be handled in that callback if the platform execution window permits. If the window does not permit another specialist call, the worker must persist the blocker and summon request before returning. The next callback then starts with that escalation at the front of the queue.

The current platform heartbeat has a short callback limit. The safe implementation therefore uses persisted phases rather than trying to run all specialists, department leaders, and SIGMA in one oversized callback. A future event-driven blocker callback could reduce latency further, but it must remain owner-scoped and must not create duplicate concurrent mission leases.

## Lane-specific supervision map

| Mission | Primary lane supervisor | Summoned specialist groups | Department synthesis |
|---|---|---|---|
| `LATTICE-RND` | Rowan | lattice, AM, materials, process, simulation, thermal, systems, metrology | Engineering leader, then SIGMA |
| `DRONE-WELD-RND` | Rowan | UAS, robotics, welding, visual metrology, RF, systems, QA | Engineering leader, then SIGMA |
| `AMIL-QRLS-LEGAL` | Rowan | legal counsel, legal operations, compliance, patent-preparation support, assurance | Legal leader, then SIGMA |
| `BUSINESS-OUTREACH` | Rowan | management, commercial, legal, evidence, technical liaison as needed | Command/commercial leader, then SIGMA |

The lattice and drone missions retain separate mission IDs, source namespaces, artifact names, and acceptance states.

## Immediate implementation acceptance tests

The implementation is ready when focused tests prove that:

1. The worker uses `0 0 */4 * * *` and the active heartbeat remains enabled.
2. Rowan is recorded as the supervisor for each active cycle.
3. A specialist blocker creates an owner-scoped summon or persisted continuation with the exact receiving lane.
4. A legal blocker summons a legal agent and never assigns legal conclusions to an engineering agent.
5. An engineering blocker summons an engineering specialist and never assigns engineering conclusions to a legal agent.
6. A source blocker invokes Rocky/Vault custody handling and records the actual result, including failure.
7. A cross-domain conflict reaches the relevant department leaders and SIGMA with both positions preserved.
8. A protected action stops automatic continuation and records `REVIEW_REQUIRED`.
9. A normal internal follow-up continues without a manual review click.
10. Mission leases prevent duplicate concurrent supervisors from running the same mission.
11. The cycle artifact stores specialist packets, blocker classifications, summon packets, leader outputs, SIGMA output, Vault references, hashes, and the next action.

## Current status

The owner-scoped Hive worker has been changed from the previous eight-hour cron to the four-hour cron and the existing scheduler registration remains enabled under the same task identity. The supervisor/escalation protocol is documented here for the next bounded implementation increment. The active database worker has not yet been changed to execute all persisted supervisor phases inside one callback; that requires the focused runtime and regression-test changes described above.
