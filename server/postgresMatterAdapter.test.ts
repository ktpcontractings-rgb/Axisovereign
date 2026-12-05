import { describe, expect, it, vi } from "vitest";
import { PostgresMatterAdapter } from "./postgresMatterAdapter";
import type { MatterStoreTransaction } from "../shared/matter_schema";
const principal = "11111111-1111-4111-8111-111111111111";
function setup() {
  const query = vi.fn(async (_statement: string, _parameters?: unknown[]) => ({ rows: [] })); const release = vi.fn();
  return { query, release, adapter: new PostgresMatterAdapter({ connect: async () => ({ query, release }) }) };
}
describe("PostgresMatterAdapter", () => {
  it("pins local principal and SQL to one connection and commits", async () => {
    const f = setup();
    await f.adapter.transaction(async tx => { await tx.setLocalPrincipal(principal); await tx.execute("SELECT 1", []); });
    expect(f.query.mock.calls.map(c => c[0])).toEqual(["BEGIN", "SELECT set_config('app.current_principal_id', $1, true)", "SELECT 1", "COMMIT"]);
    expect(f.release).toHaveBeenCalledOnce();
  });
  it("rolls back missing principal context", async () => {
    const f = setup();
    await expect(f.adapter.transaction(tx => tx.execute("SELECT 1", []))).rejects.toThrow("Principal context");
    expect(f.query.mock.calls.map(c => c[0])).toEqual(["BEGIN", "ROLLBACK"]);
  });
  it("rejects principal switching and escaped transaction reuse", async () => {
    const f = setup(); let escaped: MatterStoreTransaction | undefined;
    await f.adapter.transaction(async tx => { escaped = tx; await tx.setLocalPrincipal(principal); });
    await expect(escaped!.execute("SELECT 1", [])).rejects.toThrow("no longer active");
    await expect(f.adapter.transaction(async tx => { await tx.setLocalPrincipal(principal); await tx.setLocalPrincipal("22222222-2222-4222-8222-222222222222"); })).rejects.toThrow("Cannot change principal");
  });
  it("normalizes only top-level driver dates and confidence, preserving nested payloads", async () => {
    const payload = { createdAt: "unchanged", jurisdictionConfidence: "unchanged" };
    const adapter = new PostgresMatterAdapter({ connect: async () => ({ release: vi.fn(), query: async sql => ({ rows: sql === "SELECT fixture" ? [{ createdAt: new Date("2026-12-05T00:00:00Z"), jurisdictionConfidence: "0.800", payload }] : [] }) }) });
    const rows = await adapter.transaction(async tx => { await tx.setLocalPrincipal(principal); return tx.execute<{ createdAt: string; jurisdictionConfidence: number; payload: unknown }>("SELECT fixture", []); });
    expect(rows[0].createdAt).toBe("2026-12-05T00:00:00.000Z");
    expect(rows[0].jurisdictionConfidence).toBe(0.8);
    expect(rows[0].payload).toBe(payload);
  });
  it("destroys a connection if rollback fails without hiding the original error", async () => {
    const release = vi.fn(); const rollbackFailure = new Error("rollback failure");
    const adapter = new PostgresMatterAdapter({ connect: async () => ({ release, query: async sql => { if (sql === "ROLLBACK") throw rollbackFailure; return { rows: [] }; } }) });
    await expect(adapter.transaction(async () => { throw new Error("original failure"); })).rejects.toThrow("original failure");
    expect(release).toHaveBeenCalledWith(rollbackFailure);
  });
});
