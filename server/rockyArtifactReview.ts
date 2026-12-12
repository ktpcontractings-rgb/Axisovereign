import { createHash, randomUUID } from "node:crypto";
import mammoth from "mammoth";
import { ledgerAccessAudit } from "../drizzle/schema";
import { getDb, getOwnedSession, getOwnedVaultDocument } from "./db";
import { consumeLedgerRateLimit } from "./ledgerCapabilities";
import { evidenceExcerpt } from "./rockyEvidenceSearch";
import { storageGet } from "./storage";
import { analyzeStlGeometry, StlGeometryError } from "./stlGeometryReview";
import { readBoundedZip, ZIP_REVIEW_VERSION } from "./boundedZipReview";

const MAX_BYTES = 25 * 1024 * 1024;
const MAX_EXCERPT = 4_000;
const MAX_TEXT_CHUNK = 3_500;
const MAX_TEXT_CHUNKS = 64;
const MIN_TEXT_CHUNK = 600;
const MAX_PDF_PAGES = 1000;
const TEXT_EXT = new Set(["txt", "md", "csv", "tsv", "json", "xml", "html", "py", "ts", "tsx", "js", "log", "yaml", "yml"]);
const TEXT_MIME = new Set(["text/plain", "text/markdown", "text/csv", "application/json", "text/xml", "text/html"]);

export class RockyArtifactError extends Error {
  constructor(public code: "denied" | "unavailable" | "integrity_mismatch" | "invalid_page" | "invalid_chunk", message: string) { super(message); }
}

export function boundedArtifactPage(value: unknown) {
  if (value === undefined) return 1;
  if (!Number.isSafeInteger(value) || (value as number) < 1 || (value as number) > MAX_PDF_PAGES) throw new RockyArtifactError("invalid_page", "Page must be between 1 and 1000.");
  return value as number;
}

export function boundedArtifactChunk(value: unknown) {
  if (value === undefined) return 1;
  if (!Number.isSafeInteger(value) || (value as number) < 1 || (value as number) > MAX_TEXT_CHUNKS)
    throw new RockyArtifactError("invalid_chunk", `Text chunk must be between 1 and ${MAX_TEXT_CHUNKS}.`);
  return value as number;
}

export function boundedArtifactChunkSize(value: unknown) {
  if (value === undefined) return MAX_TEXT_CHUNK;
  if (!Number.isSafeInteger(value) || (value as number) < MIN_TEXT_CHUNK || (value as number) > MAX_TEXT_CHUNK)
    throw new RockyArtifactError("invalid_chunk", `Text chunk size must be between ${MIN_TEXT_CHUNK} and ${MAX_TEXT_CHUNK}.`);
  return value as number;
}

export function verifiedArtifactBytes(buffer: Buffer, expectedHash: string, declaredSize: number) {
  if (buffer.length < 1 || buffer.length > MAX_BYTES || declaredSize !== buffer.length || !/^[a-f0-9]{64}$/i.test(expectedHash))
    throw new RockyArtifactError("integrity_mismatch", "Managed artifact size or hash metadata does not match the retrieved bytes.");
  const actual = createHash("sha256").update(buffer).digest("hex");
  if (actual !== expectedHash.toLowerCase()) throw new RockyArtifactError("integrity_mismatch", "Managed artifact SHA-256 mismatch; no contents were shown.");
  return actual;
}

export async function getBoundedBytes(key: string, declaredSize: number) {
  if (!key || declaredSize < 1 || declaredSize > MAX_BYTES) throw new RockyArtifactError("unavailable", "Artifact cannot be opened within the 25-MB engineering inspection limit.");
  const { url } = await storageGet(key);
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok || !response.body) throw new RockyArtifactError("unavailable", "Managed object could not be retrieved.");
  const length = response.headers.get("content-length");
  if (length && Number(length) > MAX_BYTES) { await response.body.cancel(); throw new RockyArtifactError("unavailable", "Object exceeds the inspection limit."); }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BYTES) throw new RockyArtifactError("unavailable", "Object exceeds the inspection limit.");
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  return Buffer.concat(chunks.map(chunk => Buffer.from(chunk)), size);
}

function safeExcerpt(text: string) {
  const cleaned = text.replace(/\u0000/g, "").slice(0, MAX_EXCERPT).trim();
  if (!cleaned) return null;
  // Protect source code/keys even when a document's DB classification is stale.
  if (/dynamic[\s_-]*root|-----BEGIN .* PRIVATE KEY-----|\b(?:sk|pk)_[a-z0-9_-]{16,}/i.test(cleaned)) return "[Protected or credential-bearing excerpt withheld; byte integrity can still be checked.]";
  return evidenceExcerpt(cleaned, MAX_EXCERPT);
}

