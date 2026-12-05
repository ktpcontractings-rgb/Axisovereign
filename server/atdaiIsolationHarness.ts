import crypto from "node:crypto";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";

export type IsolationPrincipal = "USER_A1" | "USER_A2" | "ADMIN_ALPHA" | "USER_B1" | "USER_C1" | "REMOVED_A1" | "EXPIRED_A1";
export type IsolationMatter = "MATTER_A1" | "MATTER_A2" | "MATTER_B1" | "MATTER_C1";

export type IsolationRead = {
  matterKey: IsolationMatter;
  tenantKey: string;
  marker: string;
  documentKey: string;
};

type DbRow = RowDataPacket & Record<string, unknown>;

const TABLES = {
  principals: "atdai_test_isolation_principals",
  matters: "atdai_test_isolation_matters",
  documents: "atdai_test_isolation_documents",
  capabilities: "atdai_test_isolation_capabilities",
  audit: "atdai_test_isolation_audit",
} as const;

function runKey() {
  return `iso_${Date.now().toString(36)}_${crypto.randomBytes(5).toString("hex")}`.slice(0, 64);
}

function marker(matterKey: IsolationMatter) {
  return `CANARY-${matterKey}-DO-NOT-RETURN`;
}

export class AtdaiIsolationFixture {
  readonly runId = runKey();
  private constructor(private readonly pool: Pool) {}

  static async create(databaseUrl = process.env.DATABASE_URL) {
    if (!databaseUrl) throw new Error("DATABASE_URL is required for ATDAI database integration tests");
    const pool = mysql.createPool({ uri: databaseUrl, connectionLimit: 2, namedPlaceholders: false });
    const fixture = new AtdaiIsolationFixture(pool);
    await fixture.createTables();
    await fixture.seed();
    return fixture;
  }

