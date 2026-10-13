import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { readFileSync } from "node:fs";
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  db: vi.fn(),
  session: vi.fn(),
  evaluate: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("./db", () => ({
  getDb: mocks.db,
  getOrCreateBoardroomSession: mocks.session,
}));
vi.mock("./clientIntakeEvaluation", () => ({
  evaluateOwnedIntake: mocks.evaluate,
}));
vi.mock("./_core/sdk", () => ({ sdk: { authenticateRequest: mocks.auth } }));
vi.mock("./_core/heartbeat", () => ({
  createHeartbeatJob: mocks.create,
  updateHeartbeatJob: mocks.update,
}));
import {
  selectAutomaticReview,
  automaticFailure,
  runAutomaticIntakeCallback,
  INTAKE_SHIFT_MS,
  type AutoJob,
} from "./clientIntakeAutomation";
import { activateIntakeSchedule } from "./clientIntakeSchedule";
const job = (overrides: Partial<AutoJob> = {}): AutoJob => ({
  id: "fixture",
  ownerId: 1,
  submissionId: "package-a",
  reviewerSlug: "research-retrieval-agent",
  ordinal: 0,
  state: "queued",
  attempts: 0,
  nextAttemptAtMs: 1,
  leaseToken: null,
  leaseExpiresAtMs: null,
  runningOwnerId: null,
  evaluationId: null,
  lastErrorCode: null,
  createdAtMs: 1,
  completedAtMs: null,
  ...overrides,
});
beforeEach(() => vi.clearAllMocks());
describe("24-hour automatic intake queue", () => {
  it("puts Rocky before domain reviewers regardless of row ordering", () => {
    const a = job(),
      b = job({ id: "domain", ordinal: 1, reviewerSlug: "archimedes" });
    expect(selectAutomaticReview([b, a], 2)?.reviewerSlug).toBe(
      "research-retrieval-agent",
    );
  });
  it("does not run another review while a live owner lease exists", () => {
    expect(
      selectAutomaticReview(
        [
          job({ state: "running", leaseExpiresAtMs: 50 }),
          job({ id: "domain", ordinal: 1 }),
        ],
        20,
      ),
    ).toBeNull();
  });
  it("continues after actual completion, without requiring a click", () => {
    const b = job({ id: "domain", ordinal: 1, reviewerSlug: "archimedes" });
    expect(selectAutomaticReview([job({ state: "completed" }), b], 2)).toBe(b);
  });
  it("does not overtake Rocky while he waits on a transient retry", () => {
    expect(
      selectAutomaticReview(
        [job({ nextAttemptAtMs: 500 }), job({ ordinal: 1 })],
        20,
      ),
    ).toBeNull();
  });
  it("can still review other evidence when one recipient has a recorded blocker", () => {
    const b = job({ id: "domain", ordinal: 1 });
    expect(selectAutomaticReview([job({ state: "blocked" }), b], 2)).toBe(b);
  });
  it("recovers expired leases but never an exhausted retry", () => {
    expect(
      selectAutomaticReview(
        [job({ state: "running", leaseExpiresAtMs: 1, attempts: 1 })],
        2,
      )?.id,
    ).toBe("fixture");
    expect(
      selectAutomaticReview(
        [job({ state: "running", leaseExpiresAtMs: 1, attempts: 3 })],
        2,
      ),
    ).toBeNull();
  });
  it("retries transient service failures with bounded backoff", () => {
    expect(
      automaticFailure(new Error("network timeout"), 1, 100),
    ).toMatchObject({ state: "queued", nextAttemptAtMs: 60100 });
    expect(automaticFailure(new Error("network timeout"), 3, 100).state).toBe(
      "blocked",
    );
  });
  it("does not retry authorization or byte-integrity failures", () => {
    expect(
      automaticFailure(new TRPCError({ code: "FORBIDDEN" }), 1, 100).state,
    ).toBe("blocked");
    expect(
      automaticFailure(
        new TRPCError({
          code: "PRECONDITION_FAILED",
          message: "Evidence integrity mismatch",
        }),
        1,
        100,
      ).state,
    ).toBe("blocked");
  });
  it("uses real 24-hour shift duration, not a 24-hour process timer", () => {
    expect(INTAKE_SHIFT_MS).toBe(86400000);
    const source = readFileSync(
      new URL("./clientIntakeAutomation.ts", import.meta.url),
      "utf8",
    );
    expect(source).not.toMatch(/setInterval|node-cron/);
    expect(source.replace(/\s+/g, "")).toContain(
      "scheduleCronTaskUid,user.taskUid",
    );
    expect(source.replace(/\s+/g, "")).toContain("runningOwnerId:ownerId");
    expect(source).toContain("getOrCreateBoardroomSession(ownerId)");
    expect(source).not.toContain("req.body");
  });
  it("denies ordinary user callback before accessing a database", async () => {
    mocks.auth.mockResolvedValue({ id: 1, isCron: false });
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    await runAutomaticIntakeCallback(
      { body: { ownerId: 2 } } as never,
      res as never,
    );
    expect(res.status).toHaveBeenCalledWith(403);
    expect(mocks.db).not.toHaveBeenCalled();
    expect(mocks.evaluate).not.toHaveBeenCalled();
  });
  it("cannot activate a scheduler on a preview or arbitrary target", async () => {
    await expect(
      activateIntakeSchedule(
        1,
        "fixture-cookie",
        "https://3000-preview.manus.computer",
      ),
    ).rejects.toThrow("Publish");
    await expect(
      activateIntakeSchedule(1, "fixture-cookie", "https://attacker.invalid"),
    ).rejects.toThrow("Publish");
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("requires authentication to register any schedule", async () => {
    await expect(
      activateIntakeSchedule(1, "", "https://axisovereign.com"),
    ).rejects.toThrow("Authentication");
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