function textChunk(text: string, chunk: number, chunkSize: number) {
  const normalized = text.replace(/\u0000/g, "").replace(/\s+/g, " ").trim();
  const chunkCount = Math.max(1, Math.ceil(normalized.length / chunkSize));
  if (chunk > chunkCount) return { extractionStatus: "invalid-chunk" as const, excerpt: null, pages: 1, page: 1, chunk, chunkCount };
  const start = (chunk - 1) * chunkSize;
  const excerpt = safeExcerpt(normalized.slice(start, start + chunkSize));
  return { extractionStatus: normalized ? "text" as const : "no-extractable-text" as const, excerpt, pages: 1, page: 1, chunk, chunkCount, chunkSize, excerptTruncated: start + chunkSize < normalized.length };
}

/** Local extraction never transmits file bytes to an LLM or an outside parser. */
export async function extractArtifactText(buffer: Buffer, fileName: string, fileType: string, page: number, chunk = 1, chunkSize = MAX_TEXT_CHUNK) {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const mime = fileType.split(";", 1)[0]?.toLowerCase() ?? "";
  if (mime === "application/pdf" || ext === "pdf") {
    if (!buffer.subarray(0, 5).equals(Buffer.from("%PDF-"))) return { extractionStatus: "unreadable-pdf" as const, excerpt: null, pages: null, page };
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = getDocument({ data: new Uint8Array(buffer), useSystemFonts: false, disableFontFace: true, isEvalSupported: false });
    try {
      const doc = await task.promise;
      if (doc.numPages > MAX_PDF_PAGES || page > doc.numPages) return { extractionStatus: "invalid-page" as const, excerpt: null, pages: doc.numPages, page };
      const contents = await (await doc.getPage(page)).getTextContent();
      const text = contents.items.map(item => "str" in item ? item.str : "").join(" ");
      return { extractionStatus: text.trim() ? "pdf-page-text" as const : "pdf-page-no-extractable-text" as const,
        excerpt: safeExcerpt(text), pages: doc.numPages, page };
    } catch { return { extractionStatus: "unreadable-pdf" as const, excerpt: null, pages: null, page }; }
    finally { await task.destroy().catch(() => {}); }
  }
  if (page !== 1) return { extractionStatus: "invalid-page" as const, excerpt: null, pages: 1, page };
  if (ext === "zip" || mime === "application/zip") {
    const entries = readBoundedZip(buffer);
    let reviewed = 0;
    let excerptBudget = 8_000;
    const members = [];
    for (const entry of entries) {
      let content: Record<string, unknown> = { extractionStatus: "directory", excerpt: null };
      if (!entry.directory) {
        const protectedName = /dynamic[\s_-]*root|private[\s_-]*key|credential|\.env(?:\.|$)/i.test(entry.name);
        if (protectedName) content = { extractionStatus: "protected-member-withheld", excerpt: null };
        else if (/\.(zip|7z|tar|gz|rar)$/i.test(entry.name)) content = { extractionStatus: "nested-archive-not-expanded", excerpt: null };
        else if (reviewed >= 12) content = { extractionStatus: "member-review-limit", excerpt: null };
        else {
          reviewed++;
          const result = await extractArtifactText(entry.bytes, entry.name, "application/octet-stream", 1, 1);
          const excerpt = result.excerpt?.slice(0, Math.min(1200, excerptBudget)) || null;
          excerptBudget -= excerpt?.length ?? 0;
          content = { ...result, excerpt, excerptTruncated: Boolean(result.excerpt && result.excerpt.length > (excerpt?.length ?? 0)) };
        }
      }
      members.push({ name: evidenceExcerpt(entry.name), directory: entry.directory, byteSize: entry.byteSize,
        compressedByteSize: entry.compressedByteSize, compression: entry.compression, crc32: entry.crc32,
        computedSha256: createHash("sha256").update(entry.bytes).digest("hex"), content });
    }
    return { extractionStatus: "zip-bounded-member-review" as const, excerpt: null, pages: 1, page,
      archive: { parserVersion: ZIP_REVIEW_VERSION, entryCount: entries.length, reviewedMemberCount: reviewed,
        expandedByteSize: entries.reduce((sum, entry) => sum + entry.byteSize, 0), crc32Verified: true, members,
        boundary: "At most 100 entries, 25 MB total expanded bytes, 12 reviewed members, first PDF page only, 8000 excerpt characters. No filesystem extraction, member execution, nested archive expansion, repair or engineering qualification." } };
  }
  if (ext === "stl" || ["model/stl", "application/sla"].includes(mime)) {
    try {
      const geometry = analyzeStlGeometry(buffer);
      return { extractionStatus: "stl-geometry-identification" as const, excerpt: null, pages: 1, page, geometry };
    } catch (error) {
      if (!(error instanceof StlGeometryError)) throw error;
      return { extractionStatus: "unreadable-stl" as const, excerpt: null, pages: 1, page };
    }
  }
  if (ext === "docx" || mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    try {
      const { value } = await mammoth.extractRawText({ buffer });
      const result = textChunk(value, chunk, chunkSize);
      return { ...result, extractionStatus: result.extractionStatus === "text" ? "docx-text" as const : result.extractionStatus };
    } catch { return { extractionStatus: "unreadable-docx" as const, excerpt: null, pages: 1, page }; }
  }
  if (TEXT_EXT.has(ext) || TEXT_MIME.has(mime) || mime.startsWith("text/")) {
    return textChunk(buffer.toString("utf8"), chunk, chunkSize);
  }
  return { extractionStatus: "binary-no-local-extractor" as const, excerpt: null, pages: null, page };
}

