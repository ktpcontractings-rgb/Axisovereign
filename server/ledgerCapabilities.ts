import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  historicalTruthTaxLedger,
  ledgerAccessAudit,
  truthLedgerEntries,
  vaultDocuments,
} from "../drizzle/schema";
import {
  getAgentBySlug,
  getDb,
  getOwnedSession,
} from "./db";

export const LEDGER_AGENT_SLUGS = ["sigma", "archimedes", "sarah-mitchell", "david-thompson"] as const;
export const LEDGER_READ_OPERATIONS = [
  "ledger.record.get",
  "ledger.record.search",
  "ledger.record.history",
  "ledger.artifact.get_metadata",
  "ledger.proof.get",
] as const;
export const LEDGER_FIELDS = [
  "record_id",
  "original_record_id",
  "proof_hash",
  "timestamp",
  "event_type",
  "evidence_classification",
  "linked_artifact_id",
] as const;

export type LedgerAgentSlug = (typeof LEDGER_AGENT_SLUGS)[number];
export type LedgerReadOperation = (typeof LEDGER_READ_OPERATIONS)[number];
export type LedgerField = (typeof LEDGER_FIELDS)[number];
export type LedgerDecision = "allowed" | "denied" | "error";
export type LedgerValidationStatus =
  | "returned_by_ledger_current_record"
  | "returned_by_ledger_underlying_evidence_requires_review"
  | "historical_record_requires_review"
  | "bounded_results_underlying_evidence_requires_review"
  | "integrity_metadata_only";

export type LedgerCapabilityInput = {
  conversationId: number;
  agentSlug: string;
  operation: LedgerReadOperation;
  requestedFields?: LedgerField[];
  recordId?: number;
  linkedArtifactId?: number;
  eventType?: "vault_ingested" | "transcript_archived" | "verification" | "custom";
  evidenceClassification?: "current_record" | "historical_import";
  createdFrom?: Date;
  createdTo?: Date;
  cursor?: number;
  limit?: number;
};

export type LedgerPublicRecord = {
  recordId: number;
  originalRecordId: number | null;
  proofHash: string | null;
  timestamp: string | null;
  eventType: string;
  evidenceClassification: "current_record" | "historical_import";
  linkedArtifactId: number | null;
};

export type LedgerReadEnvelope<T> = {
  source: "live_ledger_read";
  retrievedAt: string;
  requestId: string;
  authorizationScope: "owner_scoped_conversation_agent";
  validationStatus: LedgerValidationStatus;
  record: T | null;
};

export type LedgerSearchResponse = {
  source: "live_ledger_read";
  retrievedAt: string;
  requestId: string;
  authorizationScope: "owner_scoped_conversation_agent";
  validationStatus: "bounded_results_underlying_evidence_requires_review";
  records: LedgerPublicRecord[];
  nextCursor: number | null;
};

export type LedgerArtifactMetadataResponse = {
  source: "live_ledger_read";
  retrievedAt: string;
  requestId: string;
  authorizationScope: "owner_scoped_conversation_agent";
  artifact: {
    artifactId: number;
    filename: string | null;
    mediaType: string | null;
    byteSize: number | null;
    sha256: string | null;
    releaseStatus: string | null;
    classification: string | null;
    createdAt: string | null;
  } | null;
  contentAvailable: false;
  storageAccess: "withheld";
};

export type LedgerProofResponse = {
  source: "live_ledger_read";
  retrievedAt: string;
  requestId: string;
  authorizationScope: "owner_scoped_conversation_agent";
  validationStatus: "integrity_metadata_only";
  proof: {
    recordId: number | null;
    artifactId: number | null;
    storedProofHash: string | null;
    artifactSha256: string | null;
    comparison: "not_compared" | "match" | "mismatch" | "unavailable";
  } | null;
};

export type LedgerCapabilityResult =
  | LedgerReadEnvelope<LedgerPublicRecord>
  | LedgerSearchResponse
  | LedgerReadEnvelope<{ recordId: number; events: LedgerPublicRecord[] }>
  | LedgerArtifactMetadataResponse
  | LedgerProofResponse;

export class LedgerCapabilityError extends Error {
  constructor(public readonly code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST", message: string) {
    super(message);
    this.name = "LedgerCapabilityError";
  }
}

const MAX_LIMIT = 50;
const MAX_DATE_RANGE_MS = 366 * 24 * 60 * 60 * 1000;
const LEDGER_RATE_WINDOW_MS = 60_000;
const LEDGER_RATE_LIMIT = 30;
const ledgerRateBuckets = new Map<string, number[]>();

