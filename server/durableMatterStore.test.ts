import { describe, expect, it } from "vitest";
import { PostgresDurableMatterStore } from "./durableMatterStore";
import type { MatterStoreAdapter, MatterStoreTransaction } from "../shared/matter_schema";

const principalId = "11111111-1111-4111-8111-111111111111";
const matterId = "22222222-2222-4222-8222-222222222222";

function recordingAdapter() {
  const calls: Array<{ sql: string; parameters: readonly unknown[] }> = [];
  const principals: string[] = [];
  const adapter: MatterStoreAdapter = {
    async transaction<T>(work: (tx: MatterStoreTransaction) => Promise<T>): Promise<T> {
      return work({
        async setLocalPrincipal(id) { principals.push(id); },
        async execute<T>(sql: string, parameters: readonly unknown[]) {
          calls.push({ sql, parameters });
          if (sql.includes("agent_memory_records")) {
            return [{ id: "33333333-3333-4333-8333-333333333333", matterId, principalId, agentId: "sigma", memoryType: "handoff", content: "bounded", evidenceState: "user_reported", sourceRef: null, memoryHash: "a".repeat(64), metadata: {}, createdAt: new Date().toISOString() }] as T[];
          }
          if (sql.includes("matter_truth_tags")) {
            return [{ id: "44444444-4444-4444-8444-444444444444", matterId, principalId, agentId: "sigma", label: "user_reported", claim: "bounded", proofHash: null, sourceRef: null, metadata: {}, createdAt: new Date().toISOString() }] as T[];
          }
          return [] as T[];
        },
      });
    },
  };
  return { adapter, calls, principals };
}

describe("PostgresDurableMatterStore", () => {
  it("sets the transaction-local principal before agent memory and truth-tag writes", async () => {
    const fake = recordingAdapter();
    const store = new PostgresDurableMatterStore(fake.adapter);
    const scope = { principalId, matterId };
    await store.recordAgentMemory({ matterId, principalId, agentId: "sigma", memoryType: "handoff", content: "bounded", evidenceState: "user_reported" }, scope);
    await store.recordTruthTag({ matterId, principalId, agentId: "sigma", label: "user_reported", claim: "bounded" }, scope);
    expect(fake.principals).toEqual([principalId, principalId]);
    expect(fake.calls).toHaveLength(2);
    expect(fake.calls.every(call => call.sql.includes("matter_id"))).toBe(true);
  });

  it("rejects a record whose principal or matter differs from authenticated scope before DB execution", async () => {
    const fake = recordingAdapter();
    const store = new PostgresDurableMatterStore(fake.adapter);
    await expect(store.recordAgentMemory({ matterId, principalId, agentId: "sigma", memoryType: "handoff", content: "bounded", evidenceState: "user_reported" }, { principalId, matterId: "55555555-5555-4555-8555-555555555555" })).rejects.toThrow("does not match");
    expect(fake.calls).toHaveLength(0);
    expect(fake.principals).toHaveLength(0);
  });

  it("rejects malformed UUID and malformed hash inputs", async () => {
    const fake = recordingAdapter();
    const store = new PostgresDurableMatterStore(fake.adapter);
    await expect(store.recordTruthTag({ matterId: "not-a-uuid", principalId, label: "user_reported", claim: "bounded" }, { principalId, matterId })).rejects.toThrow("matterId");
    await expect(store.recordAgentMemory({ matterId, principalId, agentId: "sigma", memoryType: "handoff", content: "bounded", evidenceState: "user_reported", memoryHash: "bad" }, { principalId, matterId })).rejects.toThrow("memoryHash");
  });
  it("writes the status, receipt, and complete review note in one scoped transaction", async () => {
    const sql: string[] = []; let transactions = 0;
    const adapter: MatterStoreAdapter = { async transaction(work) {
      transactions++;
      return work({ setLocalPrincipal: async id => { expect(id).toBe(principalId); }, execute: async <T>(statement: string) => {
        sql.push(statement);
        return (statement.startsWith("UPDATE") ? [{ id: matterId, matterId, principalId, payload: { id: 9, status: "rejected" } }] : []) as T[];
      } });
    } };
    await new PostgresDurableMatterStore(adapter).updateMatterRecordPayload({ principalId, matterId }, matterId, { status: "rejected" }, { legacyDocumentId: 9, reviewNote: "Synthetic intake review", reviewHash: "a".repeat(64) });
    expect(transactions).toBe(1); expect(sql).toHaveLength(3);
    expect(sql[1]).toContain("legacy.vault_status_change"); expect(sql[2]).toContain("legacy.vault_review_note");
  });
  it("rejects invalid review metadata before persistence", async () => {
    const fake = recordingAdapter();
    await expect(new PostgresDurableMatterStore(fake.adapter).updateMatterRecordPayload({ principalId, matterId }, matterId, { status: "rejected" }, { legacyDocumentId: 9, reviewNote: "ok", reviewHash: "a".repeat(64) })).rejects.toThrow("Invalid vault review note");
    expect(fake.calls).toHaveLength(0);
  });
});
