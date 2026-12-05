import { describe, expect, it, vi } from "vitest";
import { MatterScopedLegacyStore } from "./matterScopedLegacyStore";
import type { DurableMatterStore, MatterRecordEnvelope } from "./durableMatterStore";
import { syntheticMatterBackfill } from "./fixtures/matterBackfill";
import type { MatterStoreScope } from "../shared/matter_schema";

const scope: MatterStoreScope = { principalId: "11111111-1111-4111-8111-111111111111", matterId: "22222222-2222-4222-8222-222222222222" };
function fakeStore() {
  const records: MatterRecordEnvelope[] = syntheticMatterBackfill(101).map((input, i) => ({
    ...input, id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, principalId: scope.principalId, matterId: scope.matterId, evidenceState: "unverified",
  }));
  const list = vi.fn(async (_scope: MatterStoreScope, type: string) => records.filter(record => record.recordType === type));
  const update = vi.fn(async (_scope: MatterStoreScope, id: string, payload: Record<string, unknown>) => {
    const record = records.find(candidate => candidate.id === id);
    return record ? { ...record, payload: { ...record.payload, ...payload } } : null;
  });
  const store = { listMatterRecords: list, updateMatterRecordPayload: update } as unknown as DurableMatterStore;
  return { store, records, list, update };
}
describe("MatterScopedLegacyStore", () => {
  it("projects all six families and atomically patches vault status through the store", async () => {
    const fake = fakeStore(); const bridge = new MatterScopedLegacyStore(fake.store);
    expect((await bridge.getSessionMessages(scope, 12)).map(row => row.id)).toEqual([7, 8]);
    expect((await bridge.listBoardroomProposals(scope, 12)).length).toBe(1);
    expect((await bridge.listResearchSprints(scope)).length).toBe(1);
    expect((await bridge.listForensicEvents(scope)).length).toBe(1);
    expect((await bridge.listVaultDocuments(scope)).length).toBe(1);
    expect((await bridge.listLedgerEntries(scope)).length).toBe(1);
    expect((await bridge.updateVaultStatus(scope, 9, "rejected")).status).toBe("rejected");
    expect(fake.update.mock.calls[0][2]).toEqual({ status: "rejected" });
  });
  it("rejects invalid legacy identifiers and missing scope before delegation", async () => {
    const fake = fakeStore(); const bridge = new MatterScopedLegacyStore(fake.store);
    await expect(bridge.listBoardroomProposals(scope, 0)).rejects.toThrow("positive integer");
    await expect(bridge.updateVaultStatus(scope, -1, "rejected")).rejects.toThrow("positive integer");
    await expect(bridge.listLedgerEntries(undefined as never)).rejects.toThrow("scope");
    expect(fake.list).not.toHaveBeenCalled();
  });
  it("rejects foreign records and malformed payloads from an injected implementation", async () => {
    const fake = fakeStore(); const bridge = new MatterScopedLegacyStore(fake.store);
    fake.records[0].matterId = "33333333-3333-4333-8333-333333333333";
    await expect(bridge.getSessionMessages(scope, 12)).rejects.toThrow("foreign");
    fake.records[0].matterId = scope.matterId; fake.records[0].payload.content = 123;
    await expect(bridge.getSessionMessages(scope, 12)).rejects.toThrow();
  });
  it("rejects ambiguous duplicate legacy IDs", async () => {
    const fake = fakeStore(); const bridge = new MatterScopedLegacyStore(fake.store);
    fake.records.push({ ...fake.records[0], id: "55555555-5555-4555-8555-555555555555" });
    await expect(bridge.getSessionMessages(scope, 12)).rejects.toThrow("duplicate");
  });
});
