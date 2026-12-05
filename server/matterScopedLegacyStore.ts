import type { MatterStoreScope } from "../shared/matter_schema";
import type { DurableMatterStore, VaultStatusReview } from "./durableMatterStore";
import { parseLegacyPayload, type LegacyRecordType, type LegacyPayload } from "./legacyMatterPayload";

export type LegacyVaultStatus = "pending" | "verified" | "rejected";
export const RECORD_TYPES = {
  boardroomMessages: "legacy.boardroom_message",
  boardroomProposals: "legacy.boardroom_proposal",
  researchSprints: "legacy.research_sprint",
  forensicEvents: "legacy.forensic_event",
  vaultDocuments: "legacy.vault_document",
  ledgerEntries: "legacy.truth_ledger_entry",
} as const;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function assertScope(scope: MatterStoreScope): void {
  if (!scope || !UUID_RE.test(scope.principalId) || !UUID_RE.test(scope.matterId)) throw new Error("Valid principal and matter scope is required");
}
function assertPositiveId(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${label} must be a positive integer`);
}

/** No implicit scope, database helpers, or production connection configuration. */
export class MatterScopedLegacyStore {
  constructor(private readonly store: DurableMatterStore) {}

  async getSessionMessages(scope: MatterStoreScope, sessionId: number) {
    assertScope(scope);
    assertPositiveId(sessionId, "sessionId");
    return (await this.project(scope, RECORD_TYPES.boardroomMessages))
      .filter(row => row.sessionId === sessionId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id);
  }
  async listBoardroomProposals(scope: MatterStoreScope, sessionId: number) {
    assertScope(scope);
    assertPositiveId(sessionId, "sessionId");
    return (await this.project(scope, RECORD_TYPES.boardroomProposals)).filter(row => row.sessionId === sessionId);
  }
  async listResearchSprints(scope: MatterStoreScope) { return this.project(scope, RECORD_TYPES.researchSprints); }
  async listForensicEvents(scope: MatterStoreScope) { return (await this.project(scope, RECORD_TYPES.forensicEvents)).sort((a, b) => a.id - b.id); }
  async listVaultDocuments(scope: MatterStoreScope) { return this.project(scope, RECORD_TYPES.vaultDocuments); }
  async listLedgerEntries(scope: MatterStoreScope) { return this.project(scope, RECORD_TYPES.ledgerEntries); }

  async updateVaultStatus(scope: MatterStoreScope, legacyDocumentId: number, status: LegacyVaultStatus, review?: VaultStatusReview) {
    assertScope(scope);
    assertPositiveId(legacyDocumentId, "legacyDocumentId");
    if (!["pending", "verified", "rejected"].includes(status)) throw new Error("Invalid vault status");
    const records = await this.project(scope, RECORD_TYPES.vaultDocuments);
    const record = records.find(candidate => candidate.id === legacyDocumentId);
    if (!record) throw new Error("Vault document is not present in the authenticated matter scope");
    // The store atomically patches status only; unrelated concurrent fields are never overwritten.
    const updated = await this.store.updateMatterRecordPayload(scope, record.canonicalRecordId, { status }, review);
    if (!updated) throw new Error("Vault document status update was denied by matter authorization");
    if (updated.matterId !== scope.matterId || updated.recordType !== RECORD_TYPES.vaultDocuments) throw new Error("Store returned a foreign record");
    return parseLegacyPayload(RECORD_TYPES.vaultDocuments, updated.payload, updated.id);
  }

  private async project<K extends LegacyRecordType>(scope: MatterStoreScope, recordType: K): Promise<LegacyPayload<K>[]> {
    assertScope(scope);
    const records = await this.store.listMatterRecords(scope, recordType);
    const seen = new Set<number>();
    const rows = records.map(record => {
      if (record.matterId !== scope.matterId || record.recordType !== recordType) throw new Error("Store returned a foreign record");
      const row = parseLegacyPayload(recordType, record.payload, record.id);
      if (seen.has(row.id)) throw new Error("Ambiguous duplicate legacy identity");
      seen.add(row.id);
      return row;
    });
    return rows.sort((a, b) => b.id - a.id);
  }
}
