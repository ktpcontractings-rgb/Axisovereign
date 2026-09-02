import { describe, expect, it } from "vitest";
import { BUILD_TO_TEST_PLAN, BUILD_TO_TEST_PLAN_VERSION } from "../shared/buildToTestPlan";
import { buildToTestReleaseBlocker, nextReadyWorkCodes, workItemCompletionError, workItemPredecessorError, workItemTransitionError } from "./buildToTestGuards";

const runtimeItems = () => BUILD_TO_TEST_PLAN.map(item => ({
  workCode: item.workCode,
  status: item.predecessorCodes.length ? "planned" : "ready",
  predecessorCodes: item.predecessorCodes,
  releaseImpact: item.releaseImpact,
}));

describe("build-to-test operating plan", () => {
  it("defines one versioned, sequential twelve-step route from intake through controlled release", () => {
    expect(BUILD_TO_TEST_PLAN_VERSION).toBe("AXS-BTT-1.0");
    expect(BUILD_TO_TEST_PLAN).toHaveLength(12);
    expect(BUILD_TO_TEST_PLAN.map(item => item.sequence)).toEqual(Array.from({ length: 12 }, (_, index) => index + 1));
    expect(BUILD_TO_TEST_PLAN[0]?.workCode).toBe("BTT-01");
    expect(BUILD_TO_TEST_PLAN.at(-1)?.workCode).toBe("BTT-12");
    expect(BUILD_TO_TEST_PLAN.every(item => item.responsibleRole && item.completionCriteria && item.requiredArtifactTypes.length)).toBe(true);
  });

  it("opens only predecessor-free work and blocks dependent work until evidence-reviewed predecessors complete", () => {
    const items = runtimeItems();
    expect(nextReadyWorkCodes(items)).toEqual([]);
    const btt04 = items.find(item => item.workCode === "BTT-04")!;
    expect(workItemPredecessorError(btt04, items)).toContain("BTT-02, BTT-03");
    for (const item of items) if (["BTT-02", "BTT-03"].includes(item.workCode)) item.status = "complete";
    expect(workItemPredecessorError(btt04, items)).toBeNull();
  });

  it("enforces monotonic work transitions and immutable completion", () => {
    expect(workItemTransitionError("ready", "in_progress")).toBeNull();
    expect(workItemTransitionError("in_progress", "complete")).toContain("Invalid");
    expect(workItemTransitionError("review_pending", "complete")).toBeNull();
    expect(workItemTransitionError("complete", "in_progress")).toContain("immutable");
  });

  it("requires an accountable assignee, execution record, verified-evidence references, and accepted human review before completion", () => {
    expect(workItemCompletionError({ assignedToName: null, executionReference: null, evidenceVaultDocumentIds: [], reviewDisposition: "unreviewed" })).toContain("assignee");
    expect(workItemCompletionError({ assignedToName: "Qualified reviewer", executionReference: "EXEC-001", evidenceVaultDocumentIds: [7], reviewDisposition: "accepted", reviewerRole: "Engineering lead", reviewerReference: "REV-001", reviewNote: "Reviewed against the recorded acceptance criteria." })).toBeNull();
  });

  it("blocks manifest, prototype, and delivery actions at the appropriate unfinished work items", () => {
    const items = runtimeItems();
    expect(buildToTestReleaseBlocker(items, ["blocks_manifest"])).toContain("BTT-01");
    expect(buildToTestReleaseBlocker(items, ["blocks_manifest", "blocks_prototype"])).toContain("BTT-11");
    expect(buildToTestReleaseBlocker(items, ["blocks_manifest", "blocks_prototype", "blocks_delivery"])).toContain("BTT-12");
    for (const item of items) item.status = "complete";
    expect(buildToTestReleaseBlocker(items, ["blocks_manifest", "blocks_prototype", "blocks_delivery"])).toBeNull();
  });
});
