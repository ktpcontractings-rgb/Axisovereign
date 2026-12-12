# Focused Hive runtime and regression-test draft

**Status:** Draft only; runtime code and tests are not changed by this document.

**Worker cadence:** Four hours, `0 0 */4 * * *` UTC.

**Supervisor:** Rowan Hale, `chief-of-autonomy`.

**Purpose:** Replace one-specialist scheduled execution with persisted, lane-scoped phases that use the maximum safe specialist concurrency per phase, address blockers through automatic in-lane summons, and deliver department packets to SIGMA for cross-domain reconciliation.

## Runtime design

The worker must not try to execute every phase in one heartbeat callback. Each callback performs one persisted phase and advances the mission to the next phase. This keeps the platform callback within its execution window and preserves work after a timeout or service failure.

### Persisted phase contract

Use the mission's existing `assignments`, `evidenceRefs`, `nextAction`, `blocker`, `runCount`, and `leaseExpiresAt` fields. Store the phase and supervisor markers in the structured `evidenceRefs` or a versioned mission-state object until a dedicated phase column is authorized.

```ts
type HivePhase =
  | "source_binding"
  | "specialist_wave"
  | "blocker_triage"
  | "department_review"
  | "sigma_reconciliation"
  | "continuation";

type HiveSupervisorState = {
  contract: "axi-hive-supervisor/1";
  supervisorSlug: "chief-of-autonomy";
  phase: HivePhase;
  waveIndex: number;
  maxConcurrentSpecialists: 4;
  lane: "lattice" | "drone-weld" | "legal-ip" | "commercial" | "assurance";
  missionNamespace: string;
  openBlockers: Array<{
    id: string;
    class: "source" | "engineering" | "legal" | "security" | "cross-domain" | "protected-action";
    ownerSlug: string;
    requiredLane: string;
    status: "open" | "summoned" | "resolved" | "deferred" | "review_required";
    reason: string;
    nextAction: string;
  }>;
};
```

The phase marker must be included in the archived Hive packet and the Truth Ledger receipt. A packet without the phase marker is not a complete cycle record.

### Phase transitions

1. `source_binding` verifies owner, mission namespace, exact Vault document IDs, retrieval references, SHA-256 values, byte counts, and source availability.
2. `specialist_wave` assigns up to four active specialists from the current lane's approved wave. Each assignment includes exact slug, subdomain, leader, task, source references, and forbidden conclusions.
3. `blocker_triage` reads specialist blockers and referrals. Rowan summons the matching specialist or assurance agent. The summon is persisted as an owner-scoped collaboration packet.
4. `department_review` sends completed specialist packets to the relevant department leader. The leader preserves disagreements and returns a department disposition.
5. `sigma_reconciliation` sends the department packets and source manifest to SIGMA. SIGMA records agreements, conflicts, cross-domain dependencies, named owners, and the next bounded internal action.
6. `continuation` queues the next wave or the next internal action. Protected actions become `review_required`; ordinary internal work continues automatically.

A transient service failure returns to the same phase with the phase packet preserved. A missing source returns to `source_binding` with an explicit retrieval blocker. A cross-domain question creates a referral rather than assigning out-of-lane work.

## Maximum lane-bounded allocation

The maximum is four concurrent specialists per callback phase. The total lane allocation may be larger because the worker executes multiple persisted waves.

### `LATTICE-RND`

**Maximum lane allocation:** eight specialists across two waves.

**Wave L1 — geometry and manufacturability:**

- `lattice-engineer` — topology, cell definition, coordinate and boundary contracts.
- `lattice-engineering-agent` — parameterization and geometry specification support.
- `additive-manufacturing-engineer` — supports, recoater access, powder evacuation, and AM prerequisites.
- `molecular-engineer` — material identity, powder, alloy, and microstructure inputs.

**Wave L2 — analysis and measurement:**

- `fea-simulation-engineer` — solver-input completeness and analysis-plan review.
- `computational-am-scientist` — process-structure-property and digital-twin analysis.
- `thermal-cfd-engineer` — thermal assumptions and bounded thermal analysis.
- `metrology-qa-engineer` — measurement definitions, tolerances, and inspection traceability.

`dr-victor-okafor`, `dr-aris-thorne`, `refractory-metallurgy-lead`, `systems-architect-mbse`, and `visual-metrology-oversight-lead` are on-demand engineering referrals when the wave packet contains a matching dependency. They are not added merely to increase count.

### `DRONE-WELD-RND`

**Maximum lane allocation:** eight specialists across two waves.

**Wave D1 — sensing and structure:**

