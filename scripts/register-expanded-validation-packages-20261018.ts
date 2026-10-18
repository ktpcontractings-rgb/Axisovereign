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
type PackageBuild = { packageId: string; kind: 'experimental-pqc-v2' | 'lattice-materials-v2'; archivePath: string; archiveSha256: string; manifestSha256: string; reportSha256: string; registerRecordCount: number };
const packageSpec: Record<PackageBuild['kind'], { archiveName: string; line: 'cryptographic' | 'lattice'; reviewers: string[]; gapFile: string }> = {
  'experimental-pqc-v2': { archiveName: 'axi-experimental-pqc-validation-v2.zip', line: 'cryptographic', reviewers: ['archimedes'], gapFile: 'expanded-validation-gaps.json' },
  'lattice-materials-v2': { archiveName: 'axi-lattice-materials-evidence-v2.zip', line: 'lattice', reviewers: ['lattice-engineer', 'archimedes'], gapFile: 'expanded-qualification-gaps.json' },
};
async function main() {
  const db = await getDb(), owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!db || !owner || owner.role !== 'admin') throw Error('Owner-admin database required.');
  const session = (await db.select({ id: boardroomSessions.id }).from(boardroomSessions).where(and(eq(boardroomSessions.userId, owner.id), eq(boardroomSessions.isActive, true))).orderBy(desc(boardroomSessions.updatedAt)).limit(1))[0];
  if (!session) throw Error('Active owner conversation required; no package registration performed.');
  const roster = await db.select({ slug: agents.slug, status: agents.status }).from(agents).where(inArray(agents.slug, ['archimedes', 'lattice-engineer', 'research-retrieval-agent']));
  if (roster.length !== 3 || roster.some(row => row.status !== 'active')) throw Error('Required reviewers/Rocky must be active.');
  const builds = (JSON.parse(await readFile(`${root}/expanded-v2-package-build-receipt.json`, 'utf8')) as { packages: PackageBuild[] }).packages;
  if (builds.length !== 2 || new Set(builds.map(build => build.kind)).size !== 2) throw Error('Exactly two distinct v2 packages required.');
  const receipts = [];
  for (const build of builds) {
    const spec = packageSpec[build.kind];
    const folder = `${root}/${build.kind}`;
    const reportBytes = await readFile(`${folder}/README.md`), archiveBytes = await readFile(`${root}/${spec.archiveName}`), manifestBytes = await readFile(`${folder}/manifest.json`);
    if (sha(reportBytes) !== build.reportSha256 || sha(archiveBytes) !== build.archiveSha256 || sha(manifestBytes) !== build.manifestSha256) throw Error('Expanded package digest mismatch.');
    const manifest = JSON.parse(manifestBytes.toString());
    if (manifest.packageId !== build.packageId || manifest.ownerId !== owner.id || manifest.version !== '2.0.0' || manifest.classification !== 'internal-only' || manifest.sourceBodiesIncluded || manifest.sourceArtifactBytesRetrieved || manifest.externalReleaseAuthorized) throw Error('Expanded package boundary violation.');
    const sourceRef = `expanded-validation-package:${build.packageId}:${build.archiveSha256}`;
    const documents: Array<{ id: number; role: string; sha256: string; name: string }> = [];
    for (const file of [{ role: 'expanded_review_report', name: `${build.packageId}-expanded-review-packet.md`, bytes: reportBytes, mime: 'text/markdown' }, { role: 'expanded_metadata_bundle', name: spec.archiveName, bytes: archiveBytes, mime: 'application/zip' }]) {
      if (!file.bytes.length || file.bytes.length > 12 * 1024 * 1024) throw Error('Package registration size limit exceeded.');
      const digest = sha(file.bytes), marker = `${sourceRef}:${file.role}`;
      const existing = (await db.select({ id: vaultDocuments.id, sha256: vaultDocuments.sha256Hash }).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy, owner.id), eq(vaultDocuments.sourceRef, marker))).limit(1))[0];
      let id: number;
      if (existing) { if (existing.sha256 !== digest) throw Error('Existing expanded package hash conflict.'); id = existing.id; }
      else { const stored = await storagePut(`${owner.id}-internal-validation-packages/${build.packageId}/${digest}/${file.name}`, file.bytes, file.mime); id = Number((await db.insert(vaultDocuments).values({ fileName: file.name, fileType: file.mime, fileSizeBytes: file.bytes.length, sha256Hash: digest, storageKey: stored.key, storageUrl: stored.url, uploadedBy: owner.id, classification: 'internal', status: 'pending', objectAvailability: 'managed', sourceRef: marker, metadata: { isPublic: false, packageId: build.packageId, version: '2.0.0', role: file.role, priorPackage: manifest.previousPackage, manifestSha256: build.manifestSha256, historicalSourceBodiesIncluded: false, historicalArtifactBytesRetrieved: false, externalRelease: false } }))[0].insertId); }
      const verified = await reviewOwnedVaultArtifact({ ownerId: owner.id, sessionId: session.id, agentSlug: 'research-retrieval-agent', documentId: id });
      if (verified.byteIntegrity !== 'match' || verified.computedSha256 !== digest) throw Error('Audited expanded package hash check failed.');
      if (await getOwnedVaultDocument(id, 2147483647)) throw Error('Cross-owner expanded package isolation failed.');
      documents.push({ id, role: file.role, sha256: digest, name: file.name });
    }
    const outcome = await db.transaction(async tx => {
      const registerIds: number[] = [];
      for (const document of documents) {
        const sourceKey = `vault_document:${document.id}`;
        const current = (await tx.select({ id: masterEvidenceRegister.id }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, owner.id), eq(masterEvidenceRegister.registerVersion, MASTER_EVIDENCE_REGISTER_VERSION), eq(masterEvidenceRegister.sourceKey, sourceKey))).limit(1))[0];
        if (current) { registerIds.push(current.id); continue; }
        const entry = { ownerId: owner.id, registerVersion: MASTER_EVIDENCE_REGISTER_VERSION, sourceKind: 'vault_document', sourceId: document.id, sourceKey, artifactResolution: 'managed_bytes_available' as const, title: document.name, sourceFamily: 'vault_document', productLine: spec.line, productTrack: spec.line, recordStatus: 'pending_review' as const, evidenceLabel: 'byte_integrity_verified_claim_unvalidated' as const, artifactVaultDocumentId: document.id, sha256Hash: document.sha256, sourceRef, classification: 'internal', notes: `Expanded historical-coverage package ${build.packageId}. Rocky reverified only this generated package file. Its ${build.registerRecordCount} routed historical/current register records remain metadata/provenance entries; package generation did not retrieve their source bodies or underlying artifacts. No qualification, release, or approval.`, createdBy: owner.id };
        registerIds.push(Number((await tx.insert(masterEvidenceRegister).values({ ...entry, entryHash: sha(JSON.stringify(entry)) }))[0].insertId));
      }
      const handoffs = [];
      for (const recipient of spec.reviewers) {
        const marker = `${sourceRef}:review:${recipient}`;
        const old = (await tx.select({ id: agentCollaborationHandoffs.id, status: agentCollaborationHandoffs.status, hash: agentCollaborationHandoffs.handoffHash }).from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, marker))).limit(1))[0];
        if (old) { handoffs.push({ recipient, ...old }); continue; }
        const packet = JSON.stringify({ packageId: build.packageId, version: '2.0.0', archiveSha256: build.archiveSha256, manifestSha256: build.manifestSha256, reviewReportVaultId: documents.find(document => document.role === 'expanded_review_report')!.id, sourceRecordCount: build.registerRecordCount, scope: 'Expanded historical register metadata only', requestedAction: build.kind === 'experimental-pqc-v2' ? 'Review record routing and claim-to-artifact states before any PQC validation conclusion. Verify any selected source through the owner-scoped audited Vault path; do not treat stored historical hashes as fresh byte checks.' : recipient === 'lattice-engineer' ? 'Review routed historical lattice/materials claims, original IDs/dates and artifact states; identify concrete source/geometry/material/test links that must be resolved before qualification.' : 'Review provenance classification and historical digest/reference states; do not infer technical acceptance or source-byte recovery.', actualAcknowledgmentRecorded: false, approvalGranted: false, externalRelease: false });
        const handoffHash = sha(packet);
        const id = Number((await tx.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id, fromAgentSlug: 'research-retrieval-agent', toAgentSlug: recipient, collaborationType: 'handoff', objective: `Independent internal review of expanded ${build.packageId}; no qualification or release.`, packet, status: 'proposed', handoffHash, sourceRef: marker }))[0].insertId);
        handoffs.push({ id, recipient, status: 'proposed', hash: handoffHash });
      }
      const notice = (await tx.select({ id: boardroomMessages.id }).from(boardroomMessages).where(and(eq(boardroomMessages.userId, owner.id), eq(boardroomMessages.sourceRef, sourceRef))).limit(1))[0];
      if (notice) return { registerIds, handoffs, messageId: notice.id, reusedNotice: true };
      const bundle = documents.find(document => document.role === 'expanded_metadata_bundle')!;
      const messageId = Number((await tx.insert(boardroomMessages).values({ sessionId: session.id, userId: owner.id, role: 'system', agentId: null, sourceRef, content: `[Internal expanded package registration — tool result, not agent speech] ${build.packageId} v2.0 is privately available as report Vault ${documents[0].id} and bundle Vault ${bundle.id}. Bundle SHA-256 ${build.archiveSha256}; manifest SHA-256 ${build.manifestSha256}; Rocky rehashed these generated package bytes. It indexes ${build.registerRecordCount} ${build.kind === 'experimental-pqc-v2' ? 'cryptographic' : 'lattice/materials'}-routed records with original IDs, dates, metadata, and link states. Source bodies and underlying artifact bytes were not retrieved by package generation. Proposed review requests: ${handoffs.map(h => `${h.id} to @${h.recipient}`).join(', ')}. No acknowledgment, qualification, legal approval, external release, source execution, fabrication, mission change, or sprint change is recorded.` }))[0].insertId);
      const ledgerId = Number((await tx.insert(truthLedgerEntries).values({ eventType: 'custom', createdBy: owner.id, relatedDocumentId: documents[0].id, proofHash: build.archiveSha256, description: `Expanded internal evidence package ${build.packageId} registered. Generated package bytes verified; historical source bodies/artifacts not re-retrieved; no qualification or release.` }))[0].insertId);
      const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
      const details = { ownerId: owner.id, sessionId: session.id, sourceRef, documents, registerIds, handoffs, messageId, ledgerId, archiveSha256: build.archiveSha256, manifestSha256: build.manifestSha256, historicalSourceBodiesIncluded: false, historicalArtifactBytesRetrieved: false, actualAcknowledgmentRecorded: false, externalRelease: false };
      const forensicId = Number((await tx.insert(forensicEvents).values({ action: 'EXPANDED_HISTORICAL_VALIDATION_PACKAGE_REGISTERED', entityType: 'vault_document', entityId: documents[0].id, performedBy: owner.id, previousHash, hash: sha(JSON.stringify({ previousHash: previousHash ?? null, details })), details }))[0].insertId);
      return { registerIds, handoffs, messageId, ledgerId, forensicId, reusedNotice: false };
    });
    receipts.push({ ...build, ownerId: owner.id, sessionId: session.id, docs: documents, ...outcome, generatedPackageByteHashVerified: true, sourceBodiesIncluded: false, sourceArtifactBytesRetrieved: false, crossOwnerDenied: true, externalRelease: false });
  }
  const path = `${root}/expanded-v2-managed-registration-receipt.json`; await writeFile(path, JSON.stringify({ registeredAtUtc: new Date().toISOString(), packages: receipts }, null, 2) + '\n'); console.log(JSON.stringify({ path, receipts }));
}
main().then(() => process.exit(0)).catch(error => { console.error(error.message); process.exit(1); });
