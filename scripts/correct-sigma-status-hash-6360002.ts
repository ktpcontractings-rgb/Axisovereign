import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getDb, getOwnedSession } from '../server/db';
import { boardroomMessages, forensicEvents, truthLedgerEntries, researchSprints } from '../drizzle/schema';
import { and, eq, desc } from 'drizzle-orm';

const path = '/home/ubuntu/exports/sigma-status-hash-discrepancy-2026-10-13.json';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
async function main() {
  const r = JSON.parse(await readFile(path, 'utf8'));
  const block = r.sourceExcerpt.split('**Vault 3420001**')[1]?.split('**Vault 3420002**')[0];
  const reported = block?.match(/[a-f0-9]{40,}/)?.[0];
  const expected = '24471cda2560e11ce65cfa2af1371b0cb136e527a9a198d0c74dcf1c57d5b9d6';
  if (!reported || reported === expected || r.actualComputedHash !== expected || r.storedHash !== expected || r.byteIntegrity !== 'match') throw Error('Verified discrepancy required.');
  const db = await getDb();
  if (!db || !(await getOwnedSession(300001, 1))?.isActive) throw Error('Active owner context required.');
  const original = (await db.select().from(boardroomMessages).where(and(eq(boardroomMessages.id, 6360002), eq(boardroomMessages.sessionId, 300001))).limit(1))[0];
  if (!original || original.agentId !== 1 || !original.content.includes(reported)) throw Error('Original report unresolved.');
  const originalHash = sha(original.content);
  const before = (await db.select({ state: researchSprints.reviewState }).from(researchSprints).where(and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, 1))).limit(1))[0];
  if (!before) throw Error('Owned sprint unresolved.');
  const marker = `status-hash-correction:6360002:3420001:${expected}`;
  const old = (await db.select({ id: boardroomMessages.id }).from(boardroomMessages).where(and(eq(boardroomMessages.sessionId, 300001), eq(boardroomMessages.sourceRef, marker))).limit(1))[0];
  let records: Record<string, unknown> = { messageId: old?.id, reused: Boolean(old) };
  if (!old) records = await db.transaction(async tx => {
    const content = `[Audited integrity correction — system tool result, not agent speech] SIGMA status message 6360002 prints a malformed ${reported.length}-character value for Vault 3420001: ${reported}. Correct SHA-256 from fresh owner-scoped Rocky byte retrieval: ${expected}. Stored and recomputed file-byte hashes match; the source remains 7,291 bytes. This is a summary-text error, not an artifact hash mismatch. Original message 6360002 is preserved. Vault 3420002 and specification 3150001 hashes in the summary agree with canonical metadata. Handoffs 2520001/2520002 already record completed review activity, disposition REVISE; this is not engineering approval. Latest targeted source-search findings: private Vault 3510001. Original generator revision and invocation/output-hash binding remain unresolved. No source execution, repair, new review acknowledgment, external release or sprint transition was performed.`;
    const m = await tx.insert(boardroomMessages).values({ sessionId: 300001, userId: 1, role: 'system', agentId: null, sourceRef: marker, content });
    const messageId = Number(m[0].insertId);
    const l = await tx.insert(truthLedgerEntries).values({ createdBy: 1, eventType: 'custom', relatedDocumentId: 3420001, proofHash: expected, description: 'Correction to SIGMA message 6360002: malformed printed source digest; fresh Rocky actual-byte SHA-256 matches canonical Vault 3420001. Original message and artifact unchanged; no sprint closure.' });
    const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
    const details = { sourceRef: marker, originalMessageId: 6360002, originalMessageSha256: originalHash, artifactId: 3420001, reportedHash: reported, reportedLength: reported.length, storedHash: expected, recomputedHash: expected, checkedAtUtc: r.reviewedAtUtc, correctionMessageId: messageId, ledgerId: Number(l[0].insertId), sourceBytesChanged: false, reviewStatusChanged: false, sprintStatusChanged: false };
    const a = await tx.insert(forensicEvents).values({ performedBy: 1, action: 'agent_status_hash_text_corrected', entityType: 'boardroom_message', entityId: 6360002, previousHash, hash: sha(JSON.stringify({ previousHash: previousHash ?? null, details })), details });
    return { messageId, ledgerId: Number(l[0].insertId), forensicEventId: Number(a[0].insertId), reused: false };
  });
  const same = (await db.select({ content: boardroomMessages.content }).from(boardroomMessages).where(eq(boardroomMessages.id, 6360002)).limit(1))[0];
  if (!same || sha(same.content) !== originalHash) throw Error('Original message unexpectedly changed.');
  const after = (await db.select({ state: researchSprints.reviewState }).from(researchSprints).where(and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, 1))).limit(1))[0];
  if (after?.state !== before.state) throw Error('Concurrent sprint-state change; inspect.');
  r.reportedHash = reported;
  r.reportedLength = reported.length;
  r.hashTextMatches = false;
  r.originalMessageSha256 = originalHash;
  r.correction = records;
  r.originalMessagePreserved = true;
  r.sprintState = after.state;
  await writeFile(path, JSON.stringify(r, null, 2) + '\n');
  console.log(JSON.stringify({ path, originalMessageId: 6360002, reportedLength: reported.length, correctHash: expected, byteIntegrity: r.byteIntegrity, correction: records, originalMessagePreserved: true, sprintState: after.state }));
}
main().then(() => process.exit(0)).catch(e => { console.error(e.message); process.exit(1); });
