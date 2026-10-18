import { writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { agentCollaborationHandoffs, forensicEvents, truthLedgerEntries } from "../drizzle/schema";
import { ENV } from "../server/_core/env";
import { getDb, getUserByOpenId } from "../server/db";
import { reviewOwnedVaultArtifact } from "../server/rockyArtifactReview";

// Bounded to the distinct source-comparison / package-chain artifacts selected from the V1/V2 review scope.
// Dynamic Root authorization-gated records 90001–90009 are intentionally excluded.
const selectedDocumentIds = [3180001, 3240001, 3810001, 3810002, 3810003, 3810004] as const;

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function derivedContentSummary(content: Awaited<ReturnType<typeof reviewOwnedVaultArtifact>>["content"]) {
  const archive = "archive" in content && content.archive
    ? { entryCount: content.archive.entryCount, reviewedMemberCount: content.archive.reviewedMemberCount, expandedByteSize: content.archive.expandedByteSize, crc32Verified: content.archive.crc32Verified }
    : null;
  const geometry = "geometry" in content && content.geometry
    ? { triangles: content.geometry.triangleCount, vertices: content.geometry.vertexCount, components: content.geometry.connectedComponents, watertight: content.geometry.watertight }
    : null;
  return { extractionStatus: content.extractionStatus, pages: content.pages, page: content.page, archive, geometry };
}

async function main() {
  const db = await getDb();
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!db || !owner || owner.role !== "admin") throw new Error("Owner-admin database context is required.");
  const session = (await db.select({ sessionId: agentCollaborationHandoffs.sessionId })
    .from(agentCollaborationHandoffs)
    .where(and(eq(agentCollaborationHandoffs.id, 3630001), eq(agentCollaborationHandoffs.ownerId, owner.id)))
    .limit(1))[0]?.sessionId;
  if (!session) throw new Error("No active owner-scoped review session is available for Rocky retrieval.");

  const results = [];
  for (const documentId of selectedDocumentIds) {
    const result = await reviewOwnedVaultArtifact({ ownerId: owner.id, sessionId: session, agentSlug: "research-retrieval-agent", documentId, page: 1 });
    if (result.byteIntegrity !== "match") throw new Error(`Integrity mismatch for ${documentId}; batch stopped.`);
    results.push({ documentId: result.documentId, fileName: result.fileName, classification: result.classification, byteSize: result.byteSize, computedSha256: result.computedSha256, storedSha256: result.storedSha256, byteIntegrity: result.byteIntegrity, content: derivedContentSummary(result.content) });
  }

  const receipt = { batch: "ROCKY-PRIORITIZED-RETRIEVAL-20261018-v1", ownerId: owner.id, sessionId: session, selectedDocumentIds, completedAt: new Date().toISOString(), results, rawBytesPersisted: false, excerptsPersisted: false, sourceArtifactExecution: false, technicalApprovalGranted: false, externalReleaseAuthorized: false };
  const receiptHash = sha256(JSON.stringify(receipt));
  const previousHash = (await db.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash ?? null;
  const forensicHash = sha256(JSON.stringify({ previousHash, receiptHash, action: "ROCKY_PRIORITIZED_MANAGED_BYTE_RETRIEVAL" }));
  const ledgerId = Number((await db.insert(truthLedgerEntries).values({ eventType: "custom", createdBy: owner.id, relatedDocumentId: 3180001, proofHash: receiptHash, description: `Rocky bounded managed-byte retrieval batch recorded for ${selectedDocumentIds.length} selected internal artifacts; all returned SHA-256 matches. No raw bytes persisted or released.` }))[0].insertId);
  const forensicId = Number((await db.insert(forensicEvents).values({ action: "ROCKY_PRIORITIZED_MANAGED_BYTE_RETRIEVAL", entityType: "vault_document", entityId: 3180001, performedBy: owner.id, previousHash, hash: forensicHash, details: { receiptHash, ledgerId, selectedDocumentIds, retrievedCount: results.length, allByteIntegrityMatch: true, rawBytesPersisted: false, excerptsPersisted: false, technicalApprovalGranted: false, externalReleaseAuthorized: false } }))[0].insertId);
  const saved = { ...receipt, receiptHash, ledgerId, forensicId, forensicHash };
  await writeFile("/home/ubuntu/exports/rocky-prioritized-retrieval-batch-2026-10-18.json", `${JSON.stringify(saved, null, 2)}\n`);
  console.log(JSON.stringify(saved, null, 2));
}

main().then(() => process.exit(0)).catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : String(error)); process.exit(1); });
