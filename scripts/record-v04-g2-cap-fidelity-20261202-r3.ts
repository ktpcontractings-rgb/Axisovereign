import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, getUserByOpenId, getOwnedSession } from '../server/db';
import { ENV } from '../server/_core/env';
import { invokeLLM, listLLMModels } from '../server/_core/llm';
import { executeApprovedTool } from '../server/agentTools';
import { G2_ROOT_REVIEW_ACCESS } from '../server/g2RootReviewAccess';
import { agents, agentCollaborationHandoffs, boardroomMessages, boardroomSocketEvents } from '../drizzle/schema';
const hash = (x: string | Buffer) => createHash('sha256').update(x).digest('hex');
const resultSchema = z.object({
  reviewerSlug: z.enum(['lattice-engineer', 'metrology-qa-engineer']),
  criterionDisposition: z.enum(['APPROVED_INTERNAL_SCREENING_ONLY', 'REQUIRES_REVISION', 'NOT_REQUESTED']),
  criterionSha256: z.string(), criterionScope: z.string(),
  g2Disposition: z.enum(['NOT_ASSESSED', 'PASS_INTERNAL_STUDY', 'FAIL', 'INCONCLUSIVE']),
  summary: z.string().min(20), findings: z.array(z.string()).min(1).max(8),
  unresolvedRequirements: z.array(z.string()).max(10), nextActions: z.array(z.string()).min(1).max(8),
  wholeCandidateFeatureAcceptanceEstablished: z.boolean(),
  formalG2ApprovalGranted: z.literal(false), solverMayStart: z.literal(false),
  professionalQualificationGranted: z.literal(false), manufacturingReleaseAuthorized: z.literal(false), externalReleaseAuthorized: z.literal(false),
}).strict();
const stringArray = { type: 'array', items: { type: 'string' } };
const schema = { type: 'object', additionalProperties: false, properties: {
  reviewerSlug: { type: 'string', enum: ['lattice-engineer', 'metrology-qa-engineer'] },
  criterionDisposition: { type: 'string', enum: ['APPROVED_INTERNAL_SCREENING_ONLY', 'REQUIRES_REVISION', 'NOT_REQUESTED'] },
  criterionSha256: { type: 'string' }, criterionScope: { type: 'string' },
  g2Disposition: { type: 'string', enum: ['NOT_ASSESSED', 'PASS_INTERNAL_STUDY', 'FAIL', 'INCONCLUSIVE'] },
  summary: { type: 'string' }, findings: stringArray, unresolvedRequirements: stringArray, nextActions: stringArray,
  wholeCandidateFeatureAcceptanceEstablished: { type: 'boolean' },
  ...Object.fromEntries(['formalG2ApprovalGranted', 'solverMayStart', 'professionalQualificationGranted', 'manufacturingReleaseAuthorized', 'externalReleaseAuthorized'].map(k => [k, { type: 'boolean', enum: [false] }])),
}, required: Object.keys(resultSchema.shape) };
async function main() {
  const a = process.argv.slice(2); const arg = (key: string) => { const i = a.indexOf(key); if (i < 0 || !a[i+1]) throw new Error(`Required ${key}`); return a[i+1]; };
  const phase = arg('--phase'); if (!['criterion', 'g2'].includes(phase)) throw new Error('Bad phase');
  const packetPath = path.resolve(arg('--packet')), out = path.resolve(arg('--out-dir')), model = arg('--model');
  if (existsSync(out)) throw new Error('Refusing existing output');
  const packetBytes = readFileSync(packetPath), packet = JSON.parse(packetBytes.toString());
  if (packet.candidateSha256 !== 'd22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe' || packet.sessionId !== 390001) throw new Error('Candidate/session mismatch');
  const verify = () => { for (const f of packet.verifiedArtifacts ?? []) { const b = readFileSync(f.path); if (hash(b) !== f.sha256 || b.length !== f.bytes) throw new Error('Evidence identity changed'); } };
  verify(); if (!packet.criterionSha256 || !packet.verifiedArtifacts?.length) throw new Error('Bound criterion/evidence required');
  const db = await getDb(); if (!db) throw new Error('DB unavailable');
  const owner = await getUserByOpenId(ENV.ownerOpenId); if (!owner || owner.role !== 'admin' || !await getOwnedSession(packet.sessionId, owner.id)) throw new Error('Owner-admin owned session required');
  const catalog = await listLLMModels(15000); const entry = catalog.data.find(m => m.id === model);
  if (!entry || entry.status === 'temporarily_unavailable') throw new Error('Live model unavailable');
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, 'request-packet.json'), packetBytes);
  writeFileSync(path.join(out, 'model-catalog-entry.json'), JSON.stringify(entry, null, 2) + '\n');
  const records: any[] = [];
  for (const slug of ['lattice-engineer', 'metrology-qa-engineer'] as const) {
    const reviewer = (await db.select({ id: agents.id, name: agents.name, slug: agents.slug, systemPrompt: agents.systemPrompt }).from(agents).where(and(eq(agents.slug, slug), eq(agents.status, 'active'))).limit(1))[0];
    if (!reviewer) throw new Error('Active registered reviewer unavailable');
    const sourceRef = `axi-g2-cap-fidelity-r3-${phase}:${hash(packetBytes)}:${slug}`;
    const existing = (await db.select({ id: agentCollaborationHandoffs.id }).from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, sourceRef + ':response'))).limit(1))[0];
    if (existing) throw new Error('Already-recorded immutable review; do not duplicate');
    const rootInput = { machineProfile: 'INTERNAL-ANALYSIS-NO-MACHINE', material: 'Ti-6Al-4V study label only', process: 'numerical-review-only', toolpathObjective: `G2 ${phase} relevance assessment; no machine execution`, units: 'mm convention for derived points only; no physical metrology', parameters: 'sequenceLength=16; xScale=1; yScale=1; zScale=0.01; targetPsi=15000' };
    // Parent invokes the real authorized dispatcher in the registered profile's context;
    // this is delegated tool execution, NOT an autonomous model-selected tool call.
    const rootResult = await executeApprovedTool(slug, owner.id, { id: `root-${phase}-${slug}`, function: { name: 'apply_dynamic_root', arguments: JSON.stringify(rootInput) } }, packet.sessionId);
    if (!rootResult.ok) throw new Error(`Actual Root access denied for ${slug}`);
    const rootReceipt = { invokedBy: 'parent-run delegated server tool', autonomousModelToolSelection: false, reviewerSlug: slug, ownerId: owner.id, sessionId: packet.sessionId, accessGrant: G2_ROOT_REVIEW_ACCESS, input: rootInput, result: rootResult, sourceBytesSentToModel: false };
    writeFileSync(path.join(out, `${slug}-root-operation.json`), JSON.stringify(rootReceipt, null, 2) + '\n');
    const reviewInput = { ...packet, rootOperation: rootReceipt, phase,
      independence: 'Each reviewer receives the same evidence and no peer result from this phase. Same underlying model is not independent professional human review.' };
    console.log(`Invoking actual ${slug}: ${phase}`);
    const startedAt = new Date().toISOString();
    const response = await invokeLLM({ model, maxTokens: 3800, timeoutMs: 90000, reasoning: { effort: 'medium' }, toolChoice: 'none',
      response_format: { type: 'json_schema', json_schema: { name: `g2_cap_fidelity_r3_${phase}`, strict: true, schema } },
      messages: [
        { role: 'system', content: `${reviewer.systemPrompt}\nThis is the separately versioned r3 cap/fidelity cycle. For the criterion phase, assess the exact proposed geometric-fidelity ANNEX, including its proposed 0.0125 mm study budget and retained-component correspondence, jointly with but not replacing the already approved parent feature criterion. New audit results are not yet supplied. Do not approve a modified or conditional numeric limit as the exact proposal; return REQUIRES_REVISION if its basis is unacceptable. For the g2 phase, distinguish regional cap acceptance, field residual/directional bounds, bidirectional fidelity and whole-candidate acceptance. Any proven discrepancy against a newly approved reference is a scoped fidelity failure, not automatically a below-floor feature failure. You are making an ACTUAL evidence-bound internal AI review for ${slug}, not impersonating a qualified human. The Chairman now authorizes Kael and Okafor internal Root access and definition/approval of an INTERNAL feature-screening criterion. Prior metadata-only defaults are superseded to that extent; implementation source must not be exported. The server has actually run the authorized Root operation, whose bounded derived outputs are supplied; you did not read its raw implementation. That operation is not gyroid CAD, wall metrology, calibrated strength or FEA. You did not personally execute the numerical scripts or inspect raw STL. Review supplied source/receipts rigorously. Do not force acceptance or rejection. For phase criterion, decide the EXACT hash-bound proposal's internal screening acceptability, not process/functional adequacy; if changes are necessary return REQUIRES_REVISION and make them precise. Do not claim approval of a different criterion than the supplied hash. A historical .05mm floor may only be adopted explicitly as an internal alarm if its limited basis is acceptable; it is not an AM requirement. Do not confuse analytic field bounds, opposite-sheet separation and global material-side wall thickness. Incomplete coverage/representation/uncertainty or unclassified cap zones cannot pass whole-candidate criteria. For criterion phase g2Disposition=NOT_ASSESSED and wholeCandidateFeatureAcceptanceEstablished=false. For g2 phase, evaluate every approved condition against actual evidence; PASS_INTERNAL_STUDY only if established, otherwise FAIL/INCONCLUSIVE with concrete findings. Formal qualified G2 and G3/solver authorization remain false because no qualified human review is supplied. This does not predetermine internal G2 disposition. Return strict JSON, under 1000 words; at most 5 short entries per array.` },
        { role: 'user', content: JSON.stringify(reviewInput) },
      ] });
    const completedAt = new Date().toISOString();
    writeFileSync(path.join(out, `${slug}-provider-envelope.json`), JSON.stringify(response, null, 2) + '\n');
    const raw = response.choices[0]?.message.content;
    if (!raw || (response.choices[0] as any).finish_reason === 'length') throw new Error('Incomplete actual response; envelope preserved');
    writeFileSync(path.join(out, `${slug}-raw-response.txt`), raw + '\n');
    const result = resultSchema.parse(JSON.parse(raw));
    if (result.reviewerSlug !== slug || result.criterionSha256 !== packet.criterionSha256) throw new Error('Reviewer/criterion identity mismatch');
    if (phase === 'criterion' && (result.g2Disposition !== 'NOT_ASSESSED' || result.wholeCandidateFeatureAcceptanceEstablished)) throw new Error('Invalid phase scope');
    if (phase === 'g2' && result.g2Disposition === 'NOT_ASSESSED') throw new Error('G2 disposition not supplied');
    if (result.g2Disposition === 'PASS_INTERNAL_STUDY' && (!result.wholeCandidateFeatureAcceptanceEstablished || !packet.wholeCandidateEvidenceComplete)) throw new Error('Unsupported pass: incomplete whole-candidate evidence');
    verify();
    const rawHash = hash(raw), callMetadata = { startedAt, completedAt, requestedModel: model, returnedModel: response.model, responseId: response.id, usage: response.usage, profileSha256: hash(reviewer.systemPrompt ?? ''), instructionScriptSha256: hash(readFileSync(import.meta.filename)), suppliedEvidenceSha256: hash(JSON.stringify(reviewInput)) };
    const requestPacket = JSON.stringify({ ...reviewInput, callMetadata, reviewKind: 'actual_internal_AI_review_not_professional_signoff' });
    const requestHash = hash(requestPacket);
    const saved = await db.transaction(async tx => {
      const requestId = Number((await tx.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: packet.sessionId, fromAgentSlug: 'chairman', toAgentSlug: slug, collaborationType: 'handoff', objective: `Actual ${phase} review: cap material-side, geometric-fidelity annex and Root relevance`, packet: requestPacket, status: 'completed', handoffHash: requestHash, sourceRef: sourceRef + ':request' }))[0].insertId);
      const responsePacket = JSON.stringify({ requestHandoffId: requestId, requestHash, reviewerSlug: slug, reviewerAgentId: reviewer.id, callMetadata, actualResponseSha256: rawHash, result, candidateSha256: packet.candidateSha256, criterionSha256: packet.criterionSha256, evidencePacketSha256: hash(packetBytes), g3Authorized: false, masterEvidenceRegisterChanged: false });
      const responseId = Number((await tx.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: packet.sessionId, fromAgentSlug: slug, toAgentSlug: 'chairman', collaborationType: 'handoff', objective: `${phase}: ${result.criterionDisposition}; G2 ${result.g2Disposition}`, packet: responsePacket, status: 'completed', handoffHash: hash(responsePacket), sourceRef: sourceRef + ':response' }))[0].insertId);
      const content = `[${reviewer.name}] ACTUAL INTERNAL AI REVIEW — ${phase}\n\nCriterion: ${result.criterionDisposition}\nG2: ${result.g2Disposition}\n\n${result.summary}\n\nFindings:\n${result.findings.map(x => '- ' + x).join('\n')}\n\nRemaining:\n${result.unresolvedRequirements.map(x => '- ' + x).join('\n')}\n\nNext:\n${result.nextActions.map(x => '- ' + x).join('\n')}\n\nCandidate SHA-256: ${packet.candidateSha256}\nCriterion SHA-256: ${packet.criterionSha256}\nHandoffs ${requestId} / ${responseId}. Server-side Root operation executed; implementation source not sent. Internal AI judgment, not qualified human sign-off. G3/solver, manufacturing and external release NOT authorized. Original artifacts and MER unchanged.`;
      const messageId = Number((await tx.insert(boardroomMessages).values({ sessionId: packet.sessionId, userId: owner.id, agentId: reviewer.id, role: 'assistant', content, sourceRef: sourceRef + ':response' }))[0].insertId);
      const eventHash = hash(JSON.stringify({ ownerId: owner.id, sessionId: packet.sessionId, requestId, responseId, messageId, rawHash, sourceRef }));
      const eventId = Number((await tx.insert(boardroomSocketEvents).values({ ownerId: owner.id, sessionId: packet.sessionId, eventType: 'engineering_review_recorded', label: `${phase}: ${result.criterionDisposition} / ${result.g2Disposition}`.slice(0,128), detail: result.summary, agentSlug: slug, relatedHandoffId: responseId, evidenceRef: sourceRef + ':response', eventHash }))[0].insertId);
      return { requestId, responseId, messageId, eventId, responsePacketSha256: hash(responsePacket) };
    });
    const record = { reviewerSlug: slug, reviewerAgentId: reviewer.id, reviewerName: reviewer.name, callMetadata, actualRawResponseSha256: rawHash, ...saved, result };
    records.push(record);
    writeFileSync(path.join(out, `${slug}-response.json`), JSON.stringify(record, null, 2) + '\n');
    writeFileSync(path.join(out, 'partial-receipt.json'), JSON.stringify({ phase, records }, null, 2) + '\n');
    console.log(JSON.stringify({ reviewer: slug, criterion: result.criterionDisposition, g2: result.g2Disposition, ...saved }));
  }
  const receipt = { schemaVersion: 'axi-g2-closure-review/1.0', phase, createdAt: new Date().toISOString(), ownerId: owner.id, sessionId: packet.sessionId, candidateSha256: packet.candidateSha256, criterionSha256: packet.criterionSha256, packetSha256: hash(packetBytes), records, g3Authorized: false, masterEvidenceRegisterChanged: false, formalG2Approved: false };
  writeFileSync(path.join(out, 'REVIEW-EXECUTION-RECEIPT.json'), JSON.stringify(receipt, null, 2) + '\n');
  process.exit(0);
}
main().catch(e => { console.error(e instanceof Error ? e.message : String(e)); process.exit(1); });