export function consumeLedgerRateLimit(userId: number, agentSlug: string) {
  const now = Date.now();
  const key = `${userId}:${agentSlug}`;
  const recent = (ledgerRateBuckets.get(key) ?? []).filter(timestamp => now - timestamp < LEDGER_RATE_WINDOW_MS);
  if (recent.length >= LEDGER_RATE_LIMIT) return false;
  recent.push(now);
  ledgerRateBuckets.set(key, recent);
  return true;
}

export function isLedgerAgentSlug(value: string): value is LedgerAgentSlug {
  return (LEDGER_AGENT_SLUGS as readonly string[]).includes(value);
}

export function boundedLedgerLimit(value: number | undefined) {
  return Math.min(Math.max(Math.trunc(value ?? 20), 1), MAX_LIMIT);
}

function requirePositiveId(value: number | undefined, field: string) {
  if (!Number.isInteger(value) || value! <= 0) {
    throw new LedgerCapabilityError("BAD_REQUEST", `${field} must be a positive integer.`);
  }
}

function validateDateRange(input: LedgerCapabilityInput) {
  if (input.createdFrom && input.createdTo) {
    if (input.createdFrom > input.createdTo) throw new LedgerCapabilityError("BAD_REQUEST", "createdFrom must be before createdTo.");
    if (input.createdTo.getTime() - input.createdFrom.getTime() > MAX_DATE_RANGE_MS) {
      throw new LedgerCapabilityError("BAD_REQUEST", "Ledger search date range cannot exceed one year.");
    }
  }
}

export async function authorizeLedgerRead(userId: number, input: LedgerCapabilityInput) {
  if (!LEDGER_READ_OPERATIONS.includes(input.operation)) {
    throw new LedgerCapabilityError("FORBIDDEN", "Ledger operation is not available through the read-only capability.");
  }
  if (!isLedgerAgentSlug(input.agentSlug)) {
    throw new LedgerCapabilityError("FORBIDDEN", "This agent is not authorized for bounded Ledger reads.");
  }
  if (!consumeLedgerRateLimit(userId, input.agentSlug)) {
    throw new LedgerCapabilityError("FORBIDDEN", "Ledger access is temporarily rate-limited for this consultation.");
  }
  const [session, agent] = await Promise.all([
    getOwnedSession(input.conversationId, userId),
    getAgentBySlug(input.agentSlug),
  ]);
  if (!session || !session.isActive || !agent || agent.status !== "active") {
    throw new LedgerCapabilityError("FORBIDDEN", "Ledger access is not authorized for this consultation.");
  }
  if (input.requestedFields && (input.requestedFields.length < 1 || input.requestedFields.some(field => !LEDGER_FIELDS.includes(field)))) {
    throw new LedgerCapabilityError("BAD_REQUEST", "Requested Ledger fields are not allowed.");
  }
  if (input.operation === "ledger.record.get" || input.operation === "ledger.record.history") requirePositiveId(input.recordId, "recordId");
  if (input.operation === "ledger.artifact.get_metadata") requirePositiveId(input.linkedArtifactId, "linkedArtifactId");
  if (input.operation === "ledger.proof.get" && !input.recordId && !input.linkedArtifactId) {
    throw new LedgerCapabilityError("BAD_REQUEST", "A recordId or linkedArtifactId is required for proof lookup.");
  }
  if (input.operation === "ledger.proof.get" && input.recordId && input.linkedArtifactId) {
    throw new LedgerCapabilityError("BAD_REQUEST", "Provide either recordId or linkedArtifactId, not both.");
  }
  validateDateRange(input);
  boundedLedgerLimit(input.limit);
  return { userId, conversationId: input.conversationId, agentSlug: input.agentSlug as LedgerAgentSlug };
}

function publicCurrentRecord(entry: { id: number; proofHash: string; createdAt: Date; eventType: string; relatedDocumentId: number | null }): LedgerPublicRecord {
  return {
    recordId: entry.id,
    originalRecordId: null,
    proofHash: entry.proofHash,
    timestamp: entry.createdAt?.toISOString() ?? null,
    eventType: entry.eventType,
    evidenceClassification: "current_record",
    linkedArtifactId: entry.relatedDocumentId ?? null,
  };
}

function publicHistoricalRecord(entry: { id: number; originalLedgerId: number; sha256Proof: string; createdAt: Date; eventType: string }): LedgerPublicRecord {
  return {
    recordId: entry.id,
    originalRecordId: entry.originalLedgerId,
    proofHash: entry.sha256Proof,
    timestamp: entry.createdAt?.toISOString() ?? null,
    eventType: entry.eventType,
    evidenceClassification: "historical_import",
    linkedArtifactId: null,
  };
}

function scopeFilter(userId: number) {
  return or(isNull(truthLedgerEntries.createdBy), eq(truthLedgerEntries.createdBy, userId));
}

