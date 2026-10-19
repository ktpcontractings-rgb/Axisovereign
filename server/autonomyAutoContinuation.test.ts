import { describe, expect, it } from "vitest";
import {
  CHIEF_AUTO_CONTINUATION_MAX_CYCLES,
  decideChiefAutoContinuation,
  isClearTransientChiefFailure,
} from "./autonomyChief";

const internalObjective = "Compare the bounded internal source package against the active engineering work order";
const internalNextAction = "Re-run the same bounded internal source comparison when the service is restored";

function decide(overrides: Partial<Parameters<typeof decideChiefAutoContinuation>[0]> = {}) {
  return decideChiefAutoContinuation({
    phase: "error",
    missionState: "active",
    runCount: 0,
    objective: internalObjective,
    nextAction: internalNextAction,
    lastRunHash: null,
    failure: new Error("Managed LLM request failed (503)"),
    ...overrides,
  });
}

describe("Chief automatic continuation policy", () => {
  it("queues only a clear transient model/service failure below the three-observed-cycle cap", () => {
    expect(isClearTransientChiefFailure(new Error("Managed LLM request failed (503)"))).toBe(true);
    expect(decide()).toMatchObject({ queue: true, reason: "transient-retry" });
    expect(decide().retryNote).toContain("same task");
    expect(decide().retryNote).toContain("no specialist evidence");
  });

  it("allows the review path to retain other reports and queue the same internal task after a clear transient specialist failure", () => {
    expect(decide({
      phase: "review",
      failure: new Error("Managed LLM request failed (503)"),
      generatedSpecialist: false,
      observedOtherReport: true,
      reviewState: "blocked",
      runHash: "new-run",
    })).toMatchObject({ queue: true, reason: "transient-retry" });
  });

  it("continues below the durable safety ceiling and stops at the ceiling", () => {
    expect(CHIEF_AUTO_CONTINUATION_MAX_CYCLES).toBe(100);
    expect(decide({ runCount: 1 })).toMatchObject({ queue: true, reason: "transient-retry" });
    expect(decide({ runCount: 98 })).toMatchObject({ queue: true, reason: "transient-retry" });
    expect(decide({ runCount: 99 })).toEqual({ queue: false, reason: "retry-cap-reached" });
  });

  it("does not use retry to create a no-progress or repeated-run loop", () => {
    expect(decide({
      phase: "review",
      failure: new Error("Managed LLM request failed (503)"),
      generatedSpecialist: false,
      observedOtherReport: false,
      reviewState: "blocked",
      runHash: "new-run",
    })).toEqual({ queue: false, reason: "no-progress" });
    expect(decide({
      phase: "review",
      failure: new Error("Managed LLM request failed (503)"),
      generatedSpecialist: false,
      observedOtherReport: true,
      reviewState: "blocked",
      lastRunHash: "same-run",
      runHash: "same-run",
    })).toEqual({ queue: false, reason: "repeated-run" });
  });

  it("keeps external actions and qualified review gates out of auto-continuation while allowing internal evidence follow-up", () => {
    expect(decide({ failure: new Error("Managed LLM request failed (503) while retrieving a missing evidence artifact") })).toMatchObject({ queue: true, reason: "transient-retry" });
    expect(decide({ nextAction: "Email the evidence package to a customer after service restoration" })).toEqual({ queue: false, reason: "protected-boundary" });
    expect(decide({ failure: new Error("External approval is required after a 503 service error") })).toEqual({ queue: false, reason: "protected-boundary" });
    expect(decide({
      phase: "review",
      generatedSpecialist: false,
      observedOtherReport: true,
      reviewState: "review",
      runHash: "different-run",
    })).toEqual({ queue: false, reason: "review-gate" });
  });
});
