import { beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import {
  agentCollaborationHandoffs,
  clientIntakeSubmissions,
  clientIntakeAutomation,
  clientIntakeReviewJobs,
  forensicEvents,
} from "../drizzle/schema";
import {
  INTAKE_EXAMPLE_MANIFEST,
  intakeSubmitSchema,
} from "../shared/clientIntake";
import { canonicalJson, intakeHash } from "./clientIntakeValidation";
const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  put: vi.fn(),
  get: vi.fn(),
}));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
vi.mock("./storage", () => ({ storagePut: mocks.put, storageGet: mocks.get }));
import {
  downloadOwnedIntake,
  getOwnedIntake,
  listOwnedIntakes,
  projectIntakeDetail,
  submitClientIntake,
} from "./clientIntakeService";
import { clientIntakeRouter } from "./clientIntakeRouter";
import type { TrpcContext } from "./_core/context";
type Row = typeof clientIntakeSubmissions.$inferSelect;
let rows: Row[], events: unknown[], handoffs: unknown[], autoJobs: unknown[], failAudit: boolean;
function fakeDb() {
  const db = {
    select: () => {
      let table: unknown,
        values: unknown[] = [],
        offset = 0,
        limit = 50;
      const chain = {
        from: (t: unknown) => {
          table = t;
          values = t === clientIntakeSubmissions ? [...rows] : [];
          return chain;
        },
        where: (filter: Parameters<MySqlDialect["sqlToQuery"]>[0]) => {
          const q = new MySqlDialect().sqlToQuery(filter);
          values = rows.filter(
            (row) =>
              q.params[0] === row.ownerId &&
              (q.params.length < 2 ||
                q.params[1] === row.id ||
                q.params[1] === row.requestKey),
          );
          return chain;
        },
        orderBy: () => chain,
        offset: (n: number) => {
          offset = n;
          return chain;
        },
        limit: (n: number) => {
          limit = n;
          return chain;
        },
        then: (
          resolve: (value: unknown[]) => unknown,
          reject?: (e: unknown) => unknown,
        ) =>
          Promise.resolve(
            table === clientIntakeSubmissions
              ? values.slice(offset, offset + limit)
              : [],
          ).then(resolve, reject),
      };
      return chain;
    },
    insert: (t: unknown) => ({
      values: (row: Row | unknown) => {
        if(t === clientIntakeAutomation) return { onDuplicateKeyUpdate: async () => undefined };
        return (async () => {
        if (t === forensicEvents) {
          if (failAudit) throw new Error("audit unavailable");
          events.push(row);
        } else if (t === agentCollaborationHandoffs) handoffs.push(row);
        else if(t === clientIntakeReviewJobs) autoJobs.push(row);
        else rows.push(row as Row);
        })();
      },
    }),
    transaction: async (fn: (tx: unknown) => Promise<void>) => {
      const snapshot = [...rows],
        audits = [...events],
        priorHandoffs = [...handoffs], priorJobs = [...autoJobs];
      try {
        await fn(db);
      } catch (e) {
        rows = snapshot;
        events = audits;
        handoffs = priorHandoffs;
        autoJobs = priorJobs;
        throw e;
      }
    },
  };
  return db;
}
const validInput = () =>
  intakeSubmitSchema.parse({
    requestKey: crypto.randomUUID(),
    fileName: "synthetic.py",
    fileContent: Buffer.from("# synthetic-only, never run\n").toString(
      "base64",
    ),
    clientReference: "TEST-ONLY",
    tier: "forensic",
    domain: "manufacturing",
    manifestText: JSON.stringify({
      ...INTAKE_EXAMPLE_MANIFEST,
      source: { revision: "abc123", units: "mm", generator: "synthetic.py" },
    }),
  });
