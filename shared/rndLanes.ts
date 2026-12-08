/**
 * Axi-Sovereign R&D restoration contracts.
 *
 * Phase One is intentionally source-only. These types describe the target
 * exploration/qualification/release model without changing the current
 * MySQL-backed runtime, Hive behavior, or database schema.
 */

export const RND_CONTRACT_ID = "axi-rnd-lanes/1" as const;

export const RND_LANES = ["exploration", "qualification", "release"] as const;
export type RndLane = (typeof RND_LANES)[number];

export const RND_STATES = [
  "draft",
  "queued",
  "running",
  "exploratory_result",
  "iteration_queued",
  "qualification_queued",
  "qualification_in_progress",
  "qualification_failed",
  "qualification_passed",
  "professional_review",
  "physical_validation",
  "release_review",
  "released",
  "paused",
  "failed",
  "cancelled",
  "archived",
] as const;
export type RndState = (typeof RND_STATES)[number];

export const EXPLORATORY_LABELS = [
  "exploratory",
  "internal-only",
  "unvalidated",
  "not-physical-evidence",
  "not-professional-approval",
  "not-production-ready",
] as const;
export type ExploratoryLabel = (typeof EXPLORATORY_LABELS)[number];

export type RndStateTransition = {
  readonly from: RndState;
  readonly to: readonly RndState[];
};

export const RND_TRANSITIONS: readonly RndStateTransition[] = [
  { from: "draft", to: ["queued", "cancelled"] },
  { from: "queued", to: ["running", "paused", "cancelled"] },
  { from: "running", to: ["exploratory_result", "iteration_queued", "qualification_queued", "failed", "paused", "cancelled"] },
  { from: "exploratory_result", to: ["iteration_queued", "qualification_queued", "archived"] },
  { from: "iteration_queued", to: ["running", "paused", "cancelled"] },
  { from: "qualification_queued", to: ["qualification_in_progress", "paused", "cancelled"] },
  { from: "qualification_in_progress", to: ["qualification_passed", "qualification_failed", "failed", "paused"] },
  { from: "qualification_failed", to: ["iteration_queued", "qualification_queued", "archived"] },
  { from: "qualification_passed", to: ["professional_review", "physical_validation", "release_review", "archived"] },
  { from: "professional_review", to: ["physical_validation", "release_review", "iteration_queued", "paused", "archived"] },
  { from: "physical_validation", to: ["release_review", "iteration_queued", "paused", "archived"] },
  { from: "release_review", to: ["released", "iteration_queued", "paused", "archived"] },
  { from: "released", to: ["archived"] },
  { from: "paused", to: ["queued", "iteration_queued", "qualification_queued", "cancelled", "archived"] },
  { from: "failed", to: ["iteration_queued", "queued", "archived"] },
  { from: "cancelled", to: ["archived"] },
];

export const ESCALATION_BOUNDARIES = [
  "professional-approval",
  "physical-validation",
  "manufacturing-or-machine-execution",
  "legal-or-patent-conclusion",
  "external-disclosure",
  "customer-commitment",
  "licensing",
  "production-deployment",
  "safety-or-regulatory-claim",
] as const;
export type EscalationBoundary = (typeof ESCALATION_BOUNDARIES)[number];

export type ContinuationDecision =
  | { kind: "continue"; reason: "bounded-internal-next-action" | "useful-failure"; nextState: "iteration_queued" | "qualification_queued" }
  | { kind: "pause"; reason: "budget-exhausted" | "owner-paused" | "irreproducible-output" }
  | { kind: "escalate"; boundary: EscalationBoundary; reason: string }
  | { kind: "fail"; reason: string };

export type ContinuationInput = {
  lane: RndLane;
  currentState: RndState;
  nextAction: string | null;
  hasDeclaredInputs: boolean;
  hasFiniteBudget: boolean;
  producedDistinctResult: boolean;
  producedUsefulFailure: boolean;
  budgetExhausted: boolean;
  ownerPaused: boolean;
  irreproducibleOutput: boolean;
  escalationBoundary?: EscalationBoundary;
  promoteToQualification?: boolean;
};

export type ExploratoryArtifact = {
  studyId: string;
  iterationId: string;
  artifactId: string;
  artifactType: string;
  artifactRevision: string;
  sourceReferences: readonly string[];
  inputManifest: Readonly<Record<string, unknown>>;
  parameterManifest: Readonly<Record<string, unknown>>;
  runtimeAndToolIdentity: string;
  artifactHash: string;
  labels: readonly ExploratoryLabel[];
  uncertaintyAndLimitations: readonly string[];
  physicalValidationPerformed: false;
  professionalApprovalGranted: false;
  externalReleaseAuthorized: false;
};

const transitionMap = new Map<RndState, readonly RndState[]>(RND_TRANSITIONS.map(({ from, to }) => [from, to]));

export function isRndLane(value: unknown): value is RndLane {
  return typeof value === "string" && (RND_LANES as readonly string[]).includes(value);
}

export function isRndState(value: unknown): value is RndState {
  return typeof value === "string" && (RND_STATES as readonly string[]).includes(value);
}

export function canTransition(from: RndState, to: RndState): boolean {
  return transitionMap.get(from)?.includes(to) ?? false;
}

export function assertTransition(from: RndState, to: RndState): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid R&D transition: ${from} -> ${to}`);
  }
}

export function hasAllExploratoryLabels(labels: readonly string[]): labels is readonly ExploratoryLabel[] {
  return EXPLORATORY_LABELS.every(label => labels.includes(label));
}

export function validateExploratoryArtifact(artifact: ExploratoryArtifact): void {
  if (!hasAllExploratoryLabels(artifact.labels)) {
    throw new Error("Exploratory artifacts require all mandatory exploratory labels.");
  }
  if (artifact.physicalValidationPerformed || artifact.professionalApprovalGranted || artifact.externalReleaseAuthorized) {
    throw new Error("Exploratory artifacts cannot claim physical validation, professional approval, or release authorization.");
  }
  if (!/^[a-f0-9]{64}$/i.test(artifact.artifactHash)) {
    throw new Error("Exploratory artifacts require a SHA-256 artifact hash.");
  }
  if (!artifact.studyId || !artifact.iterationId || !artifact.artifactId || !artifact.artifactRevision) {
    throw new Error("Exploratory artifacts require study, iteration, artifact, and revision identifiers.");
  }
}

export function decideContinuation(input: ContinuationInput): ContinuationDecision {
  if (input.ownerPaused) return { kind: "pause", reason: "owner-paused" };
  if (input.budgetExhausted) return { kind: "pause", reason: "budget-exhausted" };
  if (input.irreproducibleOutput) return { kind: "pause", reason: "irreproducible-output" };
  if (input.escalationBoundary) {
    return { kind: "escalate", boundary: input.escalationBoundary, reason: "The next action crosses a protected professional, physical, legal, external, or production boundary." };
  }
  if (!input.nextAction?.trim() || !input.hasDeclaredInputs || !input.hasFiniteBudget) {
    return { kind: "fail", reason: "A bounded internal next action, declared inputs, and a finite budget are required." };
  }
  if (input.promoteToQualification) {
    return { kind: "continue", reason: "bounded-internal-next-action", nextState: "qualification_queued" };
  }
  if (input.producedDistinctResult) {
    return { kind: "continue", reason: "bounded-internal-next-action", nextState: "iteration_queued" };
  }
  if (input.producedUsefulFailure) {
    return { kind: "continue", reason: "useful-failure", nextState: "iteration_queued" };
  }
  return { kind: "fail", reason: "No distinct result or useful failure was produced." };
}
