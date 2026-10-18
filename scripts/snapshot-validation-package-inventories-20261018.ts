import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getDb, getUserByOpenId, listMasterEvidenceRegister, MASTER_EVIDENCE_REGISTER_VERSION } from '../server/db';
import { ENV } from '../server/_core/env';
import { and, eq } from 'drizzle-orm';
import { vaultDocuments } from '../drizzle/schema';

const root = '/home/ubuntu/exports/axi-validation-packages-2026-10-18';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
async function main() {
  const db = await getDb(), owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!db || !owner || owner.role !== 'admin') throw Error('Owner-scoped evidence database required.');
  const rows = await listMasterEvidenceRegister(owner.id, { registerVersion: MASTER_EVIDENCE_REGISTER_VERSION });
  if (rows.length > 5000) throw Error('Register snapshot exceeds bounded inventory budget.');
  const documents = await db.select({ id: vaultDocuments.id, classification: vaultDocuments.classification, availability: vaultDocuments.objectAvailability, status: vaultDocuments.status })
    .from(vaultDocuments).where(eq(vaultDocuments.uploadedBy, owner.id));
  const byId = new Map(documents.map(document => [document.id, document]));
  const createdAtUtc = new Date().toISOString();
  const results = [];
  for (const kind of ['experimental-pqc-v1', 'lattice-materials-v1'] as const) {
    const wanted = kind === 'experimental-pqc-v1' ? ['cryptographic'] : ['lattice', 'materials'];
    const candidates = rows.filter(row => wanted.includes(row.productLine));
    // Product-line tags are routing hints, not reviewed domain acceptance. Physical files stay out of PQC.
    const physical = /(?:\.stl\b|\.step\b|\.stp\b|\.gcode\b|gyroid|tungsten|lpbf|geometry|manufactur|amil|qrls|ipdl)/i;
    const eligible = candidates.filter(row => row.classification !== 'restricted' && row.recordStatus !== 'withdrawn' && !(kind === 'experimental-pqc-v1' && physical.test(row.title)));
    const records = eligible.map(row => {
      const document = row.artifactVaultDocumentId ? byId.get(row.artifactVaultDocumentId) : undefined;
      return { registerRecordId: row.id, sourceKey: row.sourceKey, sourceKind: row.sourceKind, sourceId: row.sourceId,
        sourceFamily: row.sourceFamily, productLine: row.productLine, title: row.title, recordStatus: row.recordStatus,
        evidenceLabel: row.evidenceLabel, artifactVaultDocumentId: row.artifactVaultDocumentId, classification: row.classification,
        recordedArtifactSha256: row.sha256Hash, recordedEntryHash: row.entryHash,
        managedAvailabilityAtSnapshot: document?.availability ?? null, vaultStatusAtSnapshot: document?.status ?? null,
        sourceBytesIncluded: false, currentArtifactByteHashRecomputed: false };
    });
    const body = { packageKind: kind, version: '1.0.0', createdAtUtc, ownerId: owner.id, registerVersion: MASTER_EVIDENCE_REGISTER_VERSION,
      inventoryScope: 'Owner-scoped current register metadata only; not an exhaustive historical artifact inventory.',
      routingBasis: 'Current productLine classification; filename classification is not domain or technical acceptance.',
      includedProductLines: wanted, candidateCount: candidates.length, recordCount: records.length,
      omittedCount: candidates.length - records.length, originalBytesRetrieved: false, artifactsExecuted: false,
      historicalIntegrityClaimsRevalidated: false, externalRelease: false, records };
    const bytes = JSON.stringify(body, null, 2) + '\n';
    await writeFile(`${root}/${kind}/register-inventory.json`, bytes);
    results.push({ kind, count: records.length, sha256: hash(bytes), omitted: candidates.length - records.length });
  }
  console.log(JSON.stringify({ ownerId: owner.id, registerTotalAtSnapshot: rows.length, createdAtUtc, results }));
}
main().then(() => process.exit(0)).catch(error => { console.error(error.message); process.exit(1); });
