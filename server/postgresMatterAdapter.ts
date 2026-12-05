import type { MatterStoreAdapter, MatterStoreTransaction } from "../shared/matter_schema";

/** Structural driver contracts: a pg-compatible pool is injected, never opened here. */
export interface PostgresConnection {
  query(statement: string, parameters?: unknown[]): Promise<{ rows: unknown[] }>;
  release(error?: Error): void;
}
export interface PostgresPool {
  connect(): Promise<PostgresConnection>;
}

/** Driver conversion only: never canonicalizes, hashes, or alters nested JSON payloads. */
function normalizeRow(row: unknown): unknown {
  if (!row || typeof row !== "object" || Array.isArray(row)) return row;
  return Object.fromEntries(Object.entries(row).map(([key, value]) => {
    if (value instanceof Date) return [key, value.toISOString()];
    if (key === "jurisdictionConfidence" && typeof value === "string") {
      const confidence = Number(value);
      if (!value.trim() || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error("Invalid PostgreSQL confidence value");
      return [key, confidence];
    }
    return [key, value];
  }));
}

export class PostgresMatterAdapter implements MatterStoreAdapter {
  constructor(private readonly pool: PostgresPool) {}

  async transaction<T>(work: (tx: MatterStoreTransaction) => Promise<T>): Promise<T> {
    const connection = await this.pool.connect();
    let active = true;
    let principal: string | null = null;
    let releaseError: Error | undefined;
    const requireActive = () => {
      if (!active) throw new Error("Matter transaction is no longer active");
    };
    try {
      await connection.query("BEGIN");
      const result = await work({
        async setLocalPrincipal(principalId) {
          requireActive();
          if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(principalId)) {
            throw new Error("Invalid principal UUID");
          }
          if (principal && principal !== principalId) throw new Error("Cannot change principal within a matter transaction");
          await connection.query("SELECT set_config('app.current_principal_id', $1, true)", [principalId]);
          principal = principalId;
        },
        async execute<R>(statement: string, parameters: readonly unknown[]): Promise<R[]> {
          requireActive();
          if (!principal) throw new Error("Principal context must be set before matter SQL execution");
          return (await connection.query(statement, [...parameters])).rows.map(normalizeRow) as R[];
        },
      });
      await connection.query("COMMIT");
      return result;
    } catch (error) {
      try { await connection.query("ROLLBACK"); }
      catch (rollbackError) { releaseError = rollbackError instanceof Error ? rollbackError : new Error("Rollback failed"); }
      throw error;
    } finally {
      active = false;
      connection.release(releaseError);
    }
  }
}
