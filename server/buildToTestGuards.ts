import type { BuildToTestReleaseImpact } from "../shared/buildToTestPlan";

type WorkItemState = {
  workCode: string;
  status: string;
  predecessorCodes: unknown;
  releaseImpact: string;
};

const terminalSuccess = new Set(["complete", "waived"]);

export function normalizedStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && Boolean(entry.trim())).map(entry => entry.trim()) : [];
}

export function workItemPredecessorError(item: WorkItemState, allItems: WorkItemState[]) {
  const predecessors = normalizedStringArray(item.predecessorCodes);
  if (!predecessors.length) return null;
  const statusByCode = new Map(allItems.map(candidate => [candidate.workCode, candidate.status]));
  const incomplete = predecessors.filter(code => !terminalSuccess.has(statusByCode.get(code) ?? "missing"));
  return incomplete.length ? `Complete predecessor work items before advancing ${item.workCode}: ${incomplete.join(", ")}.` : null;
}

export function workItemTransitionError(currentStatus: string, nextStatus: string) {
  if (currentStatus === "complete") return "Completed work items are immutable; create a superseding package version if the evidence changes.";
  if (currentStatus === "waived") return "Waived work items are immutable; create a superseding package version if the disposition changes.";
  const allowed: Record<string, string[]> = {
    planned: ["ready", "in_progress", "blocked"],
    ready: ["in_progress", "blocked"],
    in_progress: ["evidence_submitted", "blocked"],
    evidence_submitted: ["review_pending", "in_progress", "blocked"],
    review_pending: ["complete", "in_progress", "blocked"],
    blocked: ["ready", "in_progress"],
  };
  return allowed[currentStatus]?.includes(nextStatus) ? null : `Invalid work-item transition from ${currentStatus} to ${nextStatus}.`;
}

export function workItemCompletionError(input: {
  assignedToName?: string | null;
  executionReference?: string | null;
  evidenceVaultDocumentIds: unknown;
  reviewDisposition?: string | null;
  reviewerRole?: string | null;
  reviewerReference?: string | null;
  reviewNote?: string | null;
}) {
  if (!input.assignedToName?.trim()) return "An accountable assignee is required before completion.";
  if (!input.executionReference?.trim()) return "An execution record reference is required before completion.";
  if (!normalizedStringArray(input.evidenceVaultDocumentIds).length && !(Array.isArray(input.evidenceVaultDocumentIds) && input.evidenceVaultDocumentIds.length)) return "At least one verified Vault evidence document is required before completion.";
  if (input.reviewDisposition !== "accepted") return "A human review disposition of accepted is required before completion.";
  if (!input.reviewerRole?.trim() || !input.reviewerReference?.trim() || !input.reviewNote?.trim()) return "Reviewer role, reference, and review note are required before completion.";
  return null;
}

export function buildToTestReleaseBlocker(items: WorkItemState[], impacts: BuildToTestReleaseImpact[]) {
  if (!items.length) return null;
  const blocking = items.filter(item => impacts.includes(item.releaseImpact as BuildToTestReleaseImpact) && item.status !== "complete");
  return blocking.length ? `Complete required build-to-test items before this action: ${blocking.map(item => item.workCode).join(", ")}.` : null;
}

export function nextReadyWorkCodes(items: WorkItemState[]) {
  return items.filter(item => item.status === "planned" && !workItemPredecessorError(item, items)).map(item => item.workCode);
}
