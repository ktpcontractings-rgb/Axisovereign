import type { JsonObject } from "../../shared/matter_schema";
import type { LegacyRecordType } from "../legacyMatterPayload";

/** Synthetic fixtures only. No production or recovered private records are used. */
export function syntheticMatterBackfill(userId: number, sessionId = 12): Array<{ recordType: LegacyRecordType; payload: JsonObject; correlationId: string; createdAt: string }> {
  const createdAt = "2026-12-05T00:00:00.000Z";
  const hash = "a".repeat(64);
  const bases = [
    { recordType: "legacy.boardroom_message", payload: { id: 8, sessionId, role: "assistant", agentId: 2, userId, content: "Synthetic bounded continuity", createdAt } },
    { recordType: "legacy.boardroom_message", payload: { id: 7, sessionId, role: "user", userId, content: "Synthetic earlier question", createdAt: "2026-12-04T23:00:00.000Z" } },
    { recordType: "legacy.boardroom_proposal", payload: { id: 8, sessionId, authorId: userId, statement: "Synthetic proposed work", context: null, status: "recorded", statementHash: hash, createdAt } },
    { recordType: "legacy.research_sprint", payload: { id: 8, title: "Synthetic sprint", hypothesis: "Synthetic hypothesis", objective: "Synthetic objective", constraints: "No production data or vendor execution", evidenceManifest: [], reviewState: "active", completionStatement: "Synthetic pending review", accountableOwnerId: userId, sprintHash: hash, createdBy: userId, createdAt, updatedAt: createdAt } },
    { recordType: "legacy.forensic_event", payload: { id: 8, action: "SYNTHETIC_INTAKE", entityType: "synthetic", hash, performedBy: userId, details: { synthetic: true }, createdAt } },
    { recordType: "legacy.vault_document", payload: { id: 9, fileName: "synthetic.txt", fileType: "text/plain", fileSizeBytes: 0, sha256Hash: hash, storageKey: "", storageUrl: "", objectAvailability: "authorization_required", classification: "internal", status: "pending", uploadedBy: userId, metadata: { synthetic: true }, createdAt, updatedAt: createdAt } },
    { recordType: "legacy.truth_ledger_entry", payload: { id: 8, eventType: "custom", description: "Synthetic traceability only", proofHash: hash, createdBy: userId, createdAt } },
  ] satisfies Array<{ recordType: LegacyRecordType; payload: JsonObject }>;
  return bases.map(row => ({ ...row, correlationId: `synthetic:${row.recordType}:${row.payload.id}`, createdAt: String(row.payload.createdAt) }));
}