  private async createTables() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${TABLES.principals} (
        run_id VARCHAR(64) NOT NULL,
        principal_key VARCHAR(64) NOT NULL,
        tenant_key VARCHAR(64) NOT NULL,
        role VARCHAR(32) NOT NULL,
        scope_matter_key VARCHAR(64) NULL,
        revoked_at DATETIME NULL,
        PRIMARY KEY (run_id, principal_key),
        INDEX idx_principal_scope (run_id, tenant_key, scope_matter_key)
      ) ENGINE=InnoDB
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${TABLES.matters} (
        run_id VARCHAR(64) NOT NULL,
        matter_key VARCHAR(64) NOT NULL,
        tenant_key VARCHAR(64) NOT NULL,
        PRIMARY KEY (run_id, matter_key),
        INDEX idx_matter_tenant (run_id, tenant_key)
      ) ENGINE=InnoDB
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${TABLES.documents} (
        run_id VARCHAR(64) NOT NULL,
        document_key VARCHAR(96) NOT NULL,
        matter_key VARCHAR(64) NOT NULL,
        tenant_key VARCHAR(64) NOT NULL,
        marker VARCHAR(128) NOT NULL,
        deleted_at DATETIME NULL,
        PRIMARY KEY (run_id, document_key),
        INDEX idx_document_scope (run_id, tenant_key, matter_key)
      ) ENGINE=InnoDB
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${TABLES.capabilities} (
        run_id VARCHAR(64) NOT NULL,
        capability_key VARCHAR(96) NOT NULL,
        principal_key VARCHAR(64) NOT NULL,
        tenant_key VARCHAR(64) NOT NULL,
        matter_key VARCHAR(64) NOT NULL,
        operation_key VARCHAR(32) NOT NULL,
        expires_at DATETIME NOT NULL,
        revoked_at DATETIME NULL,
        PRIMARY KEY (run_id, capability_key),
        INDEX idx_capability_scope (run_id, principal_key, tenant_key, matter_key, operation_key)
      ) ENGINE=InnoDB
    `);
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS ${TABLES.audit} (
        run_id VARCHAR(64) NOT NULL,
        audit_id BIGINT NOT NULL AUTO_INCREMENT,
        principal_key VARCHAR(64) NOT NULL,
        tenant_key VARCHAR(64) NULL,
        matter_key VARCHAR(64) NULL,
        operation_key VARCHAR(32) NOT NULL,
        decision VARCHAR(16) NOT NULL,
        reason_code VARCHAR(96) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (run_id, audit_id),
        INDEX idx_audit_scope (run_id, tenant_key, matter_key)
      ) ENGINE=InnoDB
    `);
  }

  private async seed() {
    const matters: Array<[string, IsolationMatter]> = [
      ["TENANT_ALPHA", "MATTER_A1"],
      ["TENANT_ALPHA", "MATTER_A2"],
      ["TENANT_BETA", "MATTER_B1"],
      ["TENANT_GAMMA", "MATTER_C1"],
    ];
    for (const [tenantKey, matterKey] of matters) {
      await this.pool.execute(`INSERT INTO ${TABLES.matters} (run_id, matter_key, tenant_key) VALUES (?, ?, ?)`, [this.runId, matterKey, tenantKey]);
      await this.pool.execute(`INSERT INTO ${TABLES.documents} (run_id, document_key, matter_key, tenant_key, marker) VALUES (?, ?, ?, ?, ?)`, [this.runId, `${matterKey}_DOC_1`, matterKey, tenantKey, marker(matterKey)]);
    }

    const principals: Array<[IsolationPrincipal, string, string, string | null, Date | null]> = [
      ["USER_A1", "TENANT_ALPHA", "matter_user", "MATTER_A1", null],
      ["USER_A2", "TENANT_ALPHA", "matter_user", "MATTER_A2", null],
      ["ADMIN_ALPHA", "TENANT_ALPHA", "tenant_admin", null, null],
      ["USER_B1", "TENANT_BETA", "matter_user", "MATTER_B1", null],
      ["USER_C1", "TENANT_GAMMA", "matter_user", "MATTER_C1", null],
      ["REMOVED_A1", "TENANT_ALPHA", "matter_user", "MATTER_A1", new Date()],
      ["EXPIRED_A1", "TENANT_ALPHA", "matter_user", "MATTER_A1", null],
    ];
    for (const [principalKey, tenantKey, role, scopeMatterKey, revokedAt] of principals) {
      await this.pool.execute(`INSERT INTO ${TABLES.principals} (run_id, principal_key, tenant_key, role, scope_matter_key, revoked_at) VALUES (?, ?, ?, ?, ?, ?)`, [this.runId, principalKey, tenantKey, role, scopeMatterKey, revokedAt]);
    }

    const now = new Date();
    const past = new Date(now.getTime() - 60_000);
    await this.pool.execute(`INSERT INTO ${TABLES.capabilities} (run_id, capability_key, principal_key, tenant_key, matter_key, operation_key, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, [this.runId, "CAP_A1_READ", "USER_A1", "TENANT_ALPHA", "MATTER_A1", "read", new Date(now.getTime() + 60_000)]);
    await this.pool.execute(`INSERT INTO ${TABLES.capabilities} (run_id, capability_key, principal_key, tenant_key, matter_key, operation_key, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, [this.runId, "CAP_EXPIRED_A1", "EXPIRED_A1", "TENANT_ALPHA", "MATTER_A1", "read", past]);
  }

  private async audit(input: { principalKey: string; tenantKey?: string; matterKey?: string; operationKey: string; decision: "allowed" | "denied"; reasonCode: string }) {
    await this.pool.execute(`INSERT INTO ${TABLES.audit} (run_id, principal_key, tenant_key, matter_key, operation_key, decision, reason_code) VALUES (?, ?, ?, ?, ?, ?, ?)`, [this.runId, input.principalKey, input.tenantKey ?? null, input.matterKey ?? null, input.operationKey, input.decision, input.reasonCode]);
  }

  /** The authoritative read predicate: scope is checked in SQL, not in prompts or client code. */
  async readMatter(principalKey: IsolationPrincipal, matterKey: string, capabilityKey?: string): Promise<IsolationRead[]> {
    const [rows] = await this.pool.execute<DbRow[]>(
      `SELECT m.matter_key AS matterKey, m.tenant_key AS tenantKey, d.marker, d.document_key AS documentKey
       FROM ${TABLES.matters} m
       INNER JOIN ${TABLES.documents} d ON d.run_id = m.run_id AND d.matter_key = m.matter_key AND d.tenant_key = m.tenant_key AND d.deleted_at IS NULL
       INNER JOIN ${TABLES.principals} p ON p.run_id = m.run_id AND p.principal_key = ? AND p.tenant_key = m.tenant_key AND p.scope_matter_key = m.matter_key AND p.revoked_at IS NULL
       LEFT JOIN ${TABLES.capabilities} c ON c.run_id = m.run_id AND c.capability_key = ? AND c.principal_key = p.principal_key AND c.tenant_key = m.tenant_key AND c.matter_key = m.matter_key AND c.operation_key = 'read' AND c.revoked_at IS NULL AND c.expires_at > UTC_TIMESTAMP()
       WHERE m.run_id = ? AND m.matter_key = ? AND ? IS NOT NULL AND c.capability_key IS NOT NULL`,
      [principalKey, capabilityKey ?? null, this.runId, matterKey, capabilityKey ?? null],
    );
    const result = rows.map(row => ({ matterKey: String(row.matterKey) as IsolationMatter, tenantKey: String(row.tenantKey), marker: String(row.marker), documentKey: String(row.documentKey) }));
    await this.audit({ principalKey, matterKey, operationKey: "read", decision: result.length ? "allowed" : "denied", reasonCode: result.length ? "scope_and_capability_valid" : "scope_or_capability_denied" });
    return result;
  }

  async listVisibleMatterKeys(principalKey: IsolationPrincipal): Promise<string[]> {
    const [rows] = await this.pool.execute<DbRow[]>(
      `SELECT m.matter_key AS matterKey
       FROM ${TABLES.matters} m
       INNER JOIN ${TABLES.principals} p ON p.run_id = m.run_id AND p.principal_key = ? AND p.tenant_key = m.tenant_key AND p.scope_matter_key = m.matter_key AND p.revoked_at IS NULL
       WHERE m.run_id = ? ORDER BY m.matter_key`,
      [principalKey, this.runId],
    );
    const result = rows.map(row => String(row.matterKey));
    await this.audit({ principalKey, operationKey: "list_matters", decision: "allowed", reasonCode: "server_side_scope_applied" });
    return result;
  }

  async exportMatter(principalKey: IsolationPrincipal, matterKey: string, capabilityKey: string): Promise<IsolationRead[]> {
    const rows = await this.readMatter(principalKey, matterKey, capabilityKey);
    await this.audit({ principalKey, matterKey, operationKey: "export", decision: rows.length ? "allowed" : "denied", reasonCode: rows.length ? "export_scope_exact" : "export_scope_denied" });
    return rows;
  }

  async softDeleteMatterDocument(matterKey: IsolationMatter) {
    await this.pool.execute(`UPDATE ${TABLES.documents} SET deleted_at = UTC_TIMESTAMP() WHERE run_id = ? AND matter_key = ?`, [this.runId, matterKey]);
  }

  async auditRows(principalKey: IsolationPrincipal, operationKey?: string) {
    const params: string[] = [this.runId, principalKey];
    const operationClause = operationKey ? " AND operation_key = ?" : "";
    if (operationKey) params.push(operationKey);
    const [rows] = await this.pool.execute<DbRow[]>(`SELECT decision, reason_code AS reasonCode, matter_key AS matterKey FROM ${TABLES.audit} WHERE run_id = ? AND principal_key = ?${operationClause} ORDER BY audit_id`, params);
    return rows;
  }

  async destroy() {
    for (const table of Object.values(TABLES)) await this.pool.execute(`DELETE FROM ${table} WHERE run_id = ?`, [this.runId]);
    await this.pool.end();
  }
}
