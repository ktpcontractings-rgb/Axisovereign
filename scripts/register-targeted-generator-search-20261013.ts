import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { and, desc, eq } from 'drizzle-orm';
import { getDb, getOwnedSession } from '../server/db';
import { storagePut } from '../server/storage';
import { reviewOwnedVaultArtifact } from '../server/rockyArtifactReview';
import { vaultDocuments, researchSprints, agentCollaborationHandoffs, boardroomMessages, truthLedgerEntries, forensicEvents, ledgerAccessAudit } from '../drizzle/schema';

const root = '/home/ubuntu/exports/original-generator-targeted-search-2026-10-13';
const ownerId = 1, sessionId = 300001;
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');

async function main() {
  const db = await getDb(), session = await getOwnedSession(sessionId, ownerId);
  if (!db || !session?.isActive) throw Error('Active owner consultation required; no registration performed.');
  const bytes = await readFile(`${root}/original-generator-targeted-search.md`);
  if (bytes.length < 1000 || bytes.length > 1024 * 1024) throw Error('Report bounds exceeded.');
  const digest = sha(bytes), marker = `targeted-original-generator-search:20261013:${digest}`;
  const sprintState = async () => (await db.select({ id: researchSprints.id, state: researchSprints.reviewState })
    .from(researchSprints).where(and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, ownerId))).limit(1))[0];
  const before = await sprintState();
  if (!before) throw Error('Owned sprint unavailable.');
  const reviews: Array<{ id: number; recipient: string; status: string; hash: string | null }> = [];
  for (const id of [2520001, 2520002]) {
    const row = (await db.select({ id: agentCollaborationHandoffs.id, recipient: agentCollaborationHandoffs.toAgentSlug,
      status: agentCollaborationHandoffs.status, hash: agentCollaborationHandoffs.handoffHash })
      .from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.id, id),
        eq(agentCollaborationHandoffs.ownerId, ownerId), eq(agentCollaborationHandoffs.sessionId, sessionId))).limit(1))[0];
    if (row) reviews.push(row);
  }
  const filename = 'original-generator-targeted-search-2026-10-13.md';
  const oldDoc = (await db.select({ id: vaultDocuments.id, hash: vaultDocuments.sha256Hash }).from(vaultDocuments)
    .where(and(eq(vaultDocuments.uploadedBy, ownerId), eq(vaultDocuments.sourceRef, marker))).limit(1))[0];
  let vaultId: number;
  if (oldDoc) {
    if (oldDoc.hash !== digest) throw Error('Existing report digest mismatch.');
    vaultId = oldDoc.id;
  } else {
    const stored = await storagePut(`${ownerId}-internal-source-recovery/${digest}/${filename}`, bytes, 'text/markdown');
    const result = await db.insert(vaultDocuments).values({ fileName: filename, fileType: 'text/markdown', fileSizeBytes: bytes.length,
      sha256Hash: digest, storageKey: stored.key, storageUrl: stored.url, uploadedBy: ownerId, classification: 'internal',
      status: 'pending', objectAvailability: 'managed', sourceRef: marker, metadata: { isPublic: false,
        recoveryKind: 'targeted-source-search-findings', sprintId: 240001, sourceVaultId: 2730001,
        linkedReviewRequestIds: reviews.map(r => r.id), originalProject: 'weathered-snow-97238238', originalSessionId: 20,
        originalMessageIds: [9787, 9791], sourceGeneratorRecovered: false, parameterManifestRecovered: false,
        originalGenerationReceiptRecovered: false, earliestIngestLedgerId: 210001, earliestIngestVaultId: 120001,
        sourceExecuted: false, geometryChanged: false, externalRelease: false } });
    vaultId = Number(result[0].insertId);
  }
  const verified = await reviewOwnedVaultArtifact({ ownerId, sessionId, agentSlug: 'research-retrieval-agent', documentId: vaultId });
  if (verified.byteIntegrity !== 'match' || verified.computedSha256 !== digest) throw Error('Managed report byte verification failed.');
  const notice = (await db.select({ id: boardroomMessages.id }).from(boardroomMessages)
    .where(and(eq(boardroomMessages.sessionId, sessionId), eq(boardroomMessages.userId, ownerId), eq(boardroomMessages.sourceRef, marker))).limit(1))[0];
  let records: Record<string, unknown> = { reusedNoticeId: notice?.id ?? null };
  if (!notice) records = await db.transaction(async tx => {
    const content = `[Internal targeted source-search tool result — not agent speech] @lattice-engineer @archimedes: Search findings are available as private managed Vault ${vaultId}, Rocky byte-reverified; SHA-256 ${digest}. Supporting follow-up to source-baseline requests ${reviews.map(r => r.id).join('/')} only; no review acknowledgment is being recorded. Original generator revision and invocation parameter manifest remain unlocated. Located earliest matching current ingest: Ledger 210001, Vault 120001, 2026-09-03 17:40:37 UTC, STL hash 5c0d2f6ed6746e8a9f0842ff33a372336ca6d9b8e316326a16c843a6f299dec1. This is clean-recovery ingest continuity, not an August generation receipt. Targeted preserved Butterfly hash/forensic/task searches returned no original binding receipt. Original document 673 is a prose generation request; document 674 / recovered Vault 3150002 retains unresolved cell/strut/process placeholders. Source-history signature scan found no original implementation in 564 eligible unique blobs. A secondary SIGMA deployment exposes a React/Vite interface, not a matching backend generator in its visible source tree; file content was truncated. Weathered Snow project is not returned by the configured project search. Next source target: original backend tool dispatcher/generator and invocation/export log around filename-suffix time 2026-08-05 04:12:30.830 UTC, retaining distinct later message timestamps. Do not repeat ZIP/STL verification or silently promote prose parameters to an approved source manifest. No historical source executed, geometry repaired, new agent acknowledgment, external release, publication or sprint-state change.`;
    const m = await tx.insert(boardroomMessages).values({ sessionId, userId: ownerId, role: 'system', agentId: null, content, sourceRef: marker });
    const messageId = Number(m[0].insertId);
    const a = await tx.insert(ledgerAccessAudit).values({ requestId: randomUUID(), userId: ownerId, conversationId: sessionId,
      agentSlug: 'research-retrieval-agent', operation: 'research.source.targeted_search.register', decision: 'allowed',
      reasonCode: 'owner_scoped_source_search_results_registered', retrievedCount: 1, latencyMs: 0 });
    const l = await tx.insert(truthLedgerEntries).values({ eventType: 'custom', createdBy: ownerId, relatedDocumentId: vaultId,
      proofHash: digest, description: `Targeted original-generator search findings registered as Vault ${vaultId}. Earliest matching STL ingest Ledger 210001 located; original source revision/parameter manifest/generation receipt remain unlocated. No geometry rereview, engineering acknowledgment, release or sprint closure.` });
    const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
    const details = { ownerId, sessionId, sourceRef: marker, vaultId, reportSha256: digest, messageId,
      accessAuditId: Number(a[0].insertId), ledgerId: Number(l[0].insertId), linkedReviewRequests: reviews, sprintBefore: before,
      sourceExecuted: false, geometryChanged: false, reviewerAcknowledgmentRecorded: false, externalRelease: false };
    const f = await tx.insert(forensicEvents).values({ action: 'targeted_original_generator_search_registered', entityType: 'vault_document',
      entityId: vaultId, performedBy: ownerId, previousHash, hash: sha(JSON.stringify({ previousHash: previousHash ?? null, details })), details });
    return { messageId, accessAuditId: Number(a[0].insertId), ledgerId: Number(l[0].insertId), forensicEventId: Number(f[0].insertId) };
  });
  const after = await sprintState();
  if (after?.state !== before.state) throw Error('Concurrent sprint-state change; inspect before describing outcome.');
  const receipt = { registeredAtUtc: new Date().toISOString(), ownerId, sessionId, vaultId, fileName: filename,
    reportSha256: digest, bytes: bytes.length, byteVerification: { integrity: verified.byteIntegrity, computedSha256: verified.computedSha256 },
    linkedReviewRequestsAtRegistration: reviews, ...records, sprintBefore: before, sprintAfter: after,
    sprintStatusChanged: false, sourceExecuted: false, stlOrZipReread: false, geometryChanged: false,
    reviewerAcknowledgmentRecorded: false, externalRelease: false };
  const path = `${root}/managed-registration-receipt.json`;
  await writeFile(path, JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify({ path, ...receipt }));
}
main().then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); });
