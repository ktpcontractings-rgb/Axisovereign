import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
const mocks = vi.hoisted(() => ({
  row: vi.fn(),
  detail: vi.fn(),
  db: vi.fn(),
  session: vi.fn(),
  agents: vi.fn(),
  bytes: vi.fn(),
  llm: vi.fn(),
}));
vi.mock("./clientIntakeService", () => ({
  getOwnedIntake: mocks.row,
  projectIntakeDetail: mocks.detail,
}));
vi.mock("./db", () => ({
  getDb: mocks.db,
  getOwnedSession: mocks.session,
  getRecoveredAgents: mocks.agents,
}));
vi.mock("./rockyArtifactReview", () => ({
  getBoundedBytes: mocks.bytes,
  verifiedArtifactBytes: vi.fn(),
  extractArtifactText: vi.fn(),
}));
vi.mock("./_core/llm", () => ({
  invokeLLM: mocks.llm,
  listLLMModels: vi.fn(),
}));
import {
  evaluateOwnedIntake,
  intakeReviewResultSchema,
} from "./clientIntakeEvaluation";
import { buildIntakeMetrics } from "./clientIntakeMetrics";
const request = {
  id: "4b0b04c9-cb80-4d41-b08a-8877bb5a5e6b",
  ownerId: 1,
  sessionId: 9,
  reviewerSlug: "archimedes",
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.row.mockResolvedValue({});
  mocks.detail.mockReturnValue({ reviewerSlugs: ["archimedes"] });
  mocks.session.mockResolvedValue({ isActive: true });
  mocks.agents.mockResolvedValue([{ slug: "archimedes", status: "active" }]);
});
describe("intake evidence review gates", () => {
  it("denies a reviewer who is not assigned before reading bytes", async () => {
    await expect(
      evaluateOwnedIntake({ ...request, reviewerSlug: "other" }),
    ).rejects.toThrow("not assigned");
    expect(mocks.bytes).not.toHaveBeenCalled();
    expect(mocks.llm).not.toHaveBeenCalled();
  });
  it("requires an active owner consultation before review", async () => {
    mocks.session.mockResolvedValue(undefined);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("active owner");
    expect(mocks.bytes).not.toHaveBeenCalled();
  });
  it("does not attribute a response to an unavailable agent", async () => {
    mocks.agents.mockResolvedValue([]);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("unavailable");
    expect(mocks.llm).not.toHaveBeenCalled();
  });
  it("cannot record approval through a model-returned flag", () => {
    const result = {
      disposition: "ACCEPT_EVIDENCE",
      summary: "A".repeat(80),
      findings: ["actual byte hash matches"],
      missingEvidence: [],
      recommendedNextAction: "Obtain independent engineering review",
      engineeringApproved: false,
      releaseApproved: false,
    };
    expect(intakeReviewResultSchema.parse(result).engineeringApproved).toBe(
      false,
    );
    expect(() =>
      intakeReviewResultSchema.parse({ ...result, engineeringApproved: true }),
    ).toThrow();
    expect(() =>
      intakeReviewResultSchema.parse({
        ...result,
        disposition: "VERIFIED_TRACED",
      }),
    ).toThrow();
    expect(() =>
      intakeReviewResultSchema.parse({ ...result, summary: "" }),
    ).toThrow();
  });
  it("requires actual-byte retrieval, model output and an atomic completion record", () => {
    const s = readFileSync(
      new URL("./clientIntakeEvaluation.ts", import.meta.url),
      "utf8",
    );
    expect(s.indexOf("verifiedArtifactBytes(artifact")).toBeLessThan(
      s.indexOf("invokeLLM({"),
    );
    expect(s).toMatch(/verifiedArtifactBytes\(\s*manifest/);
    expect(s).toContain("intakeReviewResultSchema.parse(JSON.parse(raw))");
    expect(s).toContain("db.transaction");
    expect(s).toContain("responseSha256 = intakeHash(raw)");
    expect(s).toContain("review_lease_lost");
    expect(s).toMatch(/state:\s*["']failed["']/);
    expect(s).not.toContain("REVISED_APPROVED");
    expect(s).toContain("runningOwnerId: ownerId");
    expect(s).toContain("runningOwnerId: null");
  });
  it("reports absence of observed events rather than current time or invented values", () => {
    const m = buildIntakeMetrics(
      {
        total: 0,
        lastIntakeAtMs: null,
        completed: 0,
        pending: 0,
        failed: 0,
        lastReview: null,
      },
      7,
    );
    expect(m.lastSuccessfulIntakeAtMs).toBeNull();
    expect(m.lastSuccessfulAgentReview).toBeNull();
    expect(m.memoriesAdded).toBeNull();
    expect(m.retrievalLatencyMs).toBeNull();
    expect(m.sourcesIngested).toBe(0);
    expect(m.metricsQueryLatencyMs).toBe(7);
  });
  it("uses recorded counts and timestamp when observations exist", () => {
    const m = buildIntakeMetrics(
      {
        total: 3,
        lastIntakeAtMs: 1000,
        completed: 1,
        pending: 8,
        failed: 1,
        lastReview: { reviewerSlug: "archimedes", completedAtMs: 2000 },
      },
      9,
    );
    expect(m.sourcesIngested).toBe(3);
    expect(m.lastSuccessfulIntakeAtMs).toBe(1000);
    expect(m.reviewsPending).toBe(8);
    expect(m.lastSuccessfulAgentReview?.reviewerSlug).toBe("archimedes");
    expect(m.memoriesAdded).toBeNull();
  });
});
