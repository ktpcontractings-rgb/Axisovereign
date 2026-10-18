import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { getDb, getUserByOpenId, getOwnedVaultDocument, MASTER_EVIDENCE_REGISTER_VERSION } from '../server/db';
import { ENV } from '../server/_core/env';
import { storagePut } from '../server/storage';
import { reviewOwnedVaultArtifact } from '../server/rockyArtifactReview';
import { agents, boardroomSessions, vaultDocuments, masterEvidenceRegister, agentCollaborationHandoffs, boardroomMessages, truthLedgerEntries, forensicEvents } from '../drizzle/schema';

const root = '/home/ubuntu/exports/axi-validation-packages-2026-10-18';
const sha = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
type Build = { packageId: string; kind: 'experimental-pqc-v1' | 'lattice-materials-v1'; archiveSha256: string; manifestSha256: string; reportSha256: string; registerRecordCount: number };
async function main() {
  const db = await getDb(), owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!db || !owner || owner.role !== 'admin') throw Error('Owner-admin database required.');
  const session = (await db.select({ id: boardroomSessions.id }).from(boardroomSessions)
    .where(and(eq(boardroomSessions.userId, owner.id), eq(boardroomSessions.isActive, true)))
    .orderBy(desc(boardroomSessions.updatedAt)).limit(1))[0];
  if (!session) throw Error('Active owner conversation required; pairing and permissions will not be changed.');
  const roster = await db.select({ slug: agents.slug, status: agents.status }).from(agents)
    .where(inArray(agents.slug, ['archimedes', 'lattice-engineer', 'research-retrieval-agent']));
  if (roster.length !== 3 || roster.some(agent => agent.status !== 'active')) throw Error('Required original reviewers and Rocky must be active.');
  const builds = (JSON.parse(await readFile(`${root}/package-build-receipt.json`, 'utf8')) as { packages: Build[] }).packages;
  if (builds.length !== 2 || new Set(builds.map(p => p.kind)).size !== 2) throw Error('Exactly two separate package identities required.');
  const receipts = [];
  for (const build of builds) {
    const pqc = build.kind === 'experimental-pqc-v1';
    if (!pqc && build.kind !== 'lattice-materials-v1') throw Error('Invalid package kind.');
    const line = pqc ? 'cryptographic' as const : 'lattice' as const;
    const archiveName = pqc ? 'axi-experimental-pqc-validation-v1.zip' : 'axi-lattice-materials-evidence-v1.zip';
    const reportName = `${build.packageId}-review-packet.md`;
    const reportBytes = await readFile(`${root}/${build.kind}/README.md`), archiveBytes = await readFile(`${root}/${archiveName}`);
    const manifestBytes = await readFile(`${root}/${build.kind}/manifest.json`);
    if (sha(reportBytes) !== build.reportSha256 || sha(archiveBytes) !== build.archiveSha256 || sha(manifestBytes) !== build.manifestSha256)
      throw Error('Package build digest mismatch; no registration.');
    const manifest = JSON.parse(manifestBytes.toString());
    if (manifest.ownerId !== owner.id || manifest.packageId !== build.packageId || manifest.classification !== 'internal-only' || manifest.sourceBytesIncluded || manifest.privateKeysIncluded || manifest.externalReleaseAuthorized)
      throw Error('Package scope/identity violation.');
    const sourceRef = `validation-package:${build.packageId}:${build.archiveSha256}`;
    const docs: Array<{ id: number; name: string; sha256: string; role: string }> = [];
    for (const file of [{ name: reportName, bytes: reportBytes, mime: 'text/markdown', role: 'review_report' }, { name: archiveName, bytes: archiveBytes, mime: 'application/zip', role: 'metadata_bundle' }]) {
      if (!file.bytes.length || file.bytes.length > 1024 * 1024) throw Error('Package registration byte budget exceeded.');
      const digest = sha(file.bytes), marker = `${sourceRef}:${file.role}`;
      const old = (await db.select({ id: vaultDocuments.id, sha256: vaultDocuments.sha256Hash }).from(vaultDocuments)
        .where(and(eq(vaultDocuments.uploadedBy, owner.id), eq(vaultDocuments.sourceRef, marker))).limit(1))[0];
      let id: number;
      if (old) {
        if (old.sha256 !== digest) throw Error('Existing package document hash conflict.');
        id = old.id;
      } else {
        const stored = await storagePut(`${owner.id}-internal-validation-packages/${build.packageId}/${digest}/${file.name}`, file.bytes, file.mime);
        id = Number((await db.insert(vaultDocuments).values({ fileName: file.name, fileType: file.mime, fileSizeBytes: file.bytes.length,
          sha256Hash: digest, uploadedBy: owner.id, storageKey: stored.key, storageUrl: stored.url, classification: 'internal',
          status: 'pending', objectAvailability: 'managed', sourceRef: marker, metadata: { isPublic: false, packageId: build.packageId,
            packageKind: build.kind, packageVersion: '1.0.0', role: file.role, manifestSha256: build.manifestSha256,
            productLine: line, originalArtifactBytesIncluded: false, scientificValidationPerformed: false, externalRelease: false } }))[0].insertId);
      }
      const check = await reviewOwnedVaultArtifact({ ownerId: owner.id, sessionId: session.id, agentSlug: 'research-retrieval-agent', documentId: id });
      if (check.byteIntegrity !== 'match' || check.computedSha256 !== digest) throw Error('Audited package byte verification failed.');
      if (await getOwnedVaultDocument(id, 2147483647)) throw Error('Cross-owner package isolation failed.');
      docs.push({ id, name: file.name, sha256: digest, role: file.role });
    }
    const report = docs.find(doc => doc.role === 'review_report')!;
    const result = await db.transaction(async tx => {
      const registerIds = [];
      for (const doc of docs) {
        const key = `vault_document:${doc.id}`;
        const old = (await tx.select({ id: masterEvidenceRegister.id }).from(masterEvidenceRegister)
          .where(and(eq(masterEvidenceRegister.ownerId, owner.id), eq(masterEvidenceRegister.registerVersion, MASTER_EVIDENCE_REGISTER_VERSION), eq(masterEvidenceRegister.sourceKey, key))).limit(1))[0];
        if (old) { registerIds.push(old.id); continue; }
        const entry = { ownerId: owner.id, registerVersion: MASTER_EVIDENCE_REGISTER_VERSION, sourceKind: 'vault_document', sourceId: doc.id,
          sourceKey: key, title: doc.name, sourceFamily: 'vault_document', productLine: line, productTrack: line,
          recordStatus: 'pending_review' as const, evidenceLabel: 'byte_integrity_verified_claim_unvalidated' as const,
          artifactVaultDocumentId: doc.id, sha256Hash: doc.sha256, sourceRef, classification: 'internal',
          notes: `Package ${build.packageId} version 1.0.0. Fresh package-file bytes hashed through Rocky; underlying source artifacts and scientific claims were not revalidated. ${pqc ? 'Experimental PQC validation gaps; no physical engineering assets.' : 'Geometry, controlling source, material/process and test qualification gaps; no PQC assets.'} Internal-only; no release, legal or technical approval.`, createdBy: owner.id };
        registerIds.push(Number((await tx.insert(masterEvidenceRegister).values({ ...entry, entryHash: sha(JSON.stringify(entry)) }))[0].insertId));
      }
      const handoffs = [];
      for (const recipient of pqc ? ['archimedes'] : ['lattice-engineer', 'archimedes']) {
        const marker = `${sourceRef}:review:${recipient}`;
        const old = (await tx.select({ id: agentCollaborationHandoffs.id, status: agentCollaborationHandoffs.status, hash: agentCollaborationHandoffs.handoffHash }).from(agentCollaborationHandoffs)
          .where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, marker))).limit(1))[0];
        if (old) { handoffs.push({ recipient, ...old }); continue; }
        const packet = JSON.stringify({ packageId: build.packageId, packageVersion: '1.0.0', packageKind: build.kind,
          archiveSha256: build.archiveSha256, manifestSha256: build.manifestSha256, reportVaultId: report.id,
          reportSha256: report.sha256, ownerId: owner.id, sessionId: session.id, recipientSlug: recipient,
          requestedAction: pqc ? 'Review experimental PQC provenance, deterministic sequence claim corrections, HKDF/sampler and LLL/BKZ evidence gaps; record an actual completeness disposition, not a security proof.' : recipient === 'lattice-engineer' ? 'Review geometry/source/material/test evidence gaps and define qualification acceptance criteria without source execution or fabrication.' : 'Reconcile the physical package provenance and referenced historical hashes, separately from engineering qualification.',
          status: 'proposed', actualAcknowledgment: false, engineeringOrCryptographicApproval: false, externalRelease: false });
        const hash = sha(packet);
        const id = Number((await tx.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id,
          fromAgentSlug: 'research-retrieval-agent', toAgentSlug: recipient, collaborationType: 'handoff',
          objective: `Internal independent review of ${build.packageId}; no scientific qualification or release.`, packet, status: 'proposed', handoffHash: hash, sourceRef: marker }))[0].insertId);
        handoffs.push({ id, recipient, status: 'proposed', hash });
      }
      const oldNotice = (await tx.select({ id: boardroomMessages.id }).from(boardroomMessages)
        .where(and(eq(boardroomMessages.userId, owner.id), eq(boardroomMessages.sourceRef, sourceRef))).limit(1))[0];
      if (oldNotice) return { registerIds, handoffs, messageId: oldNotice.id, reusedNotice: true };
      const content = `[Internal package registration — tool result, not agent speech] ${build.packageId} v1.0.0 is available as owner-scoped private Vault report ${report.id} and bundle ${docs.find(doc => doc.role === 'metadata_bundle')!.id}. Package SHA-256 ${build.archiveSha256}; manifest SHA-256 ${build.manifestSha256}. Rocky rehashed these newly generated package-file bytes. Inventory snapshot contains ${build.registerRecordCount} existing register records; underlying source artifacts have not been freshly validated. Review requests ${handoffs.map(h => `${h.id} to @${h.recipient}`).join(', ')} are proposed only, with no actual acknowledgment or scientific/legal approval. The two workstreams remain separate; no raw sources, geometry files, keys, external delivery, licensing, manufacturing, source execution, or sprint/mission status changes.`;
      const messageId = Number((await tx.insert(boardroomMessages).values({ sessionId: session.id, userId: owner.id, role: 'system', agentId: null, content, sourceRef }))[0].insertId);
      const ledgerId = Number((await tx.insert(truthLedgerEntries).values({ eventType: 'custom', createdBy: owner.id, relatedDocumentId: report.id, proofHash: build.archiveSha256,
        description: `Internal review package ${build.packageId} registered; generated bundle hash reverified, underlying scientific evidence not revalidated; no qualification or release.` }))[0].insertId);
      const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
      const details = { ownerId: owner.id, sessionId: session.id, sourceRef, docs, registerIds, handoffs, messageId, ledgerId,
        archiveSha256: build.archiveSha256, manifestSha256: build.manifestSha256, actualAcknowledgment: false, scientificValidation: false, externalRelease: false };
      const forensicId = Number((await tx.insert(forensicEvents).values({ action: 'INTERNAL_VALIDATION_PACKAGE_REGISTERED', entityType: 'vault_document', entityId: report.id,
        performedBy: owner.id, previousHash, hash: sha(JSON.stringify({ previousHash: previousHash ?? null, details })), details }))[0].insertId);
      return { registerIds, handoffs, messageId, ledgerId, forensicId, reusedNotice: false };
    });
    receipts.push({ ...build, ownerId: owner.id, sessionId: session.id, docs, ...result,
      generatedPackageByteHashVerified: true, originalArtifactByteHashRecomputed: false, crossOwnerDenied: true, externalRelease: false });
  }
  const path = `${root}/managed-package-registration-receipt.json`;
  await writeFile(path, JSON.stringify({ registeredAtUtc: new Date().toISOString(), packages: receipts }, null, 2) + '\n');
  console.log(JSON.stringify({ path, receipts }));
}
main().then(() => process.exit(0)).catch(error => { console.error(error.message); process.exit(1); });
