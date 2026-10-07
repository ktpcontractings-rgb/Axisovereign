import { createHash } from "node:crypto";
import { and, eq, like } from "drizzle-orm";
import { truthLedgerEntries } from "../drizzle/schema";
import { appendForensicEvent, appendLedgerEntry, getDb, getOwnedVaultDocument, latestForensicHash, recomputeLedgerArtifactHashes } from "../server/db";

// Run only for the original October 4 Ledger/Vault links, under Chairman owner #1.
// This is a byte-integrity diagnostic by Manus, NOT a claim that Archimedes reviewed
// the files, that the contents were validated, or that a filing/flight is approved.
const expected = new Map([[3120001, 2820001], [3120002, 2820002], [3120003, 2820003]]);
const marker = "Manus-assisted byte-integrity-only check of October 4 managed Vault artifact";

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const report = await recomputeLedgerArtifactHashes(1, "archimedes", "2026-10-04", 12);
  if (report.status !== "read-only-recomputation-report") throw new Error("Bounded recomputation unavailable");
  for (const [recordId, documentId] of expected) {
    const match = report.current.find(row => row.recordId === recordId && row.linkedArtifactId === documentId);
    if (!match || match.status !== "recomputed-match" || typeof match.recomputedArtifactHash !== "string") {
      throw new Error(`No matching byte-integrity result for record ${recordId}; nothing was recorded.`);
    }
    const owned = await getOwnedVaultDocument(documentId, 1);
    if (!owned || owned.objectAvailability !== "managed" || owned.status === "rejected" || owned.sha256Hash.toLowerCase() !== match.recomputedArtifactHash) {
      throw new Error(`Vault owner or digest mismatch for record ${recordId}; nothing was recorded.`);
    }
    const existing = await db.select({ id: truthLedgerEntries.id }).from(truthLedgerEntries).where(and(
      eq(truthLedgerEntries.createdBy, 1), eq(truthLedgerEntries.eventType, "verification"),
      eq(truthLedgerEntries.relatedDocumentId, documentId), eq(truthLedgerEntries.proofHash, match.recomputedArtifactHash),
      like(truthLedgerEntries.description, `${marker}%`),
    )).limit(1);
    if (existing.length) { console.log(JSON.stringify({ recordId, documentId, receiptId: existing[0].id, status: "already-recorded" })); continue; }
    const previousHash = await latestForensicHash();
    const hash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:MANUS_BYTE_INTEGRITY_ONLY:${recordId}:${documentId}:${match.recomputedArtifactHash}`).digest("hex");
    const auditId = await appendForensicEvent({ action: "MANUS_BYTE_INTEGRITY_ONLY", entityType: "vault_document", entityId: documentId,
      hash, previousHash, performedBy: 1, details: { actor: "Manus owner-assisted diagnostic", sourceLedgerRecordId: recordId,
        status: "stored-vault-and-original-ledger-hashes-match-fresh-bytes", contentReviewed: false, engineeringValidated: false, externalAction: false } });
    const receiptId = await appendLedgerEntry({ eventType: "verification", relatedDocumentId: documentId, createdBy: 1,
      description: `${marker} ${documentId}, source Ledger record ${recordId}. Fresh SHA-256 matches the stored Vault digest and source event proof hash. Actor: Manus owner-assisted diagnostic; not Archimedes review or content/technical/legal/flight/patent validation. Forensic event ${auditId}.`,
      proofHash: match.recomputedArtifactHash });
    console.log(JSON.stringify({ recordId, documentId, receiptId, status: "byte-integrity-only-receipt-recorded" }));
  }
}
main().then(() => process.exit(0)).catch(error => { console.error(error instanceof Error ? error.message : "Integrity audit failed"); process.exit(1); });
