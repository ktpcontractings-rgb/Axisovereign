import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { and, desc, eq } from 'drizzle-orm';
import { getDb, getOwnedSession } from '../server/db';
import { storagePut } from '../server/storage';
import { reviewOwnedVaultArtifact } from '../server/rockyArtifactReview';
import { vaultDocuments, researchSprints, agentCollaborationHandoffs, boardroomMessages, truthLedgerEntries, forensicEvents } from '../drizzle/schema';

const root = '/home/ubuntu/exports/recovered-original-source-2026-10-13';
const hash = (b: Buffer | string) => createHash('sha256').update(b).digest('hex');
const ownerId = 1;
const sessionId = 300001;
const marker = 'source-backup-discovery:20261013:9bd203e0af07bf5c16822b32a2a4bccaa3c701ab7b76fac7666bc85e14a40d65';

async function main() {
  const db = await getDb();
  const session = await getOwnedSession(sessionId, ownerId);
  if (!db || !session?.isActive) throw new Error('Active owner consultation unavailable; no registration performed.');
  const files = [
    { path: `${root}/source-evidence/server/artifactGeneration.ts`, name: 'recovered-artifactGeneration-2026-08-25.ts', mime: 'text/plain', kind: 'complete-archive-member-source' },
    { path: `${root}/recovered-source-findings.md`, name: 'recovered-source-findings-2026-10-13.md', mime: 'text/markdown', kind: 'current-static-source-review' },
  ];
  const contents = await Promise.all(files.map(async f => ({ ...f, bytes: await readFile(f.path) })));
  if (hash(contents[0].bytes) !== '24471cda2560e11ce65cfa2af1371b0cb136e527a9a198d0c74dcf1c57d5b9d6') throw new Error('Recovered generator changed before registration.');
  for (const f of contents) if (f.bytes.length < 1 || f.bytes.length > 5 * 1024 * 1024) throw new Error('Source packet size out of bounds.');
  const sprintBefore = (await db.select({ id: researchSprints.id, state: researchSprints.reviewState }).from(researchSprints)
    .where(and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, ownerId))).limit(1))[0];
  if (!sprintBefore) throw new Error('Owner sprint unavailable.');
  const reviewRequests: Array<{ id: number; recipient: string; status: string; hash: string | null }> = [];
  for (const id of [2520001, 2520002]) {
    const h = (await db.select({ id: agentCollaborationHandoffs.id, recipient: agentCollaborationHandoffs.toAgentSlug, status: agentCollaborationHandoffs.status, hash: agentCollaborationHandoffs.handoffHash })
      .from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.id, id), eq(agentCollaborationHandoffs.ownerId, ownerId), eq(agentCollaborationHandoffs.sessionId, sessionId))).limit(1))[0];
    if (h) reviewRequests.push(h);
  }
  const docs: Array<{ vaultId: number; fileName: string; sha256: string; bytes: number; reused: boolean }> = [];
  for (const f of contents) {
    const digest = hash(f.bytes), ref = `${marker}:${digest}`;
    const old = (await db.select({ id: vaultDocuments.id, sha256: vaultDocuments.sha256Hash }).from(vaultDocuments)
      .where(and(eq(vaultDocuments.uploadedBy, ownerId), eq(vaultDocuments.sourceRef, ref))).limit(1))[0];
    if (old) {
      if (old.sha256 !== digest) throw new Error('Existing source record does not match registered digest.');
      docs.push({ vaultId: old.id, fileName: f.name, sha256: digest, bytes: f.bytes.length, reused: true });
      continue;
    }
    const stored = await storagePut(`${ownerId}-internal-source-recovery/${digest}/${f.name}`, f.bytes, f.mime);
    const r = await db.insert(vaultDocuments).values({
      fileName: f.name, fileType: f.mime, fileSizeBytes: f.bytes.length, sha256Hash: digest,
      storageKey: stored.key, storageUrl: stored.url, classification: 'internal', status: 'pending',
      objectAvailability: 'managed', uploadedBy: ownerId, sourceRef: ref,
      metadata: { isPublic: false, recoveryKind: f.kind, sourceShareUrl: 'https://manus.im/share/yJAwmhmFY4Qo2HPVGc9cS2',
        originalArchiveFileName: 'axi-sovereign-sanitized-source-2026-08-25.tar.gz', archiveSha256: '9bd203e0af07bf5c16822b32a2a4bccaa3c701ab7b76fac7666bc85e14a40d65',
        archiveMember: f.kind === 'complete-archive-member-source' ? 'sovereign_sanitized/server/artifactGeneration.ts' : null,
        sourceVaultId: 2730001, sprintId: 240001, linkedReviewRequestIds: reviewRequests.map(h => h.id),
        historicalSessionId: 60089, historicalMessageIds: [640830, 640834], originalSessionId: 20, originalMessageIds: [9787, 9791],
        controllingGeneratorRecovered: false, recoveredModuleExecuted: false, geometryRepair: false, externalRelease: false },
    });
    docs.push({ vaultId: Number(r[0].insertId), fileName: f.name, sha256: digest, bytes: f.bytes.length, reused: false });
  }
  const checks: Array<{ vaultId: number; byteIntegrity: string; computedSha256: string; extractionStatus: string }> = [];
  for (const d of docs) {
    const result = await reviewOwnedVaultArtifact({ ownerId, sessionId, agentSlug: 'research-retrieval-agent', documentId: d.vaultId });
    if (result.byteIntegrity !== 'match' || result.computedSha256 !== d.sha256) throw new Error('Managed evidence digest mismatch.');
    checks.push({ vaultId: d.vaultId, byteIntegrity: result.byteIntegrity, computedSha256: result.computedSha256, extractionStatus: result.content.extractionStatus });
  }
  const oldNotice = (await db.select({ id: boardroomMessages.id }).from(boardroomMessages)
    .where(and(eq(boardroomMessages.sessionId, sessionId), eq(boardroomMessages.userId, ownerId), eq(boardroomMessages.sourceRef, marker))).limit(1))[0];
  let registration: Record<string, unknown> = { reusedNoticeId: oldNotice?.id ?? null };
  if (!oldNotice) registration = await db.transaction(async tx => {
    const content = `[Internal source-recovery tool execution — not agent speech] The owner's shared original recovery session supplied both historical backups; actual downloaded source archive and Git bundle hashes match the original manifest. Complete generator source is now private managed Vault ${docs[0].vaultId}; findings Vault ${docs[1].vaultId}; Rocky retrieved both and recomputed matching SHA-256. @lattice-engineer and @archimedes: supporting evidence for existing source-baseline requests ${reviewRequests.map(h => h.id).join('/')} is now available. Static inspection: generateLatticeSTL returns ASCII grid patches, ignores wallThickness, and has no gyroid equation. Its raw SHA-1 equals the earlier Vercel generator file identifier, and complete bytes match all three inspected local-history commits. As written it is not the direct producer of the previously inspected binary 6,480-triangle STL in Vault 2730001. The task/demo route also imports differently named, unresolved generator functions. Original Weathered Snow generating revision remains unlocated. Use these findings to narrow source recovery; do not repeat ZIP verification or mark this snapshot as the controlling generator. Historical module was not executed or merged. No agent review response, acknowledgment, mesh repair, external release or sprint-state change is recorded by this notice.`;
    const m = await tx.insert(boardroomMessages).values({ sessionId, userId: ownerId, agentId: null, role: 'system', sourceRef: marker, content });
    const messageId = Number(m[0].insertId);
    const l = await tx.insert(truthLedgerEntries).values({ eventType: 'custom', description: `Original recovery source backup retrieved; manifest hash matches; complete generator Vault ${docs[0].vaultId} and current static findings Vault ${docs[1].vaultId}, both Rocky byte-reverified. Source candidate not direct binary-STL producer. Supporting evidence only for existing review requests; no review acknowledgment or sprint completion.`, proofHash: docs[1].sha256, relatedDocumentId: docs[1].vaultId, createdBy: ownerId });
    const ledgerId = Number(l[0].insertId);
    const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
    const details = { sourceRef: marker, ownerId, sessionId, documents: docs, byteChecks: checks, linkedReviewRequests: reviewRequests, messageId, ledgerId, sprintBefore,
      sprintStatusChanged: false, reviewerAcknowledgmentRecorded: false, sourceModuleExecuted: false, sourceCodeMerged: false, geometryChanged: false, externalRelease: false };
    const a = await tx.insert(forensicEvents).values({ action: 'historical_source_backup_recovered', entityType: 'vault_document', entityId: docs[1].vaultId,
      hash: hash(JSON.stringify({ previousHash: previousHash ?? null, details })), previousHash, performedBy: ownerId, details });
    return { messageId, ledgerId, auditEventId: Number(a[0].insertId) };
  });
  const sprintAfter = (await db.select({ id: researchSprints.id, state: researchSprints.reviewState }).from(researchSprints)
    .where(and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, ownerId))).limit(1))[0];
  if (sprintAfter?.state !== sprintBefore.state) throw new Error('Sprint state changed concurrently; inspect before describing completion.');
  const receipt = { registeredAtUtc: new Date().toISOString(), ownerId, sessionId, documents: docs, byteChecks: checks, linkedReviewRequestsAtRegistration: reviewRequests,
    ...registration, sprintBefore, sprintAfter, sprintStatusChanged: false, reviewerAcknowledgmentRecorded: false, sourceModuleExecuted: false, sourceCodeMerged: false, externalRelease: false };
  await writeFile(`${root}/managed-registration-receipt.json`, JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt));
}
main().then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); });
