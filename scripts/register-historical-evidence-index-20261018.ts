import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { and, count, desc, eq } from 'drizzle-orm';
import { getDb, getUserByOpenId, getHistoricalMasterEvidenceCoverage, getOwnedVaultDocument } from '../server/db';
import { ENV } from '../server/_core/env';
import { storagePut } from '../server/storage';
import { reviewOwnedVaultArtifact } from '../server/rockyArtifactReview';
import { boardroomMessages, boardroomSessions, forensicEvents, historicalImportRecords, historicalTruthTaxLedger, historicalAgentMemory, ledgerAccessAudit, masterEvidenceRegister, meetingTranscripts, truthLedgerEntries, vaultDocuments } from '../drizzle/schema';

const root = '/home/ubuntu/exports/historical-evidence-index-2026-10-18';
const sha = (value: Buffer | string) => createHash('sha256').update(value).digest('hex');
async function main() {
  const db = await getDb(), owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!db || !owner || owner.role !== 'admin') throw Error('Owner-admin database required.');
  const session = (await db.select({ id: boardroomSessions.id }).from(boardroomSessions).where(and(eq(boardroomSessions.userId, owner.id), eq(boardroomSessions.isActive, true))).orderBy(desc(boardroomSessions.updatedAt)).limit(1))[0];
  if (!session) throw Error('Active owner conversation required.');
  const [coverage, sourceManifest, historicalMemory, historicalMessages, transcripts, truthTax, staging, totalRegister] = await Promise.all([
    getHistoricalMasterEvidenceCoverage(owner.id),
    readFile('/home/ubuntu/hive-cc-recovery/docs/original-restoration/ORIGINAL_NEON_REMAINING_DOMAIN_COUNTS_2026-09-04.json', 'utf8').then(JSON.parse) as Promise<{ source: string; tableCounts: Record<string, number>; interpretation: string }>,
    db.select({ total: count() }).from(historicalAgentMemory).where(eq(historicalAgentMemory.ownerId, owner.id)),
    db.select({ total: count() }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, owner.id), eq(masterEvidenceRegister.registerVersion, 'MER-2026-10-17-v1'), eq(masterEvidenceRegister.sourceFamily, 'historical_boardroom_message'))),
    db.select({ total: count() }).from(meetingTranscripts).where(eq(meetingTranscripts.userId, owner.id)),
    db.select({ total: count() }).from(historicalTruthTaxLedger).where(eq(historicalTruthTaxLedger.userId, owner.id)),
    db.select({ total: count() }).from(historicalImportRecords).where(eq(historicalImportRecords.ownerId, owner.id)),
    db.select({ total: count() }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, owner.id), eq(masterEvidenceRegister.registerVersion, 'MER-2026-10-17-v1'))),
  ]);
  const counts = { historicalAgentMemory: Number(historicalMemory[0]?.total ?? 0), historicalBoardroomMessages: Number(historicalMessages[0]?.total ?? 0), meetingTranscripts: Number(transcripts[0]?.total ?? 0), historicalTruthTax: Number(truthTax[0]?.total ?? 0), historicalStaging: Number(staging[0]?.total ?? 0), registerTotal: Number(totalRegister[0]?.total ?? 0) };
  const countOnly = Object.fromEntries(Object.entries(sourceManifest.tableCounts).filter(([table]) => !['agent_knowledge_entries', 'agent_learning_sources', 'agent_documents', 'forensic_log', 'user_files'].includes(table)));
  const marker = `historical-evidence-index-coverage:20261018:${sha(JSON.stringify({ coverage, counts, countOnly }))}`;
  const report = `# Historical Evidence Index Coverage — 2026-10-18\n\n**Classification:** INTERNAL-ONLY  \n**Status:** Metadata/provenance index complete for restored row-level collections; source-dump count-only collections remain unexpanded.\n\n## Individually indexed restored records\n\n- Historical agent-memory family: ${counts.historicalAgentMemory.toLocaleString()}\n- Historical Boardroom messages: ${counts.historicalBoardroomMessages.toLocaleString()}\n- Historical meeting transcripts: ${counts.meetingTranscripts.toLocaleString()}\n- Historical Truth Tax ledger rows: ${counts.historicalTruthTax.toLocaleString()}\n- Historical staging rows: ${counts.historicalStaging.toLocaleString()}\n- Total individually indexed restored records: ${coverage.records.toLocaleString()}\n- Claim-to-artifact link states: ${coverage.claimArtifactLinks.toLocaleString()}\n- Current MER records after reconciliation: ${counts.registerTotal.toLocaleString()}\n\n## Artifact-resolution states\n\n${Object.entries(coverage.resolutionStates).map(([state, total]) => `- ${state}: ${total.toLocaleString()}`).join('\n')}\n\nThe index stores original IDs, recorded dates, source references, historical hashes, and explicit resolution state. It does not copy message/memory/transcript bodies into the Master Evidence Register. It does not retrieve source artifact bytes, recompute historical digests, infer missing claim-to-artifact links, or grant access to authorization-gated files.\n\n## Source-dump count-only boundary\n\nThe preserved dump manifest (${sourceManifest.source}) reports additional source table counts, but individual rows for the following categories are not restored into the current database and therefore are not individually indexed: ${Object.entries(countOnly).map(([table, total]) => `${table}=${total}`).join(', ')}. These count values establish historical source-dump scope only; they do not establish current content, claim validity, or byte availability.\n\n## Package linkage\n\nExpanded package AXI-PQC-VALIDATION-20261018-v2 records 459 cryptographic-routed metadata entries. Expanded package AXI-LATTICE-MATERIALS-EVIDENCE-20261018-v2 records 1,242 lattice/materials-routed metadata entries. Product-line routing is deterministic keyword discovery only and remains subject to independent review.\n\nNo technical, cryptographic, engineering, legal, manufacturing, licensing, or external-release approval is conveyed.\n`;
  await writeFile(`${root}.md`, report);
  const bytes = Buffer.from(report, 'utf8'), digest = sha(bytes);
  const existing = (await db.select({ id: vaultDocuments.id, hash: vaultDocuments.sha256Hash }).from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy, owner.id), eq(vaultDocuments.sourceRef, marker))).limit(1))[0];
  let vaultId: number;
  if (existing) { if (existing.hash !== digest) throw Error('Existing coverage receipt hash conflict.'); vaultId = existing.id; }
  else { const stored = await storagePut(`${owner.id}-internal-historical-index/${digest}/historical-evidence-index-coverage-2026-10-18.md`, bytes, 'text/markdown'); vaultId = Number((await db.insert(vaultDocuments).values({ fileName: 'historical-evidence-index-coverage-2026-10-18.md', fileType: 'text/markdown', fileSizeBytes: bytes.length, sha256Hash: digest, storageKey: stored.key, storageUrl: stored.url, uploadedBy: owner.id, classification: 'internal', status: 'pending', objectAvailability: 'managed', sourceRef: marker, metadata: { isPublic: false, coverage, counts, countOnly, sourceBodiesCopied: false, sourceArtifactBytesRetrieved: false, externalRelease: false } }))[0].insertId); }
  const verified = await reviewOwnedVaultArtifact({ ownerId: owner.id, sessionId: session.id, agentSlug: 'research-retrieval-agent', documentId: vaultId });
  if (verified.byteIntegrity !== 'match' || verified.computedSha256 !== digest) throw Error('Coverage receipt hash verification failed.');
  if (await getOwnedVaultDocument(vaultId, 2147483647)) throw Error('Cross-owner isolation failed.');
  const existingNotice = (await db.select({ id: boardroomMessages.id }).from(boardroomMessages).where(and(eq(boardroomMessages.userId, owner.id), eq(boardroomMessages.sourceRef, marker))).limit(1))[0];
  let result: Record<string, number | boolean | null> = { reusedNoticeId: existingNotice?.id ?? null };
  if (!existingNotice) result = await db.transaction(async tx => {
    const messageId = Number((await tx.insert(boardroomMessages).values({ sessionId: session.id, userId: owner.id, role: 'system', agentId: null, sourceRef: marker, content: `[Internal historical-evidence-index receipt — tool result, not agent speech] Private Vault ${vaultId} records the owner-scoped metadata index: ${coverage.records} restored row-level records, ${coverage.claimArtifactLinks} claim-to-artifact link states, and ${counts.registerTotal} current MER records. The register contains IDs, dates, hashes, and explicit resolution states; it does not copy source bodies or retrieve/recompute historical artifact bytes. Additional count-only preserved-dump tables remain outside row-level indexing. No claim validation, reviewer acknowledgment, release, mission, or sprint change.` }))[0].insertId);
    const auditId = Number((await tx.insert(ledgerAccessAudit).values({ requestId: randomUUID(), userId: owner.id, conversationId: session.id, agentSlug: 'research-retrieval-agent', operation: 'evidence.historical_index.register', decision: 'allowed', reasonCode: 'owner_scoped_metadata_coverage_registered', retrievedCount: 1, latencyMs: 0 }))[0].insertId);
    const ledgerId = Number((await tx.insert(truthLedgerEntries).values({ eventType: 'custom', createdBy: owner.id, relatedDocumentId: vaultId, proofHash: digest, description: `Historical evidence metadata index coverage receipt registered as Vault ${vaultId}; source bodies/artifact bytes not retrieved.` }))[0].insertId);
    const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
    const details = { ownerId: owner.id, sessionId: session.id, vaultId, reportSha256: digest, coverage, counts, countOnly, messageId, auditId, ledgerId, sourceBodiesCopied: false, sourceArtifactBytesRetrieved: false, historicalDigestRecomputed: false, externalRelease: false };
    const forensicId = Number((await tx.insert(forensicEvents).values({ action: 'HISTORICAL_EVIDENCE_INDEX_COVERAGE_REGISTERED', entityType: 'vault_document', entityId: vaultId, performedBy: owner.id, previousHash, hash: sha(JSON.stringify({ previousHash: previousHash ?? null, details })), details }))[0].insertId);
    return { messageId, auditId, ledgerId, forensicId, reusedNotice: false };
  });
  const receipt = { registeredAtUtc: new Date().toISOString(), vaultId, reportSha256: digest, bytes: bytes.length, byteIntegrity: verified.byteIntegrity, computedSha256: verified.computedSha256, coverage, counts, countOnly, ...result, sourceBodiesCopied: false, sourceArtifactBytesRetrieved: false, externalRelease: false };
  await writeFile(`${root}-registration-receipt.json`, JSON.stringify(receipt, null, 2) + '\n'); console.log(JSON.stringify({ reportPath: `${root}.md`, receiptPath: `${root}-registration-receipt.json`, ...receipt }, null, 2));
}
main().then(() => process.exit(0)).catch(error => { console.error(error.message); process.exit(1); });