export async function executeLedgerRead(userId: number, input: LedgerCapabilityInput, requestId = randomUUID()): Promise<LedgerCapabilityResult> {
  const db = await getDb();
  if (!db) throw new LedgerCapabilityError("NOT_FOUND", "Ledger is unavailable.");
  const retrievedAt = new Date().toISOString();
  const authorizationScope = "owner_scoped_conversation_agent" as const;

  if (input.operation === "ledger.record.get") {
    const current = await db.select({ id: truthLedgerEntries.id, eventType: truthLedgerEntries.eventType, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId, createdAt: truthLedgerEntries.createdAt })
      .from(truthLedgerEntries).where(and(eq(truthLedgerEntries.id, input.recordId!), scopeFilter(userId))).limit(1);
    if (current[0]) return { source: "live_ledger_read", retrievedAt, requestId, authorizationScope, validationStatus: "returned_by_ledger_underlying_evidence_requires_review", record: publicCurrentRecord(current[0]) };
    const historical = await db.select({ id: historicalTruthTaxLedger.id, originalLedgerId: historicalTruthTaxLedger.originalLedgerId, eventType: historicalTruthTaxLedger.eventType, sha256Proof: historicalTruthTaxLedger.sha256Proof, createdAt: historicalTruthTaxLedger.createdAt }).from(historicalTruthTaxLedger).where(and(eq(historicalTruthTaxLedger.originalLedgerId, input.recordId!), eq(historicalTruthTaxLedger.userId, userId))).limit(1);
    return { source: "live_ledger_read", retrievedAt, requestId, authorizationScope, validationStatus: historical[0] ? "historical_record_requires_review" : "returned_by_ledger_current_record", record: historical[0] ? publicHistoricalRecord(historical[0]) : null };
  }

  if (input.operation === "ledger.record.search") {
    const limit = boundedLedgerLimit(input.limit);
    const includeCurrent = input.evidenceClassification !== "historical_import";
    const includeHistorical = input.evidenceClassification !== "current_record" && !input.linkedArtifactId;
    const currentRows = includeCurrent ? await db.select({ id: truthLedgerEntries.id, eventType: truthLedgerEntries.eventType, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId, createdAt: truthLedgerEntries.createdAt }).from(truthLedgerEntries).where(and(
      scopeFilter(userId),
      ...(input.recordId ? [eq(truthLedgerEntries.id, input.recordId)] : []),
      ...(input.eventType ? [eq(truthLedgerEntries.eventType, input.eventType)] : []),
      ...(input.linkedArtifactId ? [eq(truthLedgerEntries.relatedDocumentId, input.linkedArtifactId)] : []),
      ...(input.createdFrom ? [gte(truthLedgerEntries.createdAt, input.createdFrom)] : []),
      ...(input.createdTo ? [lte(truthLedgerEntries.createdAt, input.createdTo)] : []),
      ...(input.cursor ? [lte(truthLedgerEntries.id, input.cursor)] : []),
    )).orderBy(desc(truthLedgerEntries.id)).limit(limit + 1) : [];
    const historicalRows = includeHistorical ? await db.select({ id: historicalTruthTaxLedger.id, originalLedgerId: historicalTruthTaxLedger.originalLedgerId, eventType: historicalTruthTaxLedger.eventType, sha256Proof: historicalTruthTaxLedger.sha256Proof, createdAt: historicalTruthTaxLedger.createdAt }).from(historicalTruthTaxLedger).where(and(
      eq(historicalTruthTaxLedger.userId, userId),
      ...(input.recordId ? [or(eq(historicalTruthTaxLedger.id, input.recordId), eq(historicalTruthTaxLedger.originalLedgerId, input.recordId))] : []),
      ...(input.eventType ? [eq(historicalTruthTaxLedger.eventType, input.eventType)] : []),
      ...(input.createdFrom ? [gte(historicalTruthTaxLedger.createdAt, input.createdFrom)] : []),
      ...(input.createdTo ? [lte(historicalTruthTaxLedger.createdAt, input.createdTo)] : []),
      ...(input.cursor ? [lte(historicalTruthTaxLedger.id, input.cursor)] : []),
    )).orderBy(desc(historicalTruthTaxLedger.id)).limit(limit + 1) : [];
    const currentPage = currentRows.slice(0, limit).map(publicCurrentRecord);
    const historicalPage = historicalRows.slice(0, limit).map(publicHistoricalRecord);
    const records = [...currentPage, ...historicalPage].sort((a, b) => (b.recordId - a.recordId)).slice(0, limit);
    const hasMore = currentRows.length > limit || historicalRows.length > limit;
    return { source: "live_ledger_read", retrievedAt, requestId, authorizationScope, validationStatus: "bounded_results_underlying_evidence_requires_review", records, nextCursor: hasMore ? records.at(-1)?.recordId ?? null : null };
  }

  if (input.operation === "ledger.record.history") {
    const [current, historical] = await Promise.all([
      db.select({ id: truthLedgerEntries.id, eventType: truthLedgerEntries.eventType, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId, createdAt: truthLedgerEntries.createdAt }).from(truthLedgerEntries).where(and(eq(truthLedgerEntries.id, input.recordId!), scopeFilter(userId))).limit(1),
      db.select({ id: historicalTruthTaxLedger.id, originalLedgerId: historicalTruthTaxLedger.originalLedgerId, eventType: historicalTruthTaxLedger.eventType, sha256Proof: historicalTruthTaxLedger.sha256Proof, createdAt: historicalTruthTaxLedger.createdAt }).from(historicalTruthTaxLedger).where(and(eq(historicalTruthTaxLedger.originalLedgerId, input.recordId!), eq(historicalTruthTaxLedger.userId, userId))).orderBy(desc(historicalTruthTaxLedger.createdAt)).limit(boundedLedgerLimit(input.limit)),
    ]);
    const events = [...(current[0] ? [publicCurrentRecord(current[0])] : []), ...historical.map(publicHistoricalRecord)];
    return { source: "live_ledger_read", retrievedAt, requestId, authorizationScope, validationStatus: "historical_record_requires_review", record: { recordId: input.recordId!, events } };
  }

  if (input.operation === "ledger.artifact.get_metadata") {
    const artifact = await db.select({ id: vaultDocuments.id, fileName: vaultDocuments.fileName, fileType: vaultDocuments.fileType, fileSizeBytes: vaultDocuments.fileSizeBytes, sha256Hash: vaultDocuments.sha256Hash, classification: vaultDocuments.classification, status: vaultDocuments.status, createdAt: vaultDocuments.createdAt }).from(vaultDocuments).where(and(eq(vaultDocuments.id, input.linkedArtifactId!), eq(vaultDocuments.uploadedBy, userId))).limit(1);
    const row = artifact[0];
    return { source: "live_ledger_read", retrievedAt, requestId, authorizationScope, artifact: row ? { artifactId: row.id, filename: row.fileName, mediaType: row.fileType, byteSize: row.fileSizeBytes, sha256: row.sha256Hash, releaseStatus: row.status, classification: row.classification, createdAt: row.createdAt?.toISOString() ?? null } : null, contentAvailable: false, storageAccess: "withheld" };
  }

  let proofRow = input.recordId
    ? (await db.select({ id: truthLedgerEntries.id, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId }).from(truthLedgerEntries).where(and(eq(truthLedgerEntries.id, input.recordId), scopeFilter(userId))).limit(1))[0]
    : undefined;
  const artifactId = input.linkedArtifactId ?? proofRow?.relatedDocumentId ?? null;
  if (!proofRow && input.linkedArtifactId) {
    proofRow = (await db.select({ id: truthLedgerEntries.id, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId }).from(truthLedgerEntries).where(and(eq(truthLedgerEntries.relatedDocumentId, input.linkedArtifactId), scopeFilter(userId))).orderBy(desc(truthLedgerEntries.id)).limit(1))[0];
  }
  const artifact = artifactId ? (await db.select({ id: vaultDocuments.id, sha256Hash: vaultDocuments.sha256Hash, uploadedBy: vaultDocuments.uploadedBy }).from(vaultDocuments).where(and(eq(vaultDocuments.id, artifactId), eq(vaultDocuments.uploadedBy, userId))).limit(1))[0] : undefined;
  const storedProofHash = proofRow?.proofHash ?? null;
  const artifactSha256 = artifact?.sha256Hash ?? null;
  const comparison = storedProofHash && artifactSha256 ? (storedProofHash.toLowerCase() === artifactSha256.toLowerCase() ? "match" : "mismatch") : storedProofHash || artifactSha256 ? "unavailable" : "not_compared";
  return { source: "live_ledger_read", retrievedAt, requestId, authorizationScope, validationStatus: "integrity_metadata_only", proof: { recordId: proofRow?.id ?? input.recordId ?? null, artifactId: artifact?.id ?? artifactId, storedProofHash, artifactSha256, comparison } };
}

export async function appendLedgerAccessAudit(input: typeof ledgerAccessAudit.$inferInsert) {
  const db = await getDb();
  if (!db) return;
  await db.insert(ledgerAccessAudit).values(input);
}

export function asTRPCError(error: unknown): TRPCError {
  if (error instanceof LedgerCapabilityError) return new TRPCError({ code: error.code, message: error.message });
  return new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Ledger read failed without exposing protected details." });
}