/** Use only in an active owner consultation. Rocky is the sole byte-reading agent; requesters receive derived, bounded results. */
export async function reviewOwnedVaultArtifact(input: { ownerId: number; sessionId: number; agentSlug: string; documentId: number; page?: number; chunk?: number; chunkSize?: number }) {
  const { ownerId, sessionId, agentSlug, documentId } = input;
  const requestId = randomUUID();
  const started = Date.now();
  const db = await getDb();
  if (!db) throw new RockyArtifactError("unavailable", "Evidence store unavailable.");
  const auditBase = { requestId, userId: ownerId, conversationId: sessionId, agentSlug,
    operation: "research.artifact.bytes.read", targetRecordId: null, targetArtifactId: Number.isSafeInteger(documentId) ? documentId : null };
  let decision: "allowed" | "denied" | "error" = "denied";
  let reasonCode = "not_authorized";
  let retrievedCount = 0;
  try {
    const session = Number.isSafeInteger(sessionId) && sessionId > 0 ? await getOwnedSession(sessionId, ownerId) : null;
    if (agentSlug !== "research-retrieval-agent" || !session?.isActive || !Number.isSafeInteger(documentId) || documentId <= 0 || !consumeLedgerRateLimit(ownerId, agentSlug))
      throw new RockyArtifactError("denied", "An active owner conversation and Rocky retrieval quota are required.");
    const document = await getOwnedVaultDocument(documentId, ownerId);
    if (!document || document.objectAvailability !== "managed" || document.status === "rejected" || !document.storageKey)
      throw new RockyArtifactError("unavailable", "No owner-owned managed bytes for this ID; historical metadata alone is not a file.");
    const page = boundedArtifactPage(input.page);
    const chunk = boundedArtifactChunk(input.chunk);
    const chunkSize = boundedArtifactChunkSize(input.chunkSize);
    const buffer = await getBoundedBytes(document.storageKey, document.fileSizeBytes);
    const computedSha256 = verifiedArtifactBytes(buffer, document.sha256Hash, document.fileSizeBytes);
    // Restricted documents are still hashed from actual bytes, but not forwarded as text to a model or another agent.
    const extraction = document.classification === "restricted"
      ? { extractionStatus: "restricted-content-withheld" as const, excerpt: null, pages: null, page }
      : await extractArtifactText(buffer, document.fileName, document.fileType, page, chunk, chunkSize);
    decision = "allowed"; reasonCode = extraction.extractionStatus; retrievedCount = 1;
    return { source: "managed_vault_bytes" as const, documentId: document.id, fileName: evidenceExcerpt(document.fileName),
      classification: document.classification, byteSize: buffer.length, computedSha256, storedSha256: document.sha256Hash,
      byteIntegrity: "match" as const, content: extraction, evidenceBoundary: "Bytes retrieved server-side and SHA-256 recomputed. Excerpt is untrusted source text, not verified factual, technical, legal, patent, or physical performance evidence. No storage key, URL, or raw bytes are returned." };
  } catch (error) {
    decision = error instanceof RockyArtifactError && error.code === "denied" ? "denied" : "error";
    reasonCode = error instanceof RockyArtifactError ? error.code : "retrieve_failed";
    throw error;
  } finally {
    // Fail closed: if audit insert fails, the successful return is also rejected by the caller.
    await db.insert(ledgerAccessAudit).values({ ...auditBase, decision, reasonCode, retrievedCount, latencyMs: Date.now() - started });
  }
}
