import { and, eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import { getDb, appendForensicEvent, appendLedgerEntry, appendMessage, latestForensicHash, recordBoardroomSocketEvent } from "./db";
import { boardroomSessions, masterEvidenceRegister, stlGenerationReceipts } from "../drizzle/schema";

const REGISTER_VERSION = "MER-2026-10-17-v1";

type StlReceiptInput = {
  ownerId: number;
  sessionId: number;
  artifactFileName: string;
  artifactSha256Hash: string;
  receiptFileName: string;
  receiptSha256Hash: string;
  generatedAt: Date;
  metadata: Record<string, unknown>;
};

function canonicalJson(value: unknown) {
  return JSON.stringify(value, Object.keys(value as object).sort());
}

function entryHash(entry: Record<string, unknown>) {
  return createHash("sha256").update(canonicalJson(entry)).digest("hex");
}

export async function recordStlGenerationReceipt(input: StlReceiptInput) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const session = (await db.select({ id: boardroomSessions.id })
    .from(boardroomSessions)
    .where(and(eq(boardroomSessions.id, input.sessionId), eq(boardroomSessions.userId, input.ownerId)))
    .limit(1))[0];
  if (!session) throw new Error("Boardroom session is not owned by the current user.");

  const existing = (await db.select().from(stlGenerationReceipts).where(and(
    eq(stlGenerationReceipts.ownerId, input.ownerId),
    eq(stlGenerationReceipts.artifactSha256Hash, input.artifactSha256Hash),
    eq(stlGenerationReceipts.receiptSha256Hash, input.receiptSha256Hash),
  )).limit(1))[0];
  if (existing) return { receipt: existing, idempotent: true, registerRecordIds: [], boardroomMessageId: null, socketEventId: null };

  const generationBasis = {
    artifactFileName: input.artifactFileName,
    artifactSha256Hash: input.artifactSha256Hash,
    receiptFileName: input.receiptFileName,
    receiptSha256Hash: input.receiptSha256Hash,
    generatedAt: input.generatedAt.toISOString(),
    metadata: input.metadata,
  };
  const generationHash = createHash("sha256").update(canonicalJson(generationBasis)).digest("hex");
  const inserted = await db.insert(stlGenerationReceipts).values({
    ownerId: input.ownerId,
    sessionId: input.sessionId,
    artifactFileName: input.artifactFileName,
    artifactSha256Hash: input.artifactSha256Hash,
    receiptFileName: input.receiptFileName,
    receiptSha256Hash: input.receiptSha256Hash,
    generatedAt: input.generatedAt,
    metadata: input.metadata,
    generationHash,
    status: "recorded",
    createdBy: input.ownerId,
  });
  const receiptId = Number(inserted[0].insertId);
  const receipt = (await db.select().from(stlGenerationReceipts).where(eq(stlGenerationReceipts.id, receiptId)).limit(1))[0]!;

  const common = {
    ownerId: input.ownerId,
    registerVersion: REGISTER_VERSION,
    productTrack: "lattice" as const,
    productLine: "lattice" as const,
    sourceFamily: "engineering",
    recordStatus: "pending_review" as const,
    evidenceLabel: "byte_integrity_verified_claim_unvalidated" as const,
    artifactResolution: "not_applicable" as const,
    classification: "internal" as const,
    createdBy: input.ownerId,
  };
  const artifactSourceKey = `stl_generation_receipt:${receiptId}:artifact`;
  const receiptSourceKey = `stl_generation_receipt:${receiptId}:receipt`;
  const artifactNotes = "Browser-generated STL hash was submitted and recorded by the server. Geometry is not certified, production-ready, physically tested, or performance-validated; independent topology, mesh, FEA, and material review remain required.";
  const receiptNotes = "Browser-generated JSON receipt hash was submitted and recorded by the server. The receipt preserves generation metadata and provenance only; it is not an engineering qualification or manufacturing approval.";
  const artifactEntry = { ...common, sourceKind: "stl_generation_artifact", sourceId: receiptId, sourceKey: artifactSourceKey, title: input.artifactFileName, sha256Hash: input.artifactSha256Hash, sourceRef: `stl_generation_receipt:${receiptId}`, notes: artifactNotes };
  const receiptEntry = { ...common, sourceKind: "stl_generation_receipt", sourceId: receiptId, sourceKey: receiptSourceKey, title: input.receiptFileName, sha256Hash: input.receiptSha256Hash, sourceRef: `stl_generation_receipt:${receiptId}`, notes: receiptNotes };
  const registerRows = await db.insert(masterEvidenceRegister).values([
    { ...artifactEntry, entryHash: entryHash(artifactEntry) },
    { ...receiptEntry, entryHash: entryHash(receiptEntry) },
  ]);
  const firstRegisterId = Number(registerRows[0].insertId);
  const registerRecordIds = [firstRegisterId, firstRegisterId + 1];

  const previousHash = await latestForensicHash();
  const forensicHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:STL_GENERATION_RECEIPT:${receiptId}:${generationHash}`).digest("hex");
  await appendForensicEvent({
    action: "STL_GENERATION_RECEIPT_RECORDED",
    entityType: "stl_generation_receipt",
    entityId: receiptId,
    hash: forensicHash,
    previousHash,
    performedBy: input.ownerId,
    details: { receiptId, artifactFileName: input.artifactFileName, artifactSha256Hash: input.artifactSha256Hash, receiptFileName: input.receiptFileName, receiptSha256Hash: input.receiptSha256Hash, registerRecordIds, technicalQualification: false, physicalTesting: false, externalRelease: false },
  });
  await appendLedgerEntry({ eventType: "custom", description: `Browser STL generation receipt ${receiptId} recorded for ${input.artifactFileName}; hash-linked metadata only, no qualification or manufacturing approval.`, proofHash: generationHash, createdBy: input.ownerId });

  const messageContent = `ENGINEERING EVENT — STL generated\nArtifact: ${input.artifactFileName}\nSHA-256: ${input.artifactSha256Hash}\nReceipt: ${input.receiptFileName}\nReceipt SHA-256: ${input.receiptSha256Hash}\nMaster Evidence Register records: ${registerRecordIds.join(", ")}\nStatus: byte-integrity recorded; technical claim unvalidated — topology, mesh, FEA, material, and physical review remain pending.`;
  const boardroomMessageId = await appendMessage({ sessionId: input.sessionId, userId: input.ownerId, role: "system", content: messageContent, sourceRef: `stl_generation_receipt:${receiptId}` });
  const eventHash = createHash("sha256").update(`${input.ownerId}:${input.sessionId}:STL_GENERATION_RECORDED:${receiptId}:${generationHash}`).digest("hex");
  const socketEventId = await recordBoardroomSocketEvent({ ownerId: input.ownerId, sessionId: input.sessionId, eventType: "engineering_event", label: "STL generation recorded", detail: `${input.artifactFileName} and ${input.receiptFileName} are hash-linked to the Master Evidence Register.`, evidenceRef: `stl_generation_receipt:${receiptId}`, eventHash });
  return { receipt, idempotent: false, registerRecordIds, boardroomMessageId, socketEventId, generationHash, forensicHash };
}
