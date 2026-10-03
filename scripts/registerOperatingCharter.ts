import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { and, desc, eq } from "drizzle-orm";
import { vaultDocuments } from "../drizzle/schema";
import { appendForensicEvent, appendLedgerEntry, createVaultDocument, getDb, getOwnedVaultDocument, latestForensicHash } from "../server/db";
import { storageGet, storagePut } from "../server/storage";

const PDF_SHA256 = "4b93ebc6cc3e8a74fedcdaf4e34ad5d901811c2352e5b47f5c3010b094712a0f";
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function register(ownerId: number, pdfDocumentId: number) {
  if (!Number.isSafeInteger(ownerId) || ownerId < 1 || !Number.isSafeInteger(pdfDocumentId) || pdfDocumentId < 1) {
    throw new Error("Usage: tsx scripts/registerOperatingCharter.ts <owner-id> <owner-pdf-vault-document-id>");
  }
  const pdf = await getOwnedVaultDocument(pdfDocumentId, ownerId);
  if (!pdf || pdf.status === "rejected" || pdf.sha256Hash !== PDF_SHA256 || pdf.objectAvailability !== "managed" || !pdf.storageKey) {
    throw new Error("Expected owner-owned, byte-available final white paper not found; no charter access granted.");
  }
  const download = await storageGet(pdf.storageKey);
  const originalResponse = await fetch(download.url);
  if (!originalResponse.ok || sha(Buffer.from(await originalResponse.arrayBuffer())) !== PDF_SHA256) {
    throw new Error("The original Vault PDF no longer matches the owner-uploaded bytes.");
  }
  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");
  const originalMetadata = pdf.metadata && typeof pdf.metadata === "object" ? pdf.metadata as Record<string, unknown> : {};
  await db.update(vaultDocuments).set({ classification: "restricted", metadata: { ...originalMetadata, isPublic: false,
    sourceEvidenceOnly: true, teamFullTextAccess: false, ownerWhitePaperOriginal: true } })
    .where(and(eq(vaultDocuments.id, pdfDocumentId), eq(vaultDocuments.uploadedBy, ownerId), eq(vaultDocuments.sha256Hash, PDF_SHA256)));

  const fileName = "axi-sovereign-internal-autonomous-operating-charter.md";
  const bytes = readFileSync(new URL("../docs/internal-agent-operating-charter.md", import.meta.url));
  const documentSha = sha(bytes);
  const matches = await db.select({ id: vaultDocuments.id, metadata: vaultDocuments.metadata }).from(vaultDocuments).where(and(
    eq(vaultDocuments.uploadedBy, ownerId), eq(vaultDocuments.sha256Hash, documentSha), eq(vaultDocuments.fileName, fileName),
  )).limit(10);
  const existing = matches.find(record => (record.metadata as Record<string, unknown> | null)?.sourcePdfVaultDocumentId === pdfDocumentId);
  if (existing) return { charterDocumentId: existing.id, pdfDocumentId, pdfSha256: PDF_SHA256, charterSha256: documentSha, alreadyRegistered: true };
  const prior = (await db.select({ id: vaultDocuments.id }).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy, ownerId), eq(vaultDocuments.fileName, fileName))).orderBy(desc(vaultDocuments.id)).limit(1))[0];

  const stored = await storagePut(`axi-sovereign/restricted-owner/${ownerId}/operating-charter/${documentSha}.md`, bytes, "text/markdown");
  const check = await fetch((await storageGet(stored.key)).url);
  if (!check.ok || sha(Buffer.from(await check.arrayBuffer())) !== documentSha) throw new Error("Managed charter bytes failed SHA-256 verification.");
  const charterDocumentId = await createVaultDocument({
    fileName, fileType: "text/markdown", fileSizeBytes: bytes.length, sha256Hash: documentSha,
    storageKey: stored.key, storageUrl: stored.url, classification: "restricted", status: "pending", uploadedBy: ownerId,
    metadata: { isPublic: false, sourcePdfVaultDocumentId: pdfDocumentId, sourcePdfSha256: PDF_SHA256,
      teamOperatingCharter: true, sourceType: "owner_supplied_whitepaper_addendum", evidenceStatus: "architecture-source-not-technical-verification",
      processingStatus: "ready", extractionStatus: "ready", revision: "chief-of-autonomy-2026-10-03", supersedesVaultDocumentId: prior?.id ?? null },
  });
  const previousHash = await latestForensicHash();
  const eventHash = sha(Buffer.from(`${previousHash ?? "GENESIS"}:AUTONOMOUS_CHARTER_INGESTED:${charterDocumentId}:${documentSha}:${PDF_SHA256}`));
  await appendForensicEvent({ action: "AUTONOMOUS_CHARTER_INGESTED", entityType: "vault_document", entityId: charterDocumentId,
    hash: eventHash, previousHash, performedBy: ownerId, details: { classification: "restricted", charterSha256: documentSha,
      sourcePdfDocumentId: pdfDocumentId, sourcePdfSha256: PDF_SHA256, externalRelease: false, claimVerification: false } });
  await appendLedgerEntry({ eventType: "custom", description: "Owner's current autonomous R&D operating charter stored for internal agent guidance, sourced to the unchanged final white paper; source claims remain unverified.",
    proofHash: eventHash, relatedDocumentId: charterDocumentId, createdBy: ownerId });
  return { charterDocumentId, pdfDocumentId, pdfSha256: PDF_SHA256, charterSha256: documentSha, classification: "restricted", status: "pending" };
}

register(Number(process.argv[2]), Number(process.argv[3])).then(result => { console.log(result); process.exit(0); })
  .catch(error => { console.error(error instanceof Error ? error.message : "Charter registration failed."); process.exit(1); });
