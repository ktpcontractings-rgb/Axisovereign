import { createHash } from "node:crypto";
import {
  RND_CONTRACT_ID,
  EXPLORATORY_LABELS,
  assertTransition,
  decideContinuation,
  isRndLane,
  isRndState,
  validateExploratoryArtifact,
  type ExploratoryArtifact,
  type RndLane,
  type RndState,
} from "../shared/rndLanes";

// A per-mission ceiling, not a recurring timer or permission to spend indefinitely.
export const HIVE_RND_MAX_CYCLES = 200;
export const HIVE_RND_DEFAULT_MAX_CYCLES = HIVE_RND_MAX_CYCLES;
export type HiveRndReference = {
  type: string;
  id?: number;
  sha256?: string;
  status: string;
};
export type HiveRndContext = {
  lane: RndLane;
  state: RndState;
  maxCycles: number;
};
export type HiveRndMission = {
  id: number;
  objective: string;
  runCount: number;
  evidenceRefs: unknown;
};

export function readHiveRndContext(mission: HiveRndMission): HiveRndContext {
  const refs =
    typeof mission.evidenceRefs === "string"
      ? JSON.parse(mission.evidenceRefs)
      : mission.evidenceRefs;
  if (!Array.isArray(refs))
    throw new Error("Invalid Hive R&D references; no lane was inferred.");
  const one = (type: string) => {
    const found = refs.filter(
      (ref) => ref && typeof ref === "object" && ref.type === type,
    );
    if (found.length > 1) throw new Error(`Ambiguous Hive R&D marker: ${type}`);
    return found[0] as HiveRndReference | undefined;
  };
  const contract = one("rnd_contract");
  if (contract && contract.status !== RND_CONTRACT_ID)
    throw new Error("Unknown Hive R&D contract.");
  const laneMarker = one("rnd_lane");
  const stateMarker = one("rnd_state");
  const lane = laneMarker ? laneMarker.status : "exploration";
  const state = stateMarker ? stateMarker.status : "queued";
  const budget = one("rnd_budget");
  const maxCycles = budget ? budget.id : HIVE_RND_DEFAULT_MAX_CYCLES;
  if (!isRndLane(lane) || !isRndState(state))
    throw new Error("Invalid Hive R&D lane/state.");
  if (
    !Number.isSafeInteger(maxCycles) ||
    maxCycles! < 1 ||
    maxCycles! > HIVE_RND_MAX_CYCLES ||
    (budget && budget.status !== "cycles")
  ) {
    throw new Error("Invalid finite Hive R&D cycle budget.");
  }
  if (!Number.isSafeInteger(mission.runCount) || mission.runCount < 0)
    throw new Error("Invalid Hive R&D run count.");
  return { lane, state, maxCycles: maxCycles! };
}

export function assertHiveExploration(mission: HiveRndMission): HiveRndContext {
  const context = readHiveRndContext(mission);
  if (context.lane !== "exploration") {
    throw new Error(
      `Hive ${context.lane} lane requires its separate qualified/release execution path; no approval was inferred.`,
    );
  }
  if (!mission.objective.trim() || mission.runCount >= context.maxCycles)
    throw new Error(
      "Hive R&D declared-input or finite-budget boundary reached.",
    );
  if (context.state !== "running") assertTransition(context.state, "running");
  if (!["queued", "iteration_queued", "running"].includes(context.state))
    throw new Error("Hive R&D state cannot execute exploration.");
  return { ...context, state: "running" };
}

export function hiveRndReferences(
  context: HiveRndContext,
  state: RndState,
  artifactHash?: string,
  artifactOutcome:
    "exploratory_result" | "failed_iteration" = "exploratory_result",
): HiveRndReference[] {
  if (!isRndLane(context.lane) || !isRndState(state))
    throw new Error("Invalid persisted Hive R&D lane/state.");
  return [
    { type: "rnd_contract", status: RND_CONTRACT_ID },
    { type: "rnd_lane", status: context.lane },
    { type: "rnd_state", status: state },
    { type: "rnd_budget", id: context.maxCycles, status: "cycles" },
    ...EXPLORATORY_LABELS.map((status) => ({ type: "rnd_label", status })),
    ...(artifactHash
      ? [
          {
            type: "rnd_artifact",
            sha256: artifactHash,
            status: artifactOutcome,
          },
        ]
      : []),
  ];
}

export const HIVE_EXPLORATION_DIRECTIVE = [
  `Execute ${RND_CONTRACT_ID} in the exploration lane.`,
  "Perform a bounded internal research step: use approved tools, compare declared inputs, calculate where a real calculation tool exists, analyze authorized sources, and record useful negative results.",
  "Routine internal research and a distinct internal follow-up do not require human, G2/G3, manufacturing, or release approval. Do not convert a research uncertainty into a blanket stop when another bounded internal action is possible.",
  "Do not describe every task as evidence recovery. If a source is needed, retrieve it honestly; if it is not needed for the declared calculation, proceed from explicit assumptions. A proposed experiment is not an executed experiment.",
  `Label outputs: ${EXPLORATORY_LABELS.join(", ")}. Never claim physical validation, professional approval, qualification, or external release.`,
  "Qualification and release remain separate paths. Record protected actions as dependencies, not executable next steps. Return an actual analysis or useful failure, inputs, tool/source references, limitations, and a distinct next action.",
].join("\n");