function context(id: number | null): TrpcContext {
  return {
    user:
      id === null
        ? null
        : {
            id,
            openId: "synthetic",
            name: "Synthetic",
            role: "user",
            email: null,
            loginMethod: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            lastSignedIn: new Date(),
          },
    req: { protocol: "https", headers: {} },
    res: { clearCookie: vi.fn() },
  };
}
beforeEach(() => {
  vi.clearAllMocks();
  rows = [];
  events = [];
  handoffs = [];
  autoJobs = [];
  failAudit = false;
  mocks.getDb.mockResolvedValue(fakeDb());
  mocks.put.mockImplementation(async (key: string) => ({
    key,
    url: "https://private.test/never-exposed",
  }));
  mocks.get.mockResolvedValue({ url: "https://private.test/short-lived" });
});
describe("intake persistence and authorization", () => {
  it("stores received bytes separately and commits pending status plus audit", async () => {
    const r = await submitClientIntake(101, validInput());
    expect(rows).toHaveLength(1);
    expect(events).toHaveLength(1);
    expect(mocks.put).toHaveBeenCalledTimes(2);
    expect(handoffs).toHaveLength(4);
    expect(autoJobs).toHaveLength(4);
    expect(JSON.stringify(autoJobs)).toContain("research-retrieval-agent");
    expect(JSON.stringify(handoffs)).toContain("proposed");
    expect(JSON.stringify(events)).toContain("CLIENT_INTAKE_SUBMISSION");
    expect(rows[0].status).toBe("pending_review");
    expect(r).not.toHaveProperty("artifactStorageKey");
    expect(r).not.toHaveProperty("artifactStorageUrl");
    expect(r.receipt.sha256).toBe(intakeHash(canonicalJson(r.receipt.payload)));
    expect(r.receipt.payload.ownerId).toBe(101);
  });
  it("reuses a retry key without uploading or logging twice", async () => {
    const input = validInput();
    const a = await submitClientIntake(102, input),
      b = await submitClientIntake(102, input);
    expect(handoffs).toHaveLength(4);
    expect(autoJobs).toHaveLength(4);
    expect(JSON.stringify(autoJobs)).toContain("research-retrieval-agent");
    expect(b.id).toBe(a.id);
    expect(b.reused).toBe(true);
    expect(rows).toHaveLength(1);
    expect(events).toHaveLength(1);
    expect(mocks.put).toHaveBeenCalledTimes(2);
  });
  it("rejects retry keys reused for changed content", async () => {
    const input = validInput();
    await submitClientIntake(103, input);
    await expect(
      submitClientIntake(103, { ...input, clientReference: "different" }),
    ).rejects.toThrow("different content");
  });
  it("never accepts a storage failure as a completed submission", async () => {
    mocks.put.mockRejectedValue(
      new Error("private credentials are never echoed"),
    );
    await expect(submitClientIntake(104, validInput())).rejects.toThrow(
      "Storage upload failed",
    );
    expect(rows).toHaveLength(0);
    expect(events).toHaveLength(0);
  });
  it("rolls back the submission when mandatory audit persistence fails", async () => {
    failAudit = true;
    await expect(submitClientIntake(105, validInput())).rejects.toThrow(
      "not committed",
    );
    expect(rows).toHaveLength(0);
    expect(autoJobs).toHaveLength(0);
  });
  it("audits a malformed manifest without retaining raw content", async () => {
    await expect(
      submitClientIntake(106, { ...validInput(), manifestText: "{" }),
    ).rejects.toThrow("valid JSON");
    expect(mocks.put).not.toHaveBeenCalled();
    expect(events).toHaveLength(1);
    expect(JSON.stringify(events)).not.toContain("manifestText");
  });
  it("isolates another user even if they know a valid submission identifier", async () => {
    const r = await submitClientIntake(107, validInput());
    await expect(getOwnedIntake(108, r.id)).rejects.toThrow("not found");
    expect((await listOwnedIntakes(108, 25, 0)).items).toEqual([]);
    await expect(downloadOwnedIntake(108, r.id, "artifact")).rejects.toThrow(
      "not found",
    );
    expect(mocks.get).not.toHaveBeenCalled();
  });
  it("detects tampered metadata before returning receipt or download", async () => {
    const r = await submitClientIntake(109, validInput());
    rows[0].artifactSha256 = "0".repeat(64);
    expect(() => projectIntakeDetail(rows[0])).toThrow("integrity");
    await expect(downloadOwnedIntake(109, r.id, "artifact")).rejects.toThrow(
      "integrity",
    );
    expect(mocks.get).not.toHaveBeenCalled();
  });
  it("logs download authorization and does not return a link if audit fails", async () => {
    const r = await submitClientIntake(110, validInput());
    const d = await downloadOwnedIntake(110, r.id, "manifest");
    expect(d.fileName).toBe("manifest.json");
    expect(events).toHaveLength(2);
    failAudit = true;
    await expect(downloadOwnedIntake(110, r.id, "artifact")).rejects.toThrow(
      "audit unavailable",
    );
  });
  it("requires authentication for every intake procedure", async () => {
    const caller = clientIntakeRouter.createCaller(context(null));
    await expect(caller.submit(validInput())).rejects.toThrow(
      "Authentication required",
    );
    await expect(caller.metrics()).rejects.toThrow("Authentication required");
    await expect(caller.automation()).rejects.toThrow("Authentication required");
    await expect(caller.setAutomation({enabled:true})).rejects.toThrow("Authentication required");
    await expect(caller.activateAutomation()).rejects.toThrow("Authentication required");
    await expect(
      caller.evaluations({ id: crypto.randomUUID() }),
    ).rejects.toThrow("Authentication required");
    await expect(
      caller.evaluate({
        id: crypto.randomUUID(),
        sessionId: 9,
        reviewerSlug: "archimedes",
      }),
    ).rejects.toThrow("Authentication required");
    await expect(caller.list({ limit: 25, offset: 0 })).rejects.toThrow(
      "Authentication required",
    );
    await expect(
      caller.reviewQueue({ id: crypto.randomUUID() }),
    ).rejects.toThrow("Authentication required");
    await expect(caller.get({ id: crypto.randomUUID() })).rejects.toThrow(
      "Authentication required",
    );
    await expect(
      caller.download({ id: crypto.randomUUID(), kind: "artifact" }),
    ).rejects.toThrow("Authentication required");
    expect(mocks.getDb).not.toHaveBeenCalled();
  });
  it("derives ownership from authentication, not client fields", async () => {
    const caller = clientIntakeRouter.createCaller(context(111));
    await caller.submit(validInput());
    expect(rows[0].ownerId).toBe(111);
    await expect(
      caller.submit({ ...validInput(), ownerId: 999 } as never),
    ).rejects.toThrow();
  });
  it("limits new attempts without extra uploads", async () => {
    const input = validInput();
    for (let i = 0; i < 6; i++) await submitClientIntake(112, input);
    await expect(submitClientIntake(112, input)).rejects.toThrow("six intake");
    expect(mocks.put).toHaveBeenCalledTimes(2);
  });
});
