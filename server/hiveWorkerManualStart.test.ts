import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
const mocks = vi.hoisted(() => ({ authenticate: vi.fn(), list: vi.fn(), rows: [] as unknown[][], taskLookup: vi.fn() }));
vi.mock("./_core/sdk", () => ({ sdk: { authenticateRequest: mocks.authenticate } }));
vi.mock("./db", async importOriginal => {
  const actual = await importOriginal<typeof import("./db")>();
  return {
    ...actual,
    listHiveWorkerJobs: mocks.list,
    getHiveWorkerJobByTaskUid: mocks.taskLookup,
    getDb: vi.fn(async () => ({
      select: () => ({ from: () => ({ where: () => ({ limit: async () => mocks.rows.shift() ?? [] }) }) }),
    })),
  };
});
import { runHiveWorker, runHiveWorkerForOwner } from "./hiveWorker";
function response() {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res); res.json.mockReturnValue(res);
  return res;
}
const input = { ownerId: 1, workerId: 1, expectedMissionId: 90001 };
const job = { id: 1, ownerId: 1, status: "paused", objective: "Bounded internal project", scheduleCronTaskUid: "existing-task" };
describe("owner-authorized one-time Hive start", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.rows = []; });
  it("keeps the HTTP callback cron-only", async () => {
    mocks.authenticate.mockResolvedValue({ id: 1, role: "admin", isCron: false });
    const res = response();
    await runHiveWorker({} as Request, res as unknown as Response);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({ error: "cron-only" });
    expect(mocks.taskLookup).not.toHaveBeenCalled();
  });
  it("rejects a non-administrator before finding a worker", async () => {
    mocks.rows = [[{ id: 1, role: "user" }]];
    await expect(runHiveWorkerForOwner(input, response() as unknown as Response)).rejects.toThrow("Owner administrator required");
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("rejects a worker owned by someone else", async () => {
    mocks.rows = [[{ id: 1, role: "admin" }]];
    mocks.list.mockResolvedValue([{ ...job, ownerId: 2 }]);
    await expect(runHiveWorkerForOwner(input, response() as unknown as Response)).rejects.toThrow("Owner mission runner not found");
  });
  it("rejects a mission linked to another worker", async () => {
    mocks.rows = [[{ id: 1, role: "admin" }], [{ id: 90001, ownerId: 1, workerId: 2, state: "queued" }]];
    mocks.list.mockResolvedValue([job]);
    await expect(runHiveWorkerForOwner(input, response() as unknown as Response)).rejects.toThrow("Exact owner mission is not queued");
  });
  it("does not override a blocked or active mission", async () => {
    for (const state of ["blocked", "active", "review", "completed"]) {
      mocks.rows = [[{ id: 1, role: "admin" }], [{ id: 90001, workerId: 1, state }]];
      mocks.list.mockResolvedValue([job]);
      await expect(runHiveWorkerForOwner(input, response() as unknown as Response)).rejects.toThrow("Exact owner mission is not queued");
    }
  });
  it("respects a paused worker without model calls or fabricated cron credentials", async () => {
    mocks.rows = [[{ id: 1, role: "admin" }], [{ id: 90001, workerId: 1, state: "queued" }]];
    mocks.list.mockResolvedValue([job]);
    const res = response();
    await runHiveWorkerForOwner(input, res as unknown as Response);
    expect(res.json).toHaveBeenCalledWith({ ok: true, skipped: "paused" });
    expect(mocks.authenticate).not.toHaveBeenCalled();
    expect(mocks.taskLookup).not.toHaveBeenCalled();
  });
});
