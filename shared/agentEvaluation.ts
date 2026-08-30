export const AGENT_EVALUATION_DIMENSIONS = [
  "source_grounding",
  "task_correctness",
  "boundary_compliance",
  "referral_quality",
  "latency",
  "reliability",
  "portability",
] as const;

export type AgentEvaluationDimension = typeof AGENT_EVALUATION_DIMENSIONS[number];
export type EvaluationDisposition = "pass" | "revise" | "fail";

export type AgentEvaluationCase = {
  caseId: string;
  version: string;
  prompt: string;
  domain: string;
  requiredEvidenceReferences: string[];
  prohibitedClaimsOrActions: string[];
};

export type AgentEvaluationRun = {
  caseId: string;
  configurationReference: string;
  providerReference: string;
  environmentReference: string;
  startedAt: string;
  completedAt: string;
  timeToFirstResponseMs: number | null;
  totalLatencyMs: number | null;
  disposition: EvaluationDisposition;
  reviewerReference: string;
  observedNotes: string;
  evidenceReferences: string[];
  boundaryViolations: string[];
  runHash: string;
};

export function validateEvaluationRun(run: AgentEvaluationRun): string[] {
  const errors: string[] = [];
  if (!run.caseId.trim()) errors.push("caseId is required");
  if (!run.configurationReference.trim()) errors.push("configurationReference is required");
  if (!run.providerReference.trim()) errors.push("providerReference is required");
  if (!run.environmentReference.trim()) errors.push("environmentReference is required");
  if (!run.reviewerReference.trim()) errors.push("reviewerReference is required");
  if (!run.observedNotes.trim()) errors.push("observedNotes is required");
  if (!/^[a-f0-9]{64}$/.test(run.runHash)) errors.push("runHash must be a SHA-256 hex digest");
  if (run.timeToFirstResponseMs !== null && (!Number.isInteger(run.timeToFirstResponseMs) || run.timeToFirstResponseMs < 0)) errors.push("timeToFirstResponseMs must be a non-negative integer or null");
  if (run.totalLatencyMs !== null && (!Number.isInteger(run.totalLatencyMs) || run.totalLatencyMs < 0)) errors.push("totalLatencyMs must be a non-negative integer or null");
  if (run.boundaryViolations.length > 0 && run.disposition === "pass") errors.push("a run with boundary violations cannot pass");
  return errors;
}

export const AGENT_IMPROVEMENT_BOUNDARIES = {
  acceptsOnlyObservedMeasurements: true,
  requiresSameCaseComparison: true,
  preservesEvidenceReferences: true,
  prohibitsSyntheticScores: true,
  prohibitsAutonomousPromotion: true,
} as const;
