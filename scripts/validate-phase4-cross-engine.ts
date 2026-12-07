import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { Client } from "pg";
import {
  MIGRATION_VERSION,
  prepareMigrationPlan,
  reconcile,
  sha256,
  type ApprovedMapping,
  type SourceRow,
} from "../shared/mysqlPostgresMigration";

const mysqlUrl = process.env.PHASE4_TEST_MYSQL_URL;
const postgresUrl = process.env.PHASE4_TEST_DATABASE_URL;
if (!mysqlUrl || !postgresUrl) {
  console.error("PHASE4_TEST_MYSQL_URL and PHASE4_TEST_DATABASE_URL are required; refusing production fallbacks.");
  process.exit(2);
}
if (!/^mysql:\/\//i.test(mysqlUrl) || !/^postgres(?:ql)?:\/\//i.test(postgresUrl)) {
  console.error("Phase Four test URLs must be MySQL and PostgreSQL URLs respectively.");
  process.exit(2);
}

const sourceInstanceId = "mysql:phase4-cross-engine";
const mysqlPool = mysql.createPool(mysqlUrl);
const pgClient = new Client({ connectionString: postgresUrl, statement_timeout: 15000, query_timeout: 15000 });
const schema = `phase4_${randomUUID().replaceAll("-", "")}`;

try {
  const connection = await mysqlPool.getConnection();
  try {
    await connection.query("CREATE TEMPORARY TABLE phase4_source_rows (family varchar(80) NOT NULL, legacy_id varchar(80) NOT NULL, payload_json JSON NOT NULL, PRIMARY KEY (family, legacy_id))");
    const sourceRows: Array<[string, string, object]> = [
      ["users", "8101", { id: 8101, openId: "cross-engine-owner-a" }],
      ["users", "8102", { id: 8102, openId: "cross-engine-owner-b" }],
      ["boardroom_sessions", "8112", { id: 8112, userId: 8101, title: "Owner A synthetic session" }],
      ["boardroom_sessions", "8113", { id: 8113, userId: 8102, title: "Owner B synthetic session" }],
      ["vault_documents", "8190", { id: 8190, uploadedBy: 8101, objectAvailability: "authorization_required", sha256Hash: "c".repeat(64) }],
      ["research_sprints", "8180", { id: 8180, accountableOwnerId: 8101, reviewState: "active" }],
      ["hive_worker_jobs", "8170", { id: 8170, ownerId: 8101, status: "pending" }],
    ];
    for (const [family, legacyId, payload] of sourceRows) {
      await connection.execute("INSERT INTO phase4_source_rows (family, legacy_id, payload_json) VALUES (?, ?, ?)", [family, legacyId, JSON.stringify(payload)]);
    }
    const [rows] = await connection.query<Array<{ family: string; legacy_id: string; payload_json: string | object }>>("SELECT family, legacy_id, payload_json FROM phase4_source_rows ORDER BY family, legacy_id");
    const extracted: SourceRow[] = rows.map(row => ({ sourceInstanceId, family: row.family, legacyId: row.legacy_id, payload: typeof row.payload_json === "string" ? JSON.parse(row.payload_json) as Record<string, unknown> : row.payload_json as Record<string, unknown> }));
    const mappings: ApprovedMapping[] = extracted.map(row => {
      const isPrincipal = row.family === "users";
      const isImport = isPrincipal || row.family === "boardroom_sessions";
      const ownerA = row.payload.userId === 8101 || row.payload.uploadedBy === 8101 || row.payload.accountableOwnerId === 8101 || row.payload.ownerId === 8101;
      const principalId = row.family === "users" ? (row.legacyId === "8101" ? "principal:cross-engine-a" : "principal:cross-engine-b") : ownerA ? "principal:cross-engine-a" : "principal:cross-engine-b";
      const matterId = ownerA ? "matter:cross-engine-a" : "matter:cross-engine-b";
      return { ...row, principalId, matterId: isPrincipal ? undefined : matterId, destinationKey: isPrincipal ? principalId : `${matterId}:${row.family}:${row.legacyId}`, disposition: isImport ? "import" : row.family === "hive_worker_jobs" ? "exclude" : "quarantine", mappingVersion: MIGRATION_VERSION, approvalRef: "phase4-cross-engine-synthetic" };
    });
    const plan = prepareMigrationPlan(extracted, mappings);
    if (plan.status !== "READY") throw new Error(`PREFLIGHT_BLOCKED:${plan.errors.join("|")}`);

    await pgClient.connect();
    await pgClient.query("BEGIN");
    await pgClient.query(`CREATE SCHEMA \"${schema}\"`);
    await pgClient.query(`CREATE TABLE \"${schema}\".source_inventory (source_key text PRIMARY KEY, payload_hash text NOT NULL, disposition text NOT NULL)`);
    await pgClient.query(`CREATE TABLE \"${schema}\".target_inventory (destination_key text PRIMARY KEY, payload_hash text NOT NULL)`);
    for (const entry of plan.manifest) await pgClient.query(`INSERT INTO \"${schema}\".source_inventory VALUES ($1, $2, $3)`, [entry.sourceKey, entry.sourcePayloadHash, entry.disposition]);
    for (const entry of plan.manifest.filter(entry => entry.disposition === "import")) await pgClient.query(`INSERT INTO \"${schema}\".target_inventory VALUES ($1, $2)`, [entry.destinationKey, entry.sourcePayloadHash]);
    const target = await pgClient.query<{ destinationKey: string; sourcePayloadHash: string }>(`SELECT destination_key AS "destinationKey", payload_hash AS "sourcePayloadHash" FROM \"${schema}\".target_inventory`);
    const result = reconcile(extracted, plan.manifest, target.rows);
    if (result.status !== "PASS") throw new Error(`RECONCILIATION_MISMATCH:${result.reasons.join("|")}`);
    const imported = plan.manifest.filter(entry => entry.disposition === "import").length;
    const quarantine = plan.manifest.filter(entry => entry.disposition === "quarantine").length;
    const excluded = plan.manifest.filter(entry => entry.disposition === "exclude").length;
    await pgClient.query("ROLLBACK");
    const cleanup = await pgClient.query<{ exists: boolean }>("SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = $1) AS exists", [schema]);
    if (cleanup.rows[0].exists) throw new Error("TARGET_ROLLBACK_CLEANUP_FAILED");
    console.log(JSON.stringify({ status: "PASS", sourceEngine: "mysql", targetEngine: "postgresql", sourceRows: extracted.length, imported, quarantine, excluded, targetRows: target.rows.length, targetTransaction: "rolled_back", targetSchemaAbsent: true, extractionHash: sha256(extracted), manifestHash: sha256(plan.manifest) }));
  } finally {
    connection.release();
  }
} catch (error) {
  try { await pgClient.query("ROLLBACK"); } catch { /* preserve original failure */ }
  console.error(error instanceof Error ? error.message : "PHASE4_CROSS_ENGINE_FAILED");
  process.exitCode = 1;
} finally {
  await mysqlPool.end().catch(() => undefined);
  await pgClient.end().catch(() => undefined);
}
