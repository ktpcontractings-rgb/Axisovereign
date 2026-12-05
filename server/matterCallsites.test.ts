import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { syntheticMatterBackfill } from "./fixtures/matterBackfill";
import type { DurableMatterStore, MatterRecordEnvelope } from "./durableMatterStore";
import type { TrpcContext } from "./_core/context";
import { deterministicPrincipalId, resolvePrincipalContext } from "./_core/principalContext";

const spies = vi.hoisted(() => ({ legacy: vi.fn(() => { throw new Error("Legacy database bypass detected"); }), auth: vi.fn() }));
vi.mock("./db", async original => ({
  ...await original<typeof import("./db")>(),
  getSessionMessages: spies.legacy, listBoardroomProposals: spies.legacy, listResearchSprints: spies.legacy,
  listForensicEvents: spies.legacy, listVaultDocuments: spies.legacy, listLedgerEntries: spies.legacy,
  updateVaultStatus: spies.legacy, getOwnedSession: spies.legacy,
}));
vi.mock("./_core/sdk", () => ({ sdk: { authenticateRequest: spies.auth } }));
import { appRouter } from "./routers";
import { createBoardroomStreamHandler } from "./boardroomStream";
import { getSessionMessages, listForensicEvents } from "./matterLegacyAccess";

