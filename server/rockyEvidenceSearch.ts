import { createHash } from "node:crypto";
import { and, desc, eq, like, ne, or } from "drizzle-orm";
import {
  boardroomMessages, boardroomSessions, historicalAgentMemory, historicalTruthTaxLedger,
  truthLedgerEntries, vaultDocuments,
} from "../drizzle/schema";
import { getDb } from "./db";
import { searchOwnedVaultArchive } from "./vaultArchiveSearch";
import { parseExplicitVaultId } from "./vaultIdentifier";

/** No arbitrary tables/columns or raw object URLs are exposed to agent tools. */
export const ROCKY_DATABASE_SOURCES = [
  "boardroom_message", "historical_agent_memory", "vault_document",
  "archive_entry", "current_ledger", "historical_ledger",
] as const;

const MAX_PER_SOURCE = 5;
const MAX_QUERY = 160;
const MAX_EXCERPT = 900;

export function normalizeEvidenceQuery(value: unknown) {
  if (typeof value !== "string") throw new Error("A search phrase is required.");
  const query = value.trim().slice(0, MAX_QUERY);
  if (query.length < 2) throw new Error("Enter at least two search characters.");
  return query;
}

export function boundedEvidenceLimit(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.min(Math.max(Math.trunc(value), 1), MAX_PER_SOURCE)
    : MAX_PER_SOURCE;
}

export function evidenceExcerpt(value: string | null | undefined, maxLength = MAX_EXCERPT) {
  if (!value) return null;
  // The Root implementation is not an allowed output of this retrieval tool.
  if (/dynamic[\s_-]*root/i.test(value)) return "[Protected Dynamic Root text withheld; ask the authorized engineering workflow for a derived, non-disclosing result.]";
  return value.replace(/-----BEGIN [^-]+PRIVATE KEY-----[\s\S]*?-----END [^-]+PRIVATE KEY-----/g, "[PRIVATE KEY WITHHELD]")
    .replace(/\b(?:sk|pk)_[a-zA-Z0-9_-]{16,}/g, "[CREDENTIAL WITHHELD]")
    .replace(/\s+/g, " ").trim().slice(0, Math.min(Math.max(maxLength, 1), 4_000));
}

function pattern(query: string) {
  // Treat % and _ as literals in MySQL LIKE rather than user-controlled wildcards.
  return `%${query.replace(/[\\%_]/g, "\\$&")}%`;
}

