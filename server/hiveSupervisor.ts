import type { BoardroomLeaderSlug, HierarchyAgent } from "./agentHierarchy";
import { isBoardroomLeader, leaderForSpecialist } from "./agentHierarchy";

export type HiveSupervisorLane = "lattice" | "drone-weld" | "legal-ip" | "commercial" | "assurance";
export type HiveBlockerClass = "source" | "engineering" | "legal" | "security" | "cross-domain" | "protected-action";

export type HiveSupervisorState = {
  contract: "axi-hive-supervisor/1";
  supervisorSlug: "chief-of-autonomy";
  phase: "source_binding" | "specialist_wave" | "blocker_triage" | "department_review" | "sigma_reconciliation" | "continuation";
  waveIndex: number;
  maxConcurrentSpecialists: 4;
  lane: HiveSupervisorLane;
  missionNamespace: string;
  openBlockers: Array<{
    id: string;
    class: HiveBlockerClass;
    ownerSlug: string;
    requiredLane: string;
    status: "open" | "summoned" | "resolved" | "deferred" | "review_required";
    reason: string;
    nextAction: string;
  }>;
};

export type SupervisorSummonPacket = {
  contract: "axi-hive-supervisor-summon/1";
  supervisorSlug: "chief-of-autonomy";
  missionId: number;
  runHash: string;
  blockerClass: HiveBlockerClass;
  requiredLane: string;
  requestedAgentSlug: string;
  question: string;
  sourceReferences: readonly Record<string, unknown>[];
  forbiddenConclusions: readonly string[];
};

const LANE_WAVES: Record<HiveSupervisorLane, readonly (readonly string[])[]> = {
  lattice: [
    ["lattice-engineer", "lattice-engineering-agent", "additive-manufacturing-engineer", "molecular-engineer"],
    ["fea-simulation-engineer", "computational-am-scientist", "thermal-cfd-engineer", "metrology-qa-engineer"],
  ],
  "drone-weld": [
    ["drone-uas-specialist", "robotics-automation-engineer", "structural-welding-engineer", "visual-metrology-oversight-lead"],
    ["metrology-qa-engineer", "systems-architect-mbse", "electromagnetics-rf-engineer", "cyrus-blackwell"],
  ],
  "legal-ip": [["sarah-mitchell", "robert-davis", "david-thompson", "legal-ops-director"]],
  commercial: [["dr-evelyn-reed", "marcus-chen", "alex-martinez", "defense-capture-director"]],
  assurance: [["research-retrieval-agent", "archimedes", "cyrus-blackwell", "metrology-qa-engineer"]],
};

export function inferHiveLane(text: string): HiveSupervisorLane {
  const normalized = text.toLowerCase();
  if (/patent|ip\b|prior art|docket|legal|contract|compliance|regulatory/.test(normalized)) return "legal-ip";
  if (/drone|uas|uav|weld|bridge inspection|flight|lidar/.test(normalized)) return "drone-weld";
  if (/vault|artifact|hash|byte|retrieve|source|custody|ledger/.test(normalized) && !/lattice|additive|fea|manufactur|material/.test(normalized)) return "assurance";
  if (/outreach|licens|commercial|pricing|customer|proposal/.test(normalized)) return "commercial";
  return "lattice";
}

export function initialHiveSupervisorState(input: { lane: HiveSupervisorLane; missionNamespace: string }): HiveSupervisorState {
  return {
    contract: "axi-hive-supervisor/1",
    supervisorSlug: "chief-of-autonomy",
    phase: "source_binding",
    waveIndex: 0,
    maxConcurrentSpecialists: 4,
    lane: input.lane,
    missionNamespace: input.missionNamespace,
    openBlockers: [],
  };
}

export function maxLaneWave(input: { lane: HiveSupervisorLane; waveIndex: number }): readonly string[] {
  return LANE_WAVES[input.lane][input.waveIndex] ?? [];
}

export function validateLaneAssignment(input: { agentSlug: string; requiredLane: HiveSupervisorLane; activeRoster: readonly HierarchyAgent[] }): { ok: true; leaderSlug: BoardroomLeaderSlug } | { ok: false; reason: string } {
  const agent = input.activeRoster.find(candidate => candidate.slug === input.agentSlug);
  if (!agent || agent.status !== "active" || agent.originalAgentId === null) return { ok: false, reason: "inactive-or-unverified-agent" };
  if (isBoardroomLeader(agent.slug)) return { ok: false, reason: "leader-cannot-be-specialist" };
  if (!maxLaneWave({ lane: input.requiredLane, waveIndex: 0 }).includes(agent.slug) && !maxLaneWave({ lane: input.requiredLane, waveIndex: 1 }).includes(agent.slug)) return { ok: false, reason: "agent-outside-requested-lane" };
  return { ok: true, leaderSlug: leaderForSpecialist(agent) };
}

