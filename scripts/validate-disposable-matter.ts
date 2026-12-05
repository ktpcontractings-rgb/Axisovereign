import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PostgresMatterAdapter } from "../server/postgresMatterAdapter";
import { PostgresDurableMatterStore } from "../server/durableMatterStore";
import { MatterScopedLegacyStore } from "../server/matterScopedLegacyStore";
import { deterministicPrincipalId } from "../server/_core/principalContext";
import { syntheticMatterBackfill } from "../server/fixtures/matterBackfill";

// No DATABASE_URL or production credential fallback. Explicit private socket only.
const root = process.argv[2];
const output = process.argv[3];
if (!root || !output || readFileSync(path.join(root, ".atdai-disposable"), "utf8").trim() !== "atdai_disposable_final") {
  throw new Error("Explicit marked disposable root and report output are required");
}
const { Pool } = createRequire(path.join(root, "package.json"))("pg");
const config = { host: path.join(root, "socket"), port: 55432, database: "atdai_disposable_final", max: 2 };
const admin = new Pool({ ...config, user: "validation_admin" });
const runtime = new Pool({ ...config, user: "app_runtime" });
const adapter = new PostgresMatterAdapter(runtime);
const store = new PostgresDurableMatterStore(adapter);
const bridge = new MatterScopedLegacyStore(store);
const users = [101, 102, 103, 104, 105];
const [p1, p2, writer, reader, outsider] = users.map(deterministicPrincipalId);
const m1 = "22222222-2222-4222-8222-222222222222";
const m2 = "33333333-3333-4333-8333-333333333333";
const m3 = "44444444-4444-4444-8444-444444444444";
const scope1 = { principalId: p1, matterId: m1 };
const scope2 = { principalId: p2, matterId: m2 };
const scope3 = { principalId: p1, matterId: m3 };
const results: Array<{ name: string; status: string; detail?: string }> = [];
async function test(name: string, work: () => Promise<void>) {
  try { await work(); results.push({ name, status: "PASS" }); console.log(`PASS ${name}`); }
  catch (error) { results.push({ name, status: "MISMATCH", detail: error instanceof Error ? error.message : String(error) }); console.log(`FAIL ${name}: ${error instanceof Error ? error.message : error}`); }
}
async function denied(work: () => Promise<unknown>, code = "42501") {
  await assert.rejects(work, (error: any) => error.code === code);
}
async function local(principalId: string, sql: string, args: unknown[] = []) {
  return adapter.transaction(async tx => { await tx.setLocalPrincipal(principalId); return tx.execute<any>(sql, args); });
}

