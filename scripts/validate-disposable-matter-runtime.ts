import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PostgresMatterAdapter } from "../server/postgresMatterAdapter";
import { PostgresDurableMatterStore } from "../server/durableMatterStore";
import { PostgresPrincipalMappingProvider } from "../server/postgresPrincipalMapping";
import { resolvePrincipalContext, deterministicPrincipalId } from "../server/_core/principalContext";
import type { TrpcContext } from "../server/_core/context";
import { appRouter } from "../server/routers";
import { listForensicEvents } from "../server/matterLegacyAccess";

// Never consult DATABASE_URL, a hosted connection string, or any credential fallback.
// This stage reuses synthetic fixtures from validate-disposable-matter.ts, without recreating them.
const root = process.argv[2]; const output = process.argv[3];
if (!root || !output || readFileSync(path.join(root, ".atdai-disposable"), "utf8").trim() !== "atdai_disposable_final") throw new Error("Explicit marked disposable root and report output required");
const { Pool } = createRequire(path.join(root, "package.json"))("pg");
const runtime = new Pool({ host: path.join(root, "socket"), port: 55432, database: "atdai_disposable_final", user: "app_runtime", max: 2 });
const adapter = new PostgresMatterAdapter(runtime);
const store = new PostgresDurableMatterStore(adapter);
const provider = new PostgresPrincipalMappingProvider(adapter);
const m1 = "22222222-2222-4222-8222-222222222222";
const m2 = "33333333-3333-4333-8333-333333333333";
const m3 = "44444444-4444-4444-8444-444444444444";
const results: Array<{ name: string; status: "PASS" | "MISMATCH"; detail?: string }> = [];
async function test(name: string, work: () => Promise<void>) {
  try { await work(); results.push({ name, status: "PASS" }); console.log(`PASS ${name}`); }
  catch (error) { const detail = error instanceof Error ? error.message : String(error); results.push({ name, status: "MISMATCH", detail }); console.log(`FAIL ${name}: ${detail}`); }
}
async function context(userId = 101, matterId = m1): Promise<TrpcContext> {
  return { user: { id: userId, role: "admin", openId: `synthetic:${userId}`, name: "Synthetic runtime test", email: null, loginMethod: "synthetic", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: { "x-atdai-matter-id": matterId } }, res: { clearCookie() {} },
    durableMatterStore: store, principalContext: await resolvePrincipalContext({ id: userId }, matterId, provider) };
}
async function rejects(work: () => Promise<unknown>, code: string) { await assert.rejects(work, (error: any) => error.code === code); }
try {
  await test("materialized provider resolves all five deterministic synthetic identities twice", async () => {
    for (let pass = 0; pass < 2; pass++) for (const userId of [101, 102, 103, 104, 105]) assert.equal(await provider.resolve(userId), deterministicPrincipalId(userId));
  });
  await test("unmaterialized identity fails rather than inventing a runtime principal", async () => {
    assert.equal(await provider.resolve(999), null);
    await assert.rejects(() => resolvePrincipalContext({ id: 999 }, m1, provider), /No valid principal mapping/);
  });
  const ctx = await context(); const caller = appRouter.createCaller(ctx);
  await test("actual boardroom.messages returns chronological scoped continuity", async () => {
    const rows = await caller.boardroom.messages({ sessionId: 12 });
    assert.deepEqual(rows.map(row => row.id), [7, 8]); assert(rows[0].createdAt instanceof Date);
  });
  await test("actual boardroom.proposals reads canonical matter records", async () => { assert.equal((await caller.boardroom.proposals({ sessionId: 12 })).length, 1); });
  await test("actual session.getSessionMessages and getContextForPrompt use scoped history", async () => {
    assert.deepEqual((await caller.session.getSessionMessages({ sessionId: 12 })).map(row => row.id), [7, 8]);
    const text = (await caller.session.getContextForPrompt({ sessionId: 12 })).context;
    assert(text.indexOf("Synthetic earlier question") < text.indexOf("Synthetic bounded continuity"));
  });
  await test("actual vault.list exposes safe metadata only", async () => {
    const rows = await caller.vault.list(); assert.equal(rows.length, 1);
    assert.equal(rows[0].objectAvailability, "authorization_required"); assert(!("storageUrl" in rows[0]));
  });
  await test("actual ledger.list reads canonical scoped ledger payload", async () => { assert.equal((await caller.ledger.list()).length, 1); });
  await test("actual researchSprints.list reads canonical scoped sprint payload", async () => { assert.equal((await caller.researchSprints.list()).length, 1); });
  await test("forensic dispatcher reads canonical scoped forensic payload", async () => { assert.equal((await listForensicEvents(ctx)).length, 1); });
  await test("actual vault.updateStatus refuses both verified and rejected for unavailable synthetic bytes", async () => {
    for (const status of ["verified", "rejected"] as const) await rejects(() => caller.vault.updateStatus({ id: 9, status, reviewNote: "Synthetic metadata is not byte verification." }), "PRECONDITION_FAILED");
  });
  await test("actual files.deleteFile is a status-only patch plus atomic scoped receipt, not byte deletion", async () => {
    const scope = { principalId: ctx.principalContext!.principalId, matterId: m1 };
    const before = (await store.listMatterRecords(scope, "legacy.vault_document"))[0];
    const receiptCount = (await store.listMatterRecords(scope, "legacy.vault_status_change")).length;
    assert.deepEqual(await caller.files.deleteFile({ fileId: 9 }), { success: true });
    const after = (await store.listMatterRecords(scope, "legacy.vault_document"))[0];
    assert.deepEqual(after.payload, { ...before.payload, status: "rejected" });
    const receipts = await store.listMatterRecords(scope, "legacy.vault_status_change");
    assert.equal(receipts.length, receiptCount + 1);
    const last = receipts.find(row => row.payload.status === "rejected")!;
    assert.equal(last.principalId, scope.principalId); assert.equal(last.matterId, scope.matterId);
    assert.equal(last.payload.technicalValidation, false); assert.equal(last.payload.legalApproval, false);
  });
  await test("status and review note commit together without asserting managed-byte validation", async () => {
    const scope = { principalId: ctx.principalContext!.principalId, matterId: m1 };
    const record = (await store.listMatterRecords(scope, "legacy.vault_document"))[0];
    const count = (await store.listMatterRecords(scope, "legacy.vault_review_note")).length;
    await store.updateMatterRecordPayload(scope, record.id, { status: "rejected" }, { legacyDocumentId: 9, reviewNote: "Synthetic intake note; no byte or legal approval", reviewHash: "b".repeat(64) });
    const notes = await store.listMatterRecords(scope, "legacy.vault_review_note");
    assert.equal(notes.length, count + 1); assert.equal(notes[0].payload.targetRecordId, record.id);
    assert.equal(notes[0].payload.technicalValidation, false); assert.equal(notes[0].payload.legalApproval, false);
  });
  await test("forced review-note insertion failure rolls back both the actual status patch and receipt", async () => {
    const scope = { principalId: ctx.principalContext!.principalId, matterId: m1 };
    const before = (await store.listMatterRecords(scope, "legacy.vault_document"))[0];
    const count = (await store.listMatterRecords(scope, "legacy.vault_status_change")).length;
    const failing = new PostgresDurableMatterStore({ transaction: work => adapter.transaction(tx => work({
      setLocalPrincipal: id => tx.setLocalPrincipal(id),
      execute: <T>(sql: string, parameters: readonly unknown[]) => {
        if (sql.includes("'legacy.vault_review_note'")) throw new Error("Synthetic injected review-note failure");
        return tx.execute<T>(sql, parameters);
      },
    })) });
    await assert.rejects(() => failing.updateMatterRecordPayload(scope, before.id, { status: "pending" }, { legacyDocumentId: 9, reviewNote: "Synthetic forced rollback check", reviewHash: "c".repeat(64) }), /Synthetic injected review-note failure/);
    assert.deepEqual((await store.listMatterRecords(scope, "legacy.vault_document"))[0].payload, before.payload);
    assert.equal((await store.listMatterRecords(scope, "legacy.vault_status_change")).length, count);
  });
  await test("same-owner second matter retains its independent duplicate integer ID and pending status", async () => {
    const second = appRouter.createCaller(await context(101, m3));
    assert.equal((await second.vault.list())[0].status, "pending");
    assert.deepEqual((await second.boardroom.messages({ sessionId: 999 })).map(row => row.id), []);
  });
  await test("cross-owner selected matter returns no records and denies session access", async () => {
    const foreign = appRouter.createCaller(await context(101, m2));
    assert.deepEqual(await foreign.vault.list(), []); assert.deepEqual(await foreign.ledger.list(), []);
    await rejects(() => foreign.boardroom.messages({ sessionId: 12 }), "NOT_FOUND");
    await rejects(() => foreign.vault.updateStatus({ id: 9, status: "verified", reviewNote: "Denied synthetic cross-owner scope" }), "NOT_FOUND");
  });
  await test("actual unauthenticated and existing administrator protection remains enforced", async () => {
    await rejects(() => appRouter.createCaller({ ...ctx, user: null }).boardroom.messages({ sessionId: 12 }), "UNAUTHORIZED");
    await rejects(() => appRouter.createCaller({ ...ctx, user: { ...ctx.user!, role: "user" } }).vault.list(), "FORBIDDEN");
  });
  await test("actual missing or inconsistent scope and no-store matter header fail closed", async () => {
    await rejects(() => appRouter.createCaller({ ...ctx, principalContext: null }).ledger.list(), "BAD_REQUEST");
    await rejects(() => appRouter.createCaller({ ...ctx, principalContext: { ...ctx.principalContext!, matter_id: m3 } }).ledger.list(), "BAD_REQUEST");
    await rejects(() => appRouter.createCaller({ ...ctx, principalContext: { ...ctx.principalContext!, userId: 102 } }).ledger.list(), "FORBIDDEN");
    await rejects(() => appRouter.createCaller({ ...ctx, durableMatterStore: undefined }).ledger.list(), "PRECONDITION_FAILED");
  });
  await test("actual aggregate/auto-session/write workflows are explicitly blocked in injected matter mode", async () => {
    await rejects(() => caller.portability.snapshot(), "PRECONDITION_FAILED");
    await rejects(() => caller.session.getActiveSession(), "PRECONDITION_FAILED");
    await rejects(() => caller.boardroom.getOrCreateSession(), "PRECONDITION_FAILED");
    await rejects(() => caller.session.startNewSession(), "PRECONDITION_FAILED");
  });
  await test("concurrent actual tRPC reads across two principals retain pooled identity separation", async () => {
    const one = appRouter.createCaller(await context(101, m1)); const two = appRouter.createCaller(await context(102, m2));
    const rows = await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? one : two).session.getSessionMessages({ sessionId: 12 })));
    rows.forEach((messages, i) => { assert.equal(messages[0].userId, i % 2 ? 101 : 102); });
    assert.equal((await runtime.query("SELECT app_current_principal_id() AS principal")).rows[0].principal, null);
  });
  await test("real PostgreSQL top-level timestamp and numeric confidence match declared contracts", async () => {
    const matter = await store.getMatter({ principalId: ctx.principalContext!.principalId, matterId: m1 });
    assert.equal(typeof matter!.createdAt, "string"); assert.equal(typeof matter!.updatedAt, "string");
    const rows = await adapter.transaction(async tx => { await tx.setLocalPrincipal(ctx.principalContext!.principalId); return tx.execute<{ createdAt: string; jurisdictionConfidence: number }>(`SELECT now() AS "createdAt", 0.800::numeric AS "jurisdictionConfidence"`, []); });
    assert.equal(typeof rows[0].createdAt, "string"); assert.equal(rows[0].jurisdictionConfidence, 0.8);
  });
} finally {
  await runtime.end();
  const report = { environment: "existing marked disposable PostgreSQL 16; app_runtime; private socket; synthetic only", productionCutover: false, results,
    counts: { PASS: results.filter(r => r.status === "PASS").length, MISMATCH: results.filter(r => r.status === "MISMATCH").length, UNVERIFIED: 0 },
    limitations: ["SSE mixed workflow is covered by a mocked auth/legacy unit test, not live generation.", "No managed-byte verification, vendor connection, Neon compatibility, hosted deployment, or production backfill tested."] };
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  if (report.counts.MISMATCH) process.exitCode = 1;
}