const matterId = "22222222-2222-4222-8222-222222222222";
function fixture() {
  const principalId = deterministicPrincipalId(101);
  const records: MatterRecordEnvelope[] = syntheticMatterBackfill(101).map((row, i) => ({ ...row,
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, matterId, principalId, evidenceState: "unverified",
  }));
  const store = {
    getMatter: vi.fn(async () => ({ id: matterId })),
    listMatterRecords: vi.fn(async (scope, type) => scope.matterId === matterId ? records.filter(row => row.recordType === type) : []),
    updateMatterRecordPayload: vi.fn(async (scope, id, payload) => {
      const row = records.find(x => x.id === id && x.matterId === scope.matterId);
      return row ? { ...row, payload: { ...row.payload, ...payload } } : null;
    }),
    recordMatterRecord: vi.fn(),
  } as unknown as DurableMatterStore;
  const ctx: TrpcContext = { user: { id: 101, role: "admin", openId: "synthetic", name: "Synthetic", email: null, loginMethod: "test", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} }, res: { clearCookie() {} }, durableMatterStore: store,
    principalContext: { userId: 101, principalId, principal_id: principalId, matterId, matter_id: matterId },
  };
  return { ctx, store };
}
describe("migrated matter callsites", () => {
  it("routes all seven helpers and actual read/status RPC paths through the bridge without a legacy call", async () => {
    const { ctx } = fixture(); spies.legacy.mockClear(); const caller = appRouter.createCaller(ctx);
    expect((await caller.boardroom.messages({ sessionId: 12 })).map(x => x.id)).toEqual([7, 8]);
    expect((await caller.boardroom.proposals({ sessionId: 12 })).length).toBe(1);
    expect((await caller.session.getSessionMessages({ sessionId: 12 })).length).toBe(2);
    expect((await caller.session.getContextForPrompt({ sessionId: 12 })).context).toContain("Synthetic earlier question");
    expect((await caller.vault.list()).length).toBe(1);
    expect((await caller.ledger.list()).length).toBe(1);
    expect((await caller.researchSprints.list()).length).toBe(1);
    expect((await listForensicEvents(ctx)).length).toBe(1);
    expect(await caller.files.deleteFile({ fileId: 9 })).toEqual({ success: true });
    await expect(caller.vault.updateStatus({ id: 9, status: "verified", reviewNote: "Synthetic metadata cannot establish bytes" })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(spies.legacy).not.toHaveBeenCalled();
  });
  it("preserves unauthenticated/admin denial and rejects absent, inconsistent and foreign-user scope", async () => {
    const { ctx } = fixture();
    await expect(appRouter.createCaller({ ...ctx, user: null }).boardroom.messages({ sessionId: 12 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(appRouter.createCaller({ ...ctx, principalContext: null }).ledger.list()).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(appRouter.createCaller({ ...ctx, principalContext: { ...ctx.principalContext!, userId: 999 } }).ledger.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(appRouter.createCaller({ ...ctx, principalContext: { ...ctx.principalContext!, matter_id: "wrong" } }).ledger.list()).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(appRouter.createCaller({ ...ctx, durableMatterStore: undefined }).ledger.list()).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
  });
  it("blocks unmigrated mixed workflows before any persistence", async () => {
    const { ctx } = fixture(); spies.legacy.mockClear(); const caller = appRouter.createCaller(ctx);
    await expect(caller.session.getActiveSession()).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(caller.portability.snapshot()).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    await expect(caller.boardroom.getOrCreateSession()).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(spies.legacy).not.toHaveBeenCalled();
  });
  it("blocks injected mixed stream before legacy persistence or vendor calls", async () => {
    const { ctx, store } = fixture(); spies.auth.mockResolvedValue(ctx.user); spies.legacy.mockClear();
    const writes: string[] = [];
    const req = { headers: { "x-atdai-matter-id": matterId }, protocol: "https", body: { sessionId: 12, content: "Synthetic" } } as never;
    const res = { status: vi.fn(), setHeader: vi.fn(), flushHeaders: vi.fn(), on: vi.fn(), write: (s: string) => writes.push(s), end: vi.fn() } as never;
    await createBoardroomStreamHandler({ durableMatterStore: store, principalMapping: { resolve: async () => deterministicPrincipalId(101) } })(req, res);
    expect(writes.join("")).toContain("Boardroom stream unavailable.");
    expect(spies.legacy).not.toHaveBeenCalled();
  });
  it("source AST contains no targeted helper imports from db and every enumerated call carries request context", () => {
    const names = new Set(["getSessionMessages", "listBoardroomProposals", "listResearchSprints", "listForensicEvents", "listVaultDocuments", "listLedgerEntries", "updateVaultStatus"]);
    let count = 0;
    for (const file of ["routers.ts", "boardroomStream.ts"]) {
      const source = ts.createSourceFile(file, readFileSync(new URL(`./${file}`, import.meta.url), "utf8"), ts.ScriptTarget.Latest, true);
      function visit(node: ts.Node) {
        if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.moduleSpecifier.text === "./db") {
          const binding = node.importClause?.namedBindings;
          if (binding && ts.isNamedImports(binding)) expect(binding.elements.some(e => names.has(e.name.text))).toBe(false);
        }
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) {
          expect(node.arguments[0]?.getText(source)).toBe(file === "routers.ts" ? "ctx" : "streamContext"); count++;
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    expect(count).toBeGreaterThanOrEqual(20);
  });
  it("resolves explicit provider identity without inventing a default matter", async () => {
    const provider = { resolve: vi.fn(async () => deterministicPrincipalId(101)) };
    const ctx = await resolvePrincipalContext({ id: 101 }, undefined, provider);
    expect(ctx.matterId).toBeNull(); expect(provider.resolve).toHaveBeenCalledWith(101);
  });
  it("uses the unchanged helper only in the explicitly unselected baseline and refuses a header without a store", async () => {
    const { ctx } = fixture();
    const baseline = { ...ctx, principalContext: null, durableMatterStore: undefined };
    spies.legacy.mockClear();
    spies.legacy.mockImplementationOnce(() => [] as never);
    expect(await getSessionMessages(baseline, 12)).toEqual([]);
    expect(spies.legacy).toHaveBeenCalledOnce();
    expect(spies.legacy).toHaveBeenCalledWith(12);
    spies.legacy.mockClear();
    await expect(getSessionMessages({ ...baseline, req: { ...ctx.req, headers: { "x-atdai-matter-id": matterId } } }, 12)).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(spies.legacy).not.toHaveBeenCalled();
  });
});