try {
  // Controlled deterministic identity materialization: synthetic users only.
  for (let pass = 0; pass < 2; pass++) {
    for (const userId of users) {
      await admin.query("INSERT INTO principals(id,user_id,display_name) VALUES($1,$2,'Synthetic validation principal') ON CONFLICT(user_id) DO NOTHING", [deterministicPrincipalId(userId), userId]);
    }
  }
  await test("integer mapping materialized and stable across repeated passes", async () => {
    const rows = (await admin.query("SELECT id,user_id FROM principals ORDER BY user_id")).rows;
    assert.equal(rows.length, 5);
    for (const row of rows) assert.equal(row.id, deterministicPrincipalId(row.user_id));
  });
  await test("runtime role has no superuser, bypass, DDL ownership, or helper membership", async () => {
    const row = (await runtime.query("SELECT current_user AS actor, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb FROM pg_roles WHERE rolname=current_user")).rows[0];
    assert.equal(row.actor, "app_runtime");
    assert.equal(row.rolsuper, false); assert.equal(row.rolbypassrls, false); assert.equal(row.rolcreaterole, false); assert.equal(row.rolcreatedb, false);
    for (const role of ["app_policy_owner", "app_schema_owner"]) {
      assert.equal((await runtime.query("SELECT pg_has_role(current_user,$1,'MEMBER') AS member", [role])).rows[0].member, false);
      await denied(() => runtime.query(`SET ROLE ${role}`));
    }
  });
  await test("all seven substrate tables have ENABLE and FORCE RLS", async () => {
    const rows = (await admin.query("SELECT relname,relrowsecurity,relforcerowsecurity,pg_get_userbyid(relowner) AS owner FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' ORDER BY relname")).rows;
    assert.equal(rows.length, 7);
    assert(rows.every((r: any) => r.relrowsecurity && r.relforcerowsecurity && r.owner === "app_schema_owner"));
  });
  await test("owner createMatter INSERT RETURNING works under FORCE RLS", async () => {
    const row = await store.createMatter({ id: m1, ownerPrincipalId: p1, title: "Synthetic matter one" }, p1);
    assert.equal(row.id, m1);
    await store.createMatter({ id: m2, ownerPrincipalId: p2, title: "Synthetic matter two" }, p2);
    await store.createMatter({ id: m3, ownerPrincipalId: p1, title: "Synthetic same-owner matter three" }, p1);
  });
  await test("missing and malformed transaction context reveal no matters", async () => {
    assert.equal((await runtime.query("SELECT * FROM matters")).rows.length, 0);
    assert.equal((await local("not-a-uuid" as any, "SELECT * FROM matters").catch(() => [])).length, 0);
    const conn = await runtime.connect();
    try { await conn.query("BEGIN"); await conn.query("SELECT set_config('app.current_principal_id','malformed',true)"); assert.equal((await conn.query("SELECT * FROM matters")).rows.length, 0); await conn.query("ROLLBACK"); }
    finally { conn.release(); }
  });
  await test("application cannot disable FORCE RLS or bypass with row_security off", async () => {
    await denied(() => runtime.query("ALTER TABLE matters DISABLE ROW LEVEL SECURITY"));
    await denied(() => runtime.query("ALTER TABLE matters NO FORCE ROW LEVEL SECURITY"));
    const conn = await runtime.connect();
    try { await conn.query("SET row_security=off"); await denied(() => conn.query("SELECT * FROM matters")); }
    finally { await conn.query("RESET row_security"); conn.release(); }
  });
  await test("cross-owner matter read and write denied", async () => {
    assert.equal(await store.getMatter({ principalId: p1, matterId: m2 }), null);
    assert.deepEqual(await local(outsider, "SELECT * FROM matter_records"), []);
    await denied(() => store.recordTruthTag({ matterId: m2, principalId: p1, label: "unverified", claim: "denied" }, { principalId: p1, matterId: m2 }));
  });
  await local(p1, "INSERT INTO matter_participants(matter_id,principal_id,role) VALUES($1,$2,'lawyer'),($1,$3,'collaborator')", [m1, writer, reader]);
  await test("minimal synthetic backfill into all six legacy record families", async () => {
    for (const [scope, userId] of [[scope1, 101], [scope2, 102], [scope3, 101]] as const) {
      for (const input of syntheticMatterBackfill(userId)) await store.recordMatterRecord(scope, input);
    }
    assert.equal((await local(p1, "SELECT * FROM matter_records WHERE matter_id=$1", [m1])).length, 7);
  });
  await test("all seven enumerated bridge operations work with explicit scope", async () => {
    const messages = await bridge.getSessionMessages(scope1, 12);
    assert.deepEqual(messages.map(m => m.id), [7, 8]);
    assert(messages[0].createdAt instanceof Date);
    assert.equal((await bridge.listBoardroomProposals(scope1, 12)).length, 1);
    assert.equal((await bridge.listResearchSprints(scope1)).length, 1);
    assert.equal((await bridge.listForensicEvents(scope1)).length, 1);
    assert.equal((await bridge.listVaultDocuments(scope1)).length, 1);
    assert.equal((await bridge.listLedgerEntries(scope1)).length, 1);
    assert.equal((await bridge.updateVaultStatus(scope1, 9, "verified")).status, "verified");
    assert.equal((await local(p1, "SELECT * FROM matter_records WHERE record_type='legacy.vault_status_change' AND matter_id=$1", [m1])).length, 1);
  });
  await test("same integer IDs across matters never mix or receive foreign status changes", async () => {
    const one = (await bridge.listVaultDocuments(scope1))[0];
    const three = (await bridge.listVaultDocuments(scope3))[0];
    assert.notEqual(one.canonicalRecordId, three.canonicalRecordId);
    assert.equal(three.status, "pending");
    assert.equal(await store.updateMatterRecordPayload(scope1, three.canonicalRecordId, { status: "rejected" }), null);
    assert.deepEqual(await bridge.listLedgerEntries({ principalId: p1, matterId: m2 }), []);
  });
  await test("read-only members can read shared continuity but cannot write or escalate membership", async () => {
    assert.equal((await bridge.getSessionMessages({ principalId: reader, matterId: m1 }, 12)).length, 2);
    await denied(() => store.recordTruthTag({ matterId: m1, principalId: reader, label: "unverified", claim: "denied" }, { principalId: reader, matterId: m1 }));
    const changed = await local(reader, "UPDATE matter_participants SET role='lawyer' WHERE matter_id=$1 AND principal_id=$2 RETURNING principal_id", [m1, reader]);
    assert.deepEqual(changed, []);
  });
  await test("authorized writer can append own records but cannot spoof another actor", async () => {
    const row = await store.recordTruthTag({ matterId: m1, principalId: writer, agentId: "sigma", label: "inference", claim: "Synthetic writer annotation" }, { principalId: writer, matterId: m1 });
    assert.equal(row.principalId, writer);
    await denied(() => local(writer, "INSERT INTO matter_truth_tags(matter_id,principal_id,label,claim) VALUES($1,$2,'unverified','spoof')", [m1, p1]));
  });
  await test("memory truth and checkpoints carry identical authenticated scope", async () => {
    const memory = await store.recordAgentMemory({ matterId: m1, principalId: p1, agentId: "sigma", memoryType: "handoff", content: "Synthetic scoped memory", evidenceState: "unverified" }, scope1);
    const cp = await store.createCheckpoint({ matterId: m1, principalId: p1, agentId: "sigma", checkpointType: "memory", state: { memoryId: memory.id } }, scope1);
    assert.equal(memory.principalId, p1); assert.equal(memory.matterId, m1); assert.equal(cp.principalId, p1); assert.equal(cp.matterId, m1);
    await denied(() => store.createCheckpoint({ matterId: m3, principalId: p1, checkpointType: "memory", previousCheckpointId: cp.id, state: {} }, scope3), "23503");
  });
  await test("runtime cannot delete evidence or mutate unrelated vault payload fields", async () => {
    for (const table of ["agent_memory_records", "matter_truth_tags", "matter_checkpoints", "matter_records", "matter_participants"]) await denied(() => local(p1, `DELETE FROM ${table}`));
    await denied(() => local(p1, "UPDATE matter_records SET payload=payload || '{\"fileName\":\"tampered\"}'::jsonb WHERE matter_id=$1 AND record_type='legacy.vault_document'", [m1]));
  });
  await test("duplicate integer legacy identities rejected within a matter", async () => {
    const input = syntheticMatterBackfill(101).find(x => x.recordType === "legacy.vault_document")!;
    await denied(() => store.recordMatterRecord(scope1, { ...input, correlationId: randomUUID() }), "23505");
  });
  await test("transaction rollback and concurrent pooled principals never leak", async () => {
    await assert.rejects(() => adapter.transaction(async tx => { await tx.setLocalPrincipal(p1); throw new Error("Synthetic rollback"); }));
    const seen = await Promise.all(Array.from({ length: 20 }, (_, i) => local(i % 2 ? p1 : p2, "SELECT app_current_principal_id() AS principal, pg_sleep(0.005)")));
    seen.forEach((rows, i) => assert.equal(rows[0].principal, i % 2 ? p1 : p2));
    for (let i = 0; i < 4; i++) assert.equal((await runtime.query("SELECT app_current_principal_id() AS principal")).rows[0].principal, null);
  });
  await test("revoked participant loses access immediately", async () => {
    await local(p1, "UPDATE matter_participants SET removed_at=now() WHERE matter_id=$1 AND principal_id=$2", [m1, reader]);
    assert.deepEqual(await bridge.getSessionMessages({ principalId: reader, matterId: m1 }, 12), []);
  });
  await test("table-owner FORCE RLS is honored and helper function is not a superuser", async () => {
    const client = await admin.connect();
    try { await client.query("SET ROLE app_schema_owner"); assert.equal((await client.query("SELECT * FROM matters")).rows.length, 0); }
    finally { await client.query("RESET ROLE"); client.release(); }
    const rows = (await admin.query("SELECT p.proname, r.rolsuper,r.rolbypassrls FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner WHERE p.proname IN ('app_can_access_matter','app_can_write_matter','app_owns_matter')")).rows;
    assert.equal(rows.length, 3); assert(rows.every((r: any) => !r.rolsuper && !r.rolbypassrls));
    await denied(() => runtime.query("SELECT app_can_access_matter($1::uuid,$2::uuid)", [m1,p1]), "42883");
  });
} finally {
  await runtime.end(); await admin.end();
  const report = { environment: "fresh local PostgreSQL 16; private Unix socket; synthetic data only", productionCutover: false, results,
    counts: { PASS: results.filter(r => r.status === "PASS").length, MISMATCH: results.filter(r => r.status === "MISMATCH").length, UNVERIFIED: 0 } };
  writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  if (report.counts.MISMATCH) process.exitCode = 1;
}