- `drone-uas-specialist` — UAS, navigation, flight, and inspection architecture.
- `robotics-automation-engineer` — automation and inspection-system integration.
- `structural-welding-engineer` — weld metallurgy and structural weld inspection.
- `visual-metrology-oversight-lead` — visual inspection and remote metrology.

**Wave D2 — registration and assurance:**

- `metrology-qa-engineer` — inspection measurement and QA traceability.
- `systems-architect-mbse` — interface, requirements, and system decomposition.
- `electromagnetics-rf-engineer` — sensing and communications dependencies.
- `cyrus-blackwell` — security, access control, and threat boundaries.

`thermal-cfd-engineer`, `computational-am-scientist`, and `dr-victor-okafor` are on-demand referrals only when the drone-weld objective contains a matching thermal, digital-twin, or process dependency.

### `AMIL-QRLS-LEGAL`

**Maximum lane allocation:** four legal/compliance specialists in one wave.

- `sarah-mitchell` — primary legal and IP review.
- `robert-davis` — general counsel and risk management.
- `david-thompson` — compliance and regulatory review.
- `legal-ops-director` — patent, trust, licensing, and docket operations.

`nathan-brooks`, `dr-marcus-washington`, `defense-contracts-director`, and `defense-capture-director` are summoned only for a defined tax, constitutional, defense-contract, or capture question. Engineering agents supply technical facts; legal agents evaluate legal implications.

### Assurance and retrieval

The assurance lane is summoned as a dependency, not used as a substitute for engineering:

- `research-retrieval-agent` / Rocky — owner-scoped retrieval and managed-byte custody.
- `archimedes` — hash, ledger, and provenance review.
- `cyrus-blackwell` — security and access-control review.

Rocky may verify bytes and hashes. Archimedes may verify provenance and ledger integrity. Neither agent may certify engineering content.

## Supervisor blocker protocol

Rowan reads every specialist packet before the phase advances. Each packet must contain `blockers`, `referrals`, `sourceReferences`, and `nextBoundedAction`.

For each blocker, Rowan performs the following deterministic action:

| Blocker class | Automatic action | Receiving lane | Stop condition |
|---|---|---|---|
| `source` | Summon Rocky or request exact Vault-byte review | assurance | No managed bytes or owner scope |
| `engineering` | Summon the matching engineering specialist | engineering subdomain | Required qualified review or missing input |
| `legal` | Summon Sarah Mitchell or the named legal specialist | legal/compliance | Professional/legal decision required |
| `security` | Summon Cyrus or infrastructure specialist | security/infrastructure | Credential, access, or production boundary |
| `cross-domain` | Preserve both packets and route to both leaders, then SIGMA | affected lanes | Contradictory evidence or unresolved authority |
| `protected-action` | Persist `review_required` and do not execute | owner/qualified review | Fabrication, filing, external contact, release, or machine action |

The supervisor may summon any active specialist, but the receiving agent's lane is immutable. A summon creates a separate packet and does not overwrite the originating packet.

## Draft runtime functions

The implementation should add a small pure module, for example `server/hiveSupervisor.ts`, with these contracts:

```ts
export function initialHiveSupervisorState(input: {
  missionKey: string;
  lane: HiveSupervisorState["lane"];
  namespace: string;
}): HiveSupervisorState;

export function maxLaneWave(input: {
  lane: HiveSupervisorState["lane"];
  waveIndex: number;
}): readonly string[];

export function validateLaneAssignment(input: {
  agentSlug: string;
  requiredLane: HiveSupervisorState["lane"];
  activeRoster: readonly HierarchyAgent[];
}): { ok: true; leaderSlug: BoardroomLeaderSlug } | { ok: false; reason: string };

export function classifyBlocker(input: {
  blocker: string;
  agentSlug: string;
  lane: HiveSupervisorState["lane"];
}): { class: HiveSupervisorState["openBlockers"][number]["class"]; requiredLane: string };

export function buildSupervisorSummon(input: {
  mission: Mission;
  runHash: string;
  blocker: string;
  requiredLane: string;
  requestedAgentSlug: string;
  sourceReferences: readonly EvidenceReference[];
}): SupervisorSummonPacket;

export function advanceHivePhase(input: {
  state: HiveSupervisorState;
  generatedSpecialists: number;
  unresolvedBlockers: number;
  leaderReports: number;
  sigmaGenerated: boolean;
}): { phase: HivePhase; queue: boolean; reason: string };
```

The runtime must reject inactive agents, leaders assigned as specialists, duplicate specialist slugs, cross-lane assignments, missing source references for source-dependent work, and protected actions disguised as internal next steps.

