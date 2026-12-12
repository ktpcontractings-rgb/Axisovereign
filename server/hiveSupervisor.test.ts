import { describe, expect, it } from "vitest";
import {
  advanceHivePhase,
  buildSupervisorSummon,
  classifyBlocker,
  inferHiveLane,
  initialHiveSupervisorState,
  maxLaneWave,
  selectSummonAgent,
  validateLaneAssignment,
} from "./hiveSupervisor";

const roster = [
  { id: 1, originalAgentId: 101, slug: "lattice-engineer", name: "Lattice", title: "Lattice Engineer", division: "engineering", specialty: "lattice", sortOrder: 1, status: "active" },
  { id: 2, originalAgentId: 102, slug: "fea-simulation-engineer", name: "FEA", title: "FEA Engineer", division: "engineering", specialty: "finite element", sortOrder: 2, status: "active" },
  { id: 3, originalAgentId: 103, slug: "sarah-mitchell", name: "Sarah", title: "Legal", division: "legal", specialty: "patent", sortOrder: 3, status: "active" },
  { id: 4, originalAgentId: 104, slug: "research-retrieval-agent", name: "Rocky", title: "Retrieval", division: "assurance", specialty: "source retrieval", sortOrder: 4, status: "active" },
  { id: 5, originalAgentId: null, slug: "sigma", name: "SIGMA", title: "Leader", division: "command", specialty: "synthesis", sortOrder: 5, status: "active" },
] as const;

describe("focused Hive supervisor runtime", () => {
  it("creates a persisted-phase-compatible initial state", () => {
    expect(initialHiveSupervisorState({ lane: "lattice", missionNamespace: "lattice:mission:330001" })).toMatchObject({
      contract: "axi-hive-supervisor/1",
      supervisorSlug: "chief-of-autonomy",
      phase: "source_binding",
      maxConcurrentSpecialists: 4,
    });
  });

  it("allocates no more than four specialists in a wave", () => {
    expect(maxLaneWave({ lane: "lattice", waveIndex: 0 })).toHaveLength(4);
    expect(maxLaneWave({ lane: "drone-weld", waveIndex: 0 })).toHaveLength(4);
    expect(maxLaneWave({ lane: "lattice", waveIndex: 99 })).toEqual([]);
  });

  it("keeps ordinary work in the correct lane", () => {
    expect(inferHiveLane("Define lattice struts and run FEA assumptions")).toBe("lattice");
    expect(inferHiveLane("Review patent prior art and docket status")).toBe("legal-ip");
    expect(inferHiveLane("Recover missing Vault bytes and verify hashes")).toBe("assurance");
  });

  it("rejects leaders and agents outside a requested lane", () => {
    expect(validateLaneAssignment({ agentSlug: "lattice-engineer", requiredLane: "lattice", activeRoster: roster })).toMatchObject({ ok: true });
    expect(validateLaneAssignment({ agentSlug: "sarah-mitchell", requiredLane: "lattice", activeRoster: roster })).toEqual({ ok: false, reason: "leader-cannot-be-specialist" });
    expect(validateLaneAssignment({ agentSlug: "sigma", requiredLane: "lattice", activeRoster: roster })).toEqual({ ok: false, reason: "inactive-or-unverified-agent" });
  });

  it("classifies protected actions as review-required blockers", () => {
    expect(classifyBlocker({ blocker: "fabrication and external release requested", agentSlug: "lattice-engineer", lane: "lattice" })).toEqual({ class: "protected-action", requiredLane: "owner-or-qualified-review" });
    expect(classifyBlocker({ blocker: "missing Vault source bytes", agentSlug: "lattice-engineer", lane: "lattice" })).toEqual({ class: "source", requiredLane: "assurance" });
  });

  it("selects a real active specialist for a source blocker and preserves forbidden conclusions", () => {
    const requestedAgentSlug = selectSummonAgent({ blockerClass: "source", lane: "lattice", activeRoster: roster });
    expect(requestedAgentSlug).toBe("research-retrieval-agent");
    const packet = buildSupervisorSummon({
      missionId: 330001,
      runHash: "run-hash",
      blocker: "missing Vault source bytes",
      blockerClass: "source",
      requiredLane: "assurance",
      requestedAgentSlug: requestedAgentSlug!,
      sourceReferences: [{ type: "vault-record", id: "vault:1" }],
    });
    expect(packet).toMatchObject({ contract: "axi-hive-supervisor-summon/1", supervisorSlug: "chief-of-autonomy", missionId: 330001, requestedAgentSlug: "research-retrieval-agent" });
    expect(packet.forbiddenConclusions).toContain("release");
  });

  it("advances ordinary phases automatically but stops protected actions", () => {
    const state = initialHiveSupervisorState({ lane: "lattice", missionNamespace: "lattice:mission:330001" });
    expect(advanceHivePhase({ state, generatedSpecialists: 0, unresolvedBlockers: 0, leaderReports: 0, sigmaGenerated: false })).toEqual({ phase: "specialist_wave", queue: true, reason: "source-binding-complete" });
    const protectedState = { ...state, phase: "specialist_wave" as const, openBlockers: [{ id: "b1", class: "protected-action" as const, ownerSlug: "chief-of-autonomy", requiredLane: "owner-or-qualified-review", status: "review_required" as const, reason: "fabrication requested", nextAction: "obtain review" }] };
    expect(advanceHivePhase({ state: protectedState, generatedSpecialists: 1, unresolvedBlockers: 1, leaderReports: 0, sigmaGenerated: false })).toEqual({ phase: "continuation", queue: false, reason: "protected-action-requires-review" });
  });
});