function digest(text: string) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Search ONLY the authenticated owner's enumerated research-evidence projections. */
export async function searchRockyDatabaseEvidence(ownerId: number, phrase: string, requestedLimit?: number) {
  if (!Number.isSafeInteger(ownerId) || ownerId <= 0) throw new Error("Owner identity is required.");
  const query = normalizeEvidenceQuery(phrase);
  const limit = boundedEvidenceLimit(requestedLimit);
  const db = await getDb();
  if (!db) throw new Error("Database search is unavailable.");
  const match = pattern(query);
  const explicitVaultId = parseExplicitVaultId(query);
  const [messages, memories, documents, archive, currentLedger, historicalLedger] = await Promise.all([
    db.select({ id: boardroomMessages.id, sessionId: boardroomMessages.sessionId, content: boardroomMessages.content, createdAt: boardroomMessages.createdAt })
      .from(boardroomMessages).innerJoin(boardroomSessions, eq(boardroomMessages.sessionId, boardroomSessions.id))
      .where(and(eq(boardroomSessions.userId, ownerId), like(boardroomMessages.content, match)))
      .orderBy(desc(boardroomMessages.createdAt)).limit(limit),
    db.select({ id: historicalAgentMemory.id, title: historicalAgentMemory.title, summary: historicalAgentMemory.summary, content: historicalAgentMemory.content,
      memoryHash: historicalAgentMemory.memoryHash, originalUpdatedAt: historicalAgentMemory.originalUpdatedAt })
      .from(historicalAgentMemory).where(and(eq(historicalAgentMemory.ownerId, ownerId), eq(historicalAgentMemory.isActive, true),
        or(like(historicalAgentMemory.title, match), like(historicalAgentMemory.summary, match), like(historicalAgentMemory.content, match))))
      .orderBy(desc(historicalAgentMemory.originalUpdatedAt)).limit(limit),
    db.select({ id: vaultDocuments.id, fileName: vaultDocuments.fileName, sha256Hash: vaultDocuments.sha256Hash, classification: vaultDocuments.classification,
      status: vaultDocuments.status, objectAvailability: vaultDocuments.objectAvailability, createdAt: vaultDocuments.createdAt })
      .from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy, ownerId), ne(vaultDocuments.status, "rejected"), explicitVaultId !== null
        ? eq(vaultDocuments.id, explicitVaultId)
        : or(like(vaultDocuments.fileName, match), like(vaultDocuments.sha256Hash, match))))
      .orderBy(desc(vaultDocuments.createdAt)).limit(limit),
    searchOwnedVaultArchive({ ownerId, keyword: query, limit }),
    db.select({ id: truthLedgerEntries.id, eventType: truthLedgerEntries.eventType, description: truthLedgerEntries.description, proofHash: truthLedgerEntries.proofHash,
      relatedDocumentId: truthLedgerEntries.relatedDocumentId, createdAt: truthLedgerEntries.createdAt })
      .from(truthLedgerEntries).where(and(eq(truthLedgerEntries.createdBy, ownerId),
        or(like(truthLedgerEntries.description, match), like(truthLedgerEntries.proofHash, match))))
      .orderBy(desc(truthLedgerEntries.createdAt)).limit(limit),
    db.select({ id: historicalTruthTaxLedger.id, originalLedgerId: historicalTruthTaxLedger.originalLedgerId,
      eventType: historicalTruthTaxLedger.eventType, sha256Proof: historicalTruthTaxLedger.sha256Proof, createdAt: historicalTruthTaxLedger.createdAt })
      .from(historicalTruthTaxLedger).where(and(eq(historicalTruthTaxLedger.userId, ownerId),
        or(like(historicalTruthTaxLedger.eventType, match), like(historicalTruthTaxLedger.sha256Proof, match))))
      .orderBy(desc(historicalTruthTaxLedger.createdAt)).limit(limit),
  ]);

  return {
    source: "axi_owner_database" as const,
    retrievedAt: new Date().toISOString(),
    authorization: "owner_scoped_read_only" as const,
    query,
    coverage: ROCKY_DATABASE_SOURCES,
    evidenceBoundary: "Search hits establish record location, not physical, legal, or engineering validation. Stored hashes are labeled by origin; source bytes were not independently reverified by this search.",
    records: [
      ...messages.map(row => ({ source: "boardroom_message" as const, ref: `session:${row.sessionId}/message:${row.id}`,
        title: `Boardroom session ${row.sessionId}`, excerpt: evidenceExcerpt(row.content),
        sha256: digest(row.content), hashStatus: "computed-from-current-database-text", timestamp: row.createdAt?.toISOString() ?? null })),
      ...memories.map(row => ({ source: "historical_agent_memory" as const, ref: `memory:${row.id}`,
        title: evidenceExcerpt(row.title)?.slice(0, 160) || `Memory ${row.id}`, excerpt: evidenceExcerpt(row.summary || row.content),
        sha256: row.memoryHash, hashStatus: "stored-import-hash-not-recomputed", timestamp: row.originalUpdatedAt?.toISOString() ?? null })),
      ...documents.map(row => ({ source: "vault_document" as const, ref: `vault:${row.id}`,
        title: row.fileName, excerpt: null, sha256: row.sha256Hash, hashStatus: "stored-ingest-hash-bytes-not-rechecked",
        availability: row.objectAvailability, intakeStatus: row.status, classification: row.classification, timestamp: row.createdAt?.toISOString() ?? null })),
      ...archive.map(row => ({ source: "archive_entry" as const, ref: `vault:${row.vaultDocumentId}/archive:${row.archivePath}/entry:${row.id}`,
        title: row.channelName || row.archivePath, excerpt: evidenceExcerpt(row.content), sha256: row.contentHash,
        hashStatus: "derived-index-entry-hash", timestamp: row.messageTimestamp?.toISOString() ?? null })),
      ...currentLedger.map(row => ({ source: "current_ledger" as const, ref: `ledger:${row.id}`,
        title: row.eventType, excerpt: evidenceExcerpt(row.description), sha256: row.proofHash,
        hashStatus: "stored-proof-hash-not-recomputed", relatedVaultDocumentId: row.relatedDocumentId,
        timestamp: row.createdAt?.toISOString() ?? null })),
      ...historicalLedger.map(row => ({ source: "historical_ledger" as const, ref: `historical-ledger:${row.originalLedgerId}`,
        title: row.eventType, excerpt: null, sha256: row.sha256Proof,
        hashStatus: "stored-historical-proof-not-recomputed", timestamp: row.createdAt?.toISOString() ?? null })),
    ],
  };
}