## Draft regression tests

Add `server/hiveSupervisor.test.ts` with offline tests for the pure module:

1. **Maximum wave size:** each wave returns no more than four specialists.
2. **Lattice wave allocation:** L1 and L2 contain only approved lattice engineering subdomains.
3. **Drone wave allocation:** D1 and D2 contain only approved drone-weld subdomains.
4. **Legal allocation:** the legal wave contains only legal/compliance roles.
5. **No duplicate assignment:** duplicate slugs are rejected across an active wave.
6. **No out-of-lane assignment:** an engineering slug is rejected from the legal wave and a legal slug is rejected from the engineering wave.
7. **Supervisor identity:** every initial state records `chief-of-autonomy` as supervisor.
8. **Source blocker summon:** a missing Vault byte creates a Rocky summon with owner-scoped source references.
9. **Engineering blocker summon:** an AM blocker selects `additive-manufacturing-engineer` or an explicit matching referral, not a legal agent.
10. **Legal blocker summon:** an IP blocker selects `sarah-mitchell` or the named legal specialist.
11. **Cross-domain blocker:** both originating and receiving lane references remain in the summon packet.
12. **Protected action:** fabrication, filing, machine operation, external communication, and release become `review_required`.
13. **Normal continuation:** an internal next action queues automatically without a manual review state.
14. **Phase progression:** source binding advances to specialist wave, specialist wave advances to blocker triage or department review, and department review advances to SIGMA.
15. **Unresolved blocker:** a blocker persists into the next phase and is not silently discarded.

Update `server/hiveRndWorker.test.ts` with integration-seam tests:

16. The scheduled path requests four specialists rather than one.
17. Each scheduled specialist receives its exact lane, leader, task, and Vault references.
18. Four specialist packets are persisted before the worker returns.
19. A blocker produces a summon handoff with `collaborationType: "summon"`.
20. The persisted mission state includes the phase, supervisor, blocker, and next action.
21. The first callback does not attempt to run department leaders and SIGMA when the phase budget is exhausted.
22. The next callback consumes the persisted specialist packets and runs the assigned department leader.
23. The following callback runs SIGMA with leader packets and preserves disagreements.
24. Vault document ID, retrieval reference, SHA-256, and byte count remain attached to every source-dependent packet.
25. A failed Rocky retrieval is recorded as a source blocker, not as a negative engineering finding.
26. A transient model failure retries only within the current phase and does not replay a tool side effect.
27. A protected action persists `review_required` and does not queue it automatically.
28. Separate lattice and drone namespaces cannot be merged by a single mission.

Update `server/autonomyChief.test.ts`:

29. Rowan remains distinct from the five department leaders.
30. Chief planning accepts the lane-specific maximum but rejects invented or out-of-scope slugs.
31. The Chief plan contains a lane and mission namespace.
32. Chief review receives blocker classifications and creates a bounded referral.
33. SIGMA can be summoned on demand without changing a specialist's domain.

Update `server/hiveRndChiefPersistence.test.ts`:

34. Phase, wave index, supervisor, and open blockers survive persistence.
35. A summon handoff is owner-scoped and hash-linked.
36. An expired lease can be reclaimed by the same owner without duplicate active supervisors.
37. A failed audit or Ledger write blocks the mission instead of releasing it.
38. A review-gated or protected mission is never resumed by an unrelated default mission.

Add a schedule contract assertion:

39. The owner-scoped worker row and registered heartbeat both use `0 0 */4 * * *` and remain enabled.
40. The callback identity remains `/api/scheduled/hive-research` and the existing task UID is preserved.

## Focused validation commands

After implementation, run:

```bash
pnpm vitest run \
  server/hiveSupervisor.test.ts \
  server/hiveRndWorker.test.ts \
  server/hiveRndChiefPersistence.test.ts \
  server/autonomyChief.test.ts \
  server/hiveRndRuntime.test.ts

pnpm check
pnpm build
git diff --check
```

The full test suite should be run after the focused suite passes. No live external filing, vendor test, machine operation, fabrication, or release action is part of this change.

## Acceptance boundary

This draft improves utilization and blocker routing. It does not establish that the lattice achieved a performance target, that geometry is qualified, that FEA passed, that physical testing occurred, that manufacturing is qualified, or that any patent is ready for filing. Those remain separate gates.

The draft also does not promise instantaneous blocker resolution. It provides same-callback triage when the platform window permits and persisted automatic escalation for the next phase when it does not. An event-driven blocker callback would be a later optimization after the persisted phase runtime is proven.