export function buildHiveExploratoryArtifact(input: {
  mission: HiveRndMission;
  sprintId: number;
  sessionId: number;
  packet: string;
  models: readonly string[];
  generatedSpecialists: number;
}): ExploratoryArtifact {
  assertHiveExploration(input.mission);
  if (!input.packet.trim() || input.generatedSpecialists < 1)
    throw new Error("No specialist result exists for an exploratory artifact.");
  const artifact: ExploratoryArtifact = {
    studyId: `hive-mission:${input.mission.id}`,
    iterationId: `hive-mission:${input.mission.id}:cycle:${input.mission.runCount + 1}`,
    artifactId: `research-sprint:${input.sprintId}:packet`,
    artifactType: "internal-research-packet",
    artifactRevision: String(input.mission.runCount + 1),
    sourceReferences: [
      `mission:${input.mission.id}`,
      `research-sprint:${input.sprintId}`,
      `boardroom-session:${input.sessionId}`,
    ],
    inputManifest: {
      objective: input.mission.objective,
      missionId: input.mission.id,
    },
    parameterManifest: {
      generatedSpecialists: input.generatedSpecialists,
      models: [...new Set(input.models)],
    },
    runtimeAndToolIdentity:
      "mysql-hive-worker/approved-agent-tools; model/tool execution evidence is in the packet, not inferred from this label",
    artifactHash: createHash("sha256").update(input.packet).digest("hex"),
    labels: [...EXPLORATORY_LABELS],
    uncertaintyAndLimitations: [
      "Generated analysis is not independent qualification.",
      "Tool execution, retrieved sources and failed attempts must be established from the packet; no physical evidence or approval is inferred.",
    ],
    physicalValidationPerformed: false,
    professionalApprovalGranted: false,
    externalReleaseAuthorized: false,
  };
  validateExploratoryArtifact(artifact);
  return artifact;
}

export function decideHiveRndReview(input: {
  mission: HiveRndMission;
  reviewState: "queued" | "review" | "blocked" | "completed";
  reviewNextAction: string;
  reviewBlocker: string;
  generatedSpecialist: boolean;
  generatedSynthesis: boolean;
  distinctRun: boolean;
  continuation: { queue: boolean; reason: string; retryNote?: string };
  protectedAction: boolean;
}) {
  const context = assertHiveExploration(input.mission);
  const previous = input.mission.objective; // Used only when the previous next action is absent at the call site.
  const proposed = input.reviewNextAction.trim();
  const gate = input.protectedAction || input.reviewState === "review";
  const decision = decideContinuation({
    lane: context.lane,
    currentState: "running",
    nextAction: proposed,
    hasDeclaredInputs: Boolean(previous.trim()),
    hasFiniteBudget: true,
    producedDistinctResult: input.generatedSpecialist && input.distinctRun,
    producedUsefulFailure: false,
    budgetExhausted: input.mission.runCount + 1 >= context.maxCycles,
    ownerPaused: false,
    irreproducibleOutput: false,
    ...(gate ? { escalationBoundary: "professional-approval" as const } : {}),
  });
  let status: "queued" | "review" | "blocked" | "completed" = input.reviewState;
  let state: RndState = "exploratory_result";
  let blocker = input.reviewBlocker;
  if (gate) {
    status = "review";
    state = "qualification_queued";
    blocker =
      input.reviewBlocker ||
      "Separate qualified or protected-boundary review required; no release authorized.";
  } else if (
    input.reviewState === "completed" &&
    input.generatedSpecialist &&
    input.generatedSynthesis &&
    input.distinctRun
  ) {
    status = "completed"; // Completion of this exploration only, never qualification/release.
  } else if (input.continuation.queue && decision.kind === "continue") {
    status = "queued";
    state = "iteration_queued";
    blocker =
      input.continuation.retryNote ||
      "Distinct bounded internal follow-up queued automatically.";
  } else if (
    input.continuation.queue &&
    input.continuation.reason === "transient-retry" &&
    proposed &&
    decision.kind !== "pause"
  ) {
    status = "queued";
    state = "iteration_queued";
    blocker =
      input.continuation.retryNote ||
      "Retry of the same task after a transient failure; no finding invented.";
  } else {
    status = "blocked";
    state = decision.kind === "pause" ? "paused" : "failed";
    blocker =
      decision.kind === "pause"
        ? decision.reason
        : "No distinct bounded research follow-up or complete specialist/synthesis result was established.";
  }
  assertTransition("running", state);
  return { status, state, blocker, context };
}
