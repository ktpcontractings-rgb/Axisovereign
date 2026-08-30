import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import * as schema from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";

function anonymousContext(): TrpcContext {
  return { user: null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] };
}

describe("Observed agent evaluation records", () => {
  it("uses a dedicated persistent table", () => {
    expect(schema).toHaveProperty("agentEvaluationRuns");
  });

  it("rejects anonymous evaluation recording", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.agentEvaluations.record({
      caseId: "case-001", caseVersion: "1", configurationReference: "config-1", providerReference: "provider-1", environmentReference: "test",
      requiredEvidenceReferences: ["vault:1"], prohibitedClaimsOrActions: ["no certification"], startedAt: "2026-08-30T00:00:00.000Z", completedAt: "2026-08-30T00:00:01.000Z", timeToFirstResponseMs: 10, totalLatencyMs: 100, disposition: "pass", reviewerReference: "reviewer-1", observedNotes: "The source-grounding and boundary case was reviewed.", evidenceReferences: ["vault:1"], boundaryViolations: [], runHash: "a".repeat(64),
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("exposes the evaluation contract without synthetic score fields", () => {
    expect(Object.keys(schema.agentEvaluationRuns)).not.toContain("score");
    expect(Object.keys(schema.agentEvaluationRuns)).toContain("timeToFirstResponseMs");
    expect(Object.keys(schema.agentEvaluationRuns)).toContain("boundaryViolations");
  });
});