export function classifyBlocker(input: { blocker: string; agentSlug: string; lane: HiveSupervisorLane }): { class: HiveBlockerClass; requiredLane: string } {
  const text = input.blocker.toLowerCase();
  if (/fabricat|machine|filing|external|release|public|payment|production/.test(text)) return { class: "protected-action", requiredLane: "owner-or-qualified-review" };
  if (/legal|patent|ip\b|prior art|contract|compliance|regulatory/.test(text)) return { class: "legal", requiredLane: "legal-ip" };
  if (/credential|permission|access|security|cyber|secret/.test(text)) return { class: "security", requiredLane: "security/infrastructure" };
  if (/vault|artifact|hash|byte|source|retriev|file|rocky|custody/.test(text)) return { class: "source", requiredLane: "assurance" };
  if (/disagree|conflict|cross-domain|dependency/.test(text)) return { class: "cross-domain", requiredLane: input.lane };
  return { class: "engineering", requiredLane: input.lane };
}

export function selectSummonAgent(input: { blockerClass: HiveBlockerClass; lane: HiveSupervisorLane; activeRoster: readonly HierarchyAgent[] }): string | null {
  const preferred = input.blockerClass === "source" ? ["research-retrieval-agent"] : input.blockerClass === "legal" ? ["sarah-mitchell", "robert-davis", "david-thompson"] : input.blockerClass === "security" ? ["cyrus-blackwell", "infrastructure-systems-engineer"] : [...maxLaneWave({ lane: input.lane, waveIndex: 0 }), ...maxLaneWave({ lane: input.lane, waveIndex: 1 })];
  return preferred.find(slug => input.activeRoster.some(agent => agent.slug === slug && agent.status === "active" && agent.originalAgentId !== null && !isBoardroomLeader(agent.slug))) ?? null;
}

export function buildSupervisorSummon(input: { missionId: number; runHash: string; blocker: string; blockerClass: HiveBlockerClass; requiredLane: string; requestedAgentSlug: string; sourceReferences: readonly Record<string, unknown>[] }): SupervisorSummonPacket {
  return {
    contract: "axi-hive-supervisor-summon/1",
    supervisorSlug: "chief-of-autonomy",
    missionId: input.missionId,
    runHash: input.runHash,
    blockerClass: input.blockerClass,
    requiredLane: input.requiredLane,
    requestedAgentSlug: input.requestedAgentSlug,
    question: input.blocker,
    sourceReferences: input.sourceReferences,
    forbiddenConclusions: ["qualification", "physical-validation", "professional-approval", "release"],
  };
}

export function advanceHivePhase(input: { state: HiveSupervisorState; generatedSpecialists: number; unresolvedBlockers: number; leaderReports: number; sigmaGenerated: boolean }): { phase: HiveSupervisorState["phase"]; queue: boolean; reason: string } {
  if (input.state.openBlockers.some(blocker => blocker.class === "protected-action" && blocker.status === "review_required")) return { phase: "continuation", queue: false, reason: "protected-action-requires-review" };
  switch (input.state.phase) {
    case "source_binding":
      return { phase: "specialist_wave", queue: true, reason: "source-binding-complete" };
    case "specialist_wave":
      return input.unresolvedBlockers > 0
        ? { phase: "blocker_triage", queue: true, reason: "specialist-blockers-require-triage" }
        : { phase: "department_review", queue: true, reason: input.generatedSpecialists > 0 ? "specialist-wave-complete" : "specialist-wave-produced-no-finding" };
    case "blocker_triage":
      return input.unresolvedBlockers > 0
        ? { phase: "continuation", queue: true, reason: "summons-persisted-for-next-wave" }
        : { phase: "department_review", queue: true, reason: "blockers-resolved-or-deferred" };
    case "department_review":
      return { phase: "sigma_reconciliation", queue: input.leaderReports > 0, reason: input.leaderReports > 0 ? "department-packets-ready-for-sigma" : "department-review-not-available" };
    case "sigma_reconciliation":
      return { phase: "continuation", queue: true, reason: input.sigmaGenerated ? "sigma-reconciliation-complete" : "sigma-deferred-to-next-callback" };
    case "continuation":
      return { phase: "specialist_wave", queue: true, reason: "ordinary-internal-continuation" };
  }
}
