import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { and, eq } from 'drizzle-orm';
import { getDb, getUserByOpenId, getOwnedSession } from '../server/db';
import { ENV } from '../server/_core/env';
import { agentCollaborationHandoffs, boardroomMessages, boardroomSocketEvents } from '../drizzle/schema';

const sha = (text: string | Buffer) => createHash('sha256').update(text).digest('hex');
const check = (condition: unknown, label: string) => { if (!condition) throw new Error(label); };
async function main() {
  const [receiptFile, outputFile] = process.argv.slice(2);
  if (!receiptFile || !outputFile) throw new Error('Required receipt path and fresh output path');
  if (existsSync(outputFile)) throw new Error('Refusing existing verification output');
  const receiptBytes = readFileSync(receiptFile);
  const receipt = JSON.parse(receiptBytes.toString());
  const db = await getDb(); if (!db) throw new Error('Database unavailable');
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  check(owner && owner.role === 'admin' && owner.id === receipt.ownerId, 'Owner-admin identity mismatch');
  check(await getOwnedSession(receipt.sessionId, owner!.id), 'Owner-scoped session missing');
  check(receipt.records.length === 2 && receipt.g3Authorized === false, 'Unexpected execution receipt');
  const rows = [];
  for (const rec of receipt.records) {
    check(!rec.reused, 'This verifier requires original execution identifiers, not a reused summary');
    const request = (await db.select().from(agentCollaborationHandoffs).where(and(
      eq(agentCollaborationHandoffs.ownerId, owner!.id), eq(agentCollaborationHandoffs.sessionId, receipt.sessionId),
      eq(agentCollaborationHandoffs.id, rec.requestId))).limit(1))[0];
    const response = (await db.select().from(agentCollaborationHandoffs).where(and(
      eq(agentCollaborationHandoffs.ownerId, owner!.id), eq(agentCollaborationHandoffs.sessionId, receipt.sessionId),
      eq(agentCollaborationHandoffs.id, rec.responseId))).limit(1))[0];
    const message = (await db.select().from(boardroomMessages).where(and(
      eq(boardroomMessages.id, rec.messageId), eq(boardroomMessages.sessionId, receipt.sessionId),
      eq(boardroomMessages.userId, owner!.id), eq(boardroomMessages.agentId, rec.reviewerAgentId))).limit(1))[0];
    const event = (await db.select().from(boardroomSocketEvents).where(and(
      eq(boardroomSocketEvents.id, rec.eventId), eq(boardroomSocketEvents.ownerId, owner!.id),
      eq(boardroomSocketEvents.sessionId, receipt.sessionId))).limit(1))[0];
    check(request && response && message && event, 'Missing exact owned review records');
    check(sha(request.packet) === request.handoffHash && sha(response.packet) === response.handoffHash, 'Handoff byte hash mismatch');
    check(sha(response.packet) === rec.responsePacketSha256, 'Response packet differs from receipt');
    check(request.toAgentSlug === rec.reviewerSlug && response.fromAgentSlug === rec.reviewerSlug, 'Reviewer route mismatch');
    check(response.status === 'completed' && request.status === 'completed', 'Review completion not persisted');
    const parsed = JSON.parse(response.packet);
    const rawFile = path.join(path.dirname(receiptFile), rec.reviewerSlug + '-raw-response.txt');
    const raw = readFileSync(rawFile, 'utf8').slice(0, -1); // remove precisely the newline appended by the recorder
    check(sha(raw) === rec.actualRawResponseSha256 && sha(raw) === parsed.actualResponseSha256, 'Actual returned text hash mismatch');
    check(isDeepStrictEqual(JSON.parse(raw), parsed.result), 'Structured result differs from raw response');
    check(parsed.requestHandoffId === request.id && parsed.requestHash === request.handoffHash, 'Request-response binding mismatch');
    check(parsed.candidateSha256 === receipt.candidateSha256 && parsed.g3Authorized === false, 'Candidate or G3 scope mismatch');
    check(parsed.result.formalG2ApprovalGranted === false && parsed.result.solverMayStart === false, 'Unsupported approval in response');
    check(message.sourceRef === response.sourceRef && event.evidenceRef === response.sourceRef && event.relatedHandoffId === response.id, 'Boardroom evidence links mismatch');
    check(message.content.includes(parsed.result.g2Disposition) && message.content.includes(receipt.candidateSha256), 'Boardroom summary omits disposition or candidate identity');
    rows.push({ reviewerSlug: rec.reviewerSlug, reviewerAgentId: rec.reviewerAgentId,
      requestHandoffId: request.id, responseHandoffId: response.id, boardroomMessageId: message.id,
      socketHistoryEventId: event.id, sourceRef: response.sourceRef,
      requestHandoffSha256: request.handoffHash, responseHandoffSha256: response.handoffHash,
      actualRawResponseSha256: sha(raw), messageSha256: sha(message.content),
      designUnitsDisposition: parsed.result.designUnitsDisposition, g2Disposition: parsed.result.g2Disposition,
      verified: true, createdAt: response.createdAt, reviewType: 'actual_internal_AI_review_not_professional_signoff' });
  }
  const result = { schemaVersion: 'axi-g2-review-persistence-verification/1.0', verifiedAt: new Date().toISOString(),
    executionReceiptSha256: sha(receiptBytes), ownerId: owner!.id, sessionId: receipt.sessionId,
    candidateSha256: receipt.candidateSha256, rows, allVerified: true, databaseWritesByVerifier: false,
    masterEvidenceRegisterChanged: false, formalG2Approved: false, g3Authorized: false,
    note: 'Durable history verified; no claim of live socket broadcast, agent presence, audio playback or professional approval.' };
  writeFileSync(outputFile, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}
main().catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); });
