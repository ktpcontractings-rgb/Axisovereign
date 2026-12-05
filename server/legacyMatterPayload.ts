import { z } from "zod";

const id = z.number().int().positive().safe();
const nullableId = id.nullable().default(null);
const nullableText = z.string().nullable().default(null);
const nullableDate = z.coerce.date().nullable().default(null);
const stamp = z.coerce.date();
const hash = z.string().regex(/^[0-9a-f]{64}$/i);
const base = { id, createdAt: stamp };

export const legacyPayloadSchemas = {
  "legacy.boardroom_message": z.object({
    ...base, sessionId: id, role: z.enum(["user", "assistant", "system"]), content: z.string(),
    agentId: nullableId, userId: nullableId, originalMessageId: nullableId,
    originalSessionId: nullableId, originalAgentId: nullableId, attachmentFileId: nullableId,
    attachmentFileName: nullableText, sourceRef: nullableText, originalCreatedAt: nullableDate,
  }).passthrough(),
  "legacy.boardroom_proposal": z.object({
    ...base, sessionId: id, authorId: id, statement: z.string(), context: nullableText,
    status: z.enum(["recorded", "withdrawn", "archived"]), statementHash: hash,
  }).passthrough(),
  "legacy.research_sprint": z.object({
    ...base, title: z.string(), hypothesis: z.string(), objective: z.string(), constraints: z.string(),
    evidenceManifest: z.unknown(), reviewState: z.enum(["proposed", "active", "review", "completed", "archived"]),
    completionStatement: z.string(), accountableOwnerId: id, leadAgentId: nullableId,
    sprintHash: hash, startedAt: nullableDate, reviewedAt: nullableDate, completedAt: nullableDate,
    createdBy: id, updatedAt: stamp,
  }).passthrough(),
  "legacy.forensic_event": z.object({
    ...base, action: z.string(), entityType: z.string(), entityId: nullableId, hash,
    previousHash: hash.nullable().default(null), performedBy: nullableId, details: z.unknown(),
  }).passthrough(),
  "legacy.vault_document": z.object({
    ...base, fileName: z.string(), fileType: z.string(), fileSizeBytes: z.number().int().nonnegative().safe(),
    sha256Hash: hash, storageKey: z.string(), storageUrl: z.string(),
    objectAvailability: z.enum(["managed", "authorization_required", "missing"]),
    classification: z.enum(["internal", "confidential", "restricted"]),
    status: z.enum(["pending", "verified", "rejected"]), uploadedBy: id, updatedAt: stamp,
    originalVaultDocumentId: nullableId, originalUploadedBy: nullableId, originalStatus: nullableText,
    sourceRef: nullableText, metadata: z.unknown(), originalCreatedAt: nullableDate, originalUpdatedAt: nullableDate,
  }).passthrough(),
  "legacy.truth_ledger_entry": z.object({
    ...base, eventType: z.enum(["vault_ingested", "transcript_archived", "verification", "custom"]),
    description: z.string(), proofHash: hash, relatedDocumentId: nullableId, createdBy: nullableId,
  }).passthrough(),
} as const;

export type LegacyRecordType = keyof typeof legacyPayloadSchemas;
export type LegacyPayload<K extends LegacyRecordType> = z.output<(typeof legacyPayloadSchemas)[K]> & { canonicalRecordId: string };

export function parseLegacyPayload<K extends LegacyRecordType>(type: K, payload: unknown, canonicalRecordId: string): LegacyPayload<K> {
  const parsed = legacyPayloadSchemas[type].parse(payload);
  return { ...parsed, canonicalRecordId } as LegacyPayload<K>;
}
