import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, getUserByOpenId, getOwnedSession } from '../server/db';
import { ENV } from '../server/_core/env';
import { invokeLLM, listLLMModels } from '../server/_core/llm';
import { agents, agentCollaborationHandoffs, boardroomMessages, boardroomSocketEvents } from '../drizzle/schema';

// Parent-run internal review, not a professional sign-off. No MER, source,
// topology receipt, solver contract, or engineering gate rows are changed.
const hash = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex');
const resultSchema = z.object({
  reviewerSlug: z.enum(['lattice-engineer', 'metrology-qa-engineer']),
  designUnitsDisposition: z.enum(['ACCEPT_INTERNAL_RECONSTRUCTED_STUDY_MM', 'REQUIRES_REVISION', 'INCONCLUSIVE']),
  designUnitsRationale: z.string().min(20),
  g2Disposition: z.enum(['PASS_INTERNAL_STUDY', 'FAIL', 'INCONCLUSIVE']),
  summary: z.string().min(20),
  acceptedScope: z.array(z.string()).min(1).max(8),
  measuredFindings: z.array(z.string()).min(1).max(10),
  unresolvedRequirements: z.array(z.string()).max(10),
  nextActions: z.array(z.string()).min(1).max(8),
  topologyPrecheckAccepted: z.boolean(),
  wallStrutAcceptanceEstablished: z.boolean(),
  formalG2ApprovalGranted: z.literal(false),
  solverMayStart: z.literal(false),
  professionalQualificationGranted: z.literal(false),
  externalReleaseAuthorized: z.literal(false),
  manufacturingReleaseAuthorized: z.literal(false),
}).strict();
const schema = {
  type: 'object', additionalProperties: false,
  properties: {
    reviewerSlug: { type: 'string', enum: ['lattice-engineer', 'metrology-qa-engineer'] },
    designUnitsDisposition: { type: 'string', enum: ['ACCEPT_INTERNAL_RECONSTRUCTED_STUDY_MM', 'REQUIRES_REVISION', 'INCONCLUSIVE'] },
    designUnitsRationale: { type: 'string' },
    g2Disposition: { type: 'string', enum: ['PASS_INTERNAL_STUDY', 'FAIL', 'INCONCLUSIVE'] },
    summary: { type: 'string' },
    acceptedScope: { type: 'array', items: { type: 'string' } },
    measuredFindings: { type: 'array', items: { type: 'string' } },
    unresolvedRequirements: { type: 'array', items: { type: 'string' } },
    nextActions: { type: 'array', items: { type: 'string' } },
    topologyPrecheckAccepted: { type: 'boolean' }, wallStrutAcceptanceEstablished: { type: 'boolean' },
    formalG2ApprovalGranted: { type: 'boolean', enum: [false] }, solverMayStart: { type: 'boolean', enum: [false] },
    professionalQualificationGranted: { type: 'boolean', enum: [false] }, externalReleaseAuthorized: { type: 'boolean', enum: [false] },
    manufacturingReleaseAuthorized: { type: 'boolean', enum: [false] },
  }, required: Object.keys(resultSchema.shape),
};

async function main() {
  const args = process.argv.slice(2);
  const arg = (name: string) => { const i = args.indexOf(name); if (i < 0 || !args[i + 1]) throw new Error(`Required ${name}`); return args[i + 1]; };
  const packetPath = path.resolve(arg('--packet'));
  const out = path.resolve(arg('--out-dir'));
  const model = arg('--model');
  if (existsSync(out)) throw new Error('Refusing an existing review output directory');
  const packetBytes = readFileSync(packetPath);
  const packet = JSON.parse(packetBytes.toString()) as Record<string, any>;
  if (packet.candidateSha256 !== 'd22531b3d854e1670c7c394865df52649c1f060b5119f9d2c7bf323afd70eebe') throw new Error('Unexpected candidate identity');
  for (const artifact of packet.verifiedArtifacts ?? []) {
    const bytes = readFileSync(artifact.path);
    if (hash(bytes) !== artifact.sha256 || bytes.length !== artifact.bytes) throw new Error('Evidence artifact changed');
  }
  if (!Array.isArray(packet.verifiedArtifacts) || packet.verifiedArtifacts.length < 4) throw new Error('Insufficient bound evidence');
  const db = await getDb();
  if (!db) throw new Error('Database unavailable');
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner || owner.role !== 'admin') throw new Error('Owner-admin context required');
  const sessionId = Number(packet.sessionId);
  if (!await getOwnedSession(sessionId, owner.id)) throw new Error('Owner-scoped review session required');
  const catalog = await listLLMModels(15000);
  const catalogEntry = catalog.data.find(m => m.id === model);
  if (!catalogEntry || catalogEntry.status === 'temporarily_unavailable') throw new Error('Selected live review model unavailable');
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(out, 'request-packet.json'), packetBytes);
  writeFileSync(path.join(out, 'model-catalog-entry.json'), JSON.stringify(catalogEntry, null, 2) + '\n');
  const records = [] as any[];
  for (const slug of ['lattice-engineer', 'metrology-qa-engineer'] as const) {
    const reviewer = (await db.select({ id: agents.id, name: agents.name, slug: agents.slug, systemPrompt: agents.systemPrompt })
      .from(agents).where(and(eq(agents.slug, slug), eq(agents.status, 'active'))).limit(1))[0];
    if (!reviewer) throw new Error(`Active reviewer unavailable ${slug}`);
    const sourceRef = `axi-g2-r2-20261202:${packet.candidateSha256}:${hash(packetBytes)}:${slug}`;
    const existing = (await db.select().from(agentCollaborationHandoffs)
      .where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, sourceRef + ':response'))).limit(1))[0];
    if (existing) {
      const saved = JSON.parse(existing.packet);
      resultSchema.parse(saved.result);
      writeFileSync(path.join(out, `${slug}-response.json`), JSON.stringify(saved, null, 2) + '\n');
      records.push({ reviewerSlug: slug, responseHandoffId: existing.id, reused: true, result: saved.result });
      continue;
    }
    console.log(`Invoking actual ${reviewer.name} profile; evidence-bound AI review, not human engineering sign-off`, slug);
    const role = slug === 'lattice-engineer'
      ? 'Focus on executable source, internal-study design intent, explicit component removal/capping and millimetre mapping. Assess the numerical feature evidence, but leave independent metrology judgment to Okafor.'
      : 'Focus independently on method calibration, material-side exit logic, sample coverage, edge/cap artifacts, ray-normal chord versus true thickness, and controlled acceptance criteria. Do not infer a lower bound from sampled chords.';
    const reviewInput = { ...packet, priorActualReview: records.length ? {
      reviewerSlug: records[0].reviewerSlug, result: records[0].result,
      responseSha256: records[0].actualRawResponseSha256 ?? null,
      note: 'Context only; perform your own bounded evidence judgment, not a rubber stamp.',
    } : null };
    const startedAt = new Date().toISOString();
    const response = await invokeLLM({
      model, maxTokens: 3800, timeoutMs: 90000, reasoning: { effort: 'medium' }, toolChoice: 'none',
      response_format: { type: 'json_schema', json_schema: { name: slug.replaceAll('-', '_') + '_g2_r2', strict: true, schema } },
      messages: [
        { role: 'system', content: `${reviewer.systemPrompt}\nYou are making an ACTUAL internal AI review response for ${slug}, not impersonating a licensed human. ${role} Evaluate only the supplied hash-bound sources and measurements. You did not personally run their tools or inspect raw STL coordinates. Accept reconstructed design and millimetres for this internal study only if source mapping supports it, distinguishing recovered-source authority. Do not confuse FE element quality with wall criteria. Missing controlled wall/strut criteria or a method that cannot establish global/process-relevant thickness must yield INCONCLUSIVE or FAIL for G2, with explicit corrective actions. No manufactured thresholds, invented evidence, source execution, protected Root, certification or professional qualification. Formal G2, solver start, manufacturing and external release remain false. A PASS_INTERNAL_STUDY requires every stated internal acceptance criterion actually met; passing topology alone is insufficient. Return strict JSON.` },
        { role: 'user', content: JSON.stringify(reviewInput) },
        { role: 'user', content: 'Be concise: total response under 1100 words, each array at most 5 entries and each entry at most 45 words. Make the evidence-based decision now. No extra preamble or chain of thought.' },
      ],
    });
    const completedAt = new Date().toISOString();
    writeFileSync(path.join(out, `${slug}-provider-envelope.json`), JSON.stringify(response, null, 2) + '\n');
    const raw = response.choices[0]?.message.content;
    if (!raw || (response.choices[0] as any)?.finish_reason === 'length') throw new Error(`Incomplete ${slug} response`);
    const result = resultSchema.parse(JSON.parse(raw));
    if (result.reviewerSlug !== slug) throw new Error('Wrong reviewer identity');
    if (!packet.controlledWallCriterionPresent && (result.wallStrutAcceptanceEstablished || result.g2Disposition === 'PASS_INTERNAL_STUDY')) throw new Error('Unsafe missing-criterion acceptance; response not recorded as completed');
    for (const artifact of packet.verifiedArtifacts) if (hash(readFileSync(artifact.path)) !== artifact.sha256) throw new Error('Evidence changed during review');
    const rawHash = hash(raw);
    // Save exact response before database persistence. A DB failure never invents a receipt.
    writeFileSync(path.join(out, `${slug}-raw-response.txt`), raw + '\n');
    const callMetadata = { startedAt, completedAt, requestedModel: model, returnedModel: response.model ?? null,
      responseId: response.id ?? null, usage: response.usage ?? null, profileSha256: hash(reviewer.systemPrompt ?? ''),
      instructionScriptSha256: hash(readFileSync(import.meta.filename)), userEvidenceSha256: hash(JSON.stringify(reviewInput)) };
    const requestPacket = JSON.stringify({ ...reviewInput, reviewerSlug: slug, callMetadata, reviewKind: 'actual_internal_AI_review_not_professional_signoff' });
    const requestHash = hash(requestPacket);
    const saved = await db.transaction(async tx => {
      const requestId = Number((await tx.insert(agentCollaborationHandoffs).values({
        ownerId: owner.id, sessionId, fromAgentSlug: 'chairman', toAgentSlug: slug, collaborationType: 'handoff',
        objective: 'Actual G2 review of v0.4 r2 design, units and measured feature evidence before G3',
        packet: requestPacket, status: 'completed', handoffHash: requestHash, sourceRef: sourceRef + ':request',
      }))[0].insertId);
      const responsePacket = JSON.stringify({ requestHandoffId: requestId, requestHash, reviewerSlug: slug, reviewerAgentId: reviewer.id,
        model, callMetadata, actualResponseSha256: rawHash, result, reviewKind: 'actual_internal_AI_review_not_professional_signoff',
        candidateSha256: packet.candidateSha256, evidencePacketSha256: hash(packetBytes), g3Authorized: false, masterEvidenceRegisterChanged: false });
      const responseId = Number((await tx.insert(agentCollaborationHandoffs).values({
        ownerId: owner.id, sessionId, fromAgentSlug: slug, toAgentSlug: 'chairman', collaborationType: 'handoff',
        objective: `G2 disposition ${result.g2Disposition}; review completed, qualification and G3 not authorized`,
        packet: responsePacket, status: 'completed', handoffHash: hash(responsePacket), sourceRef: sourceRef + ':response',
      }))[0].insertId);
      const content = `[${reviewer.name}] v0.4 r2 — ACTUAL INTERNAL AI G2 REVIEW\n\nDesign / units: ${result.designUnitsDisposition}\n${result.designUnitsRationale}\n\nG2 disposition: ${result.g2Disposition}\n${result.summary}\n\nMeasured evidence reviewed:\n${result.measuredFindings.map(x => '- ' + x).join('\n')}\n\nUnresolved requirements:\n${result.unresolvedRequirements.map(x => '- ' + x).join('\n')}\n\nNext actions:\n${result.nextActions.map(x => '- ' + x).join('\n')}\n\nSTL SHA-256: ${packet.candidateSha256}\nRequest handoff ${requestId}; response handoff ${responseId}.\nActual AI review of supplied numerical evidence, NOT professional engineering sign-off. Formal G2 approval=false; solverMayStart=false; manufacturing/external release=false. Original baselines and MER unchanged.`;
      const messageId = Number((await tx.insert(boardroomMessages).values({ sessionId, userId: owner.id, agentId: reviewer.id, role: 'assistant', content, sourceRef: sourceRef + ':response' }))[0].insertId);
      const eventDetail = `${reviewer.name}: ${result.g2Disposition}. ${result.summary}`.slice(0, 2000);
      const eventHash = hash(JSON.stringify({ ownerId: owner.id, sessionId, responseId, messageId, rawHash, sourceRef }));
      const eventId = Number((await tx.insert(boardroomSocketEvents).values({ ownerId: owner.id, sessionId, eventType: 'engineering_review_recorded',
        label: `G2 ${result.g2Disposition} — v0.4 r2`, detail: eventDetail, agentSlug: slug, relatedHandoffId: responseId,
        evidenceRef: sourceRef + ':response', eventHash }))[0].insertId);
      return { requestId, responseId, messageId, eventId, responsePacketSha256: hash(responsePacket), responsePacket };
    });
    const record = { reviewerSlug: slug, reviewerAgentId: reviewer.id, reviewerName: reviewer.name, model, sessionId,
      callMetadata, actualRawResponseSha256: rawHash, ...saved, result, reviewKind: 'actual_internal_AI_review_not_professional_signoff',
      formalG2ApprovalGranted: false, g3Authorized: false, masterEvidenceRegisterChanged: false };
    writeFileSync(path.join(out, `${slug}-response.json`), JSON.stringify(record, null, 2) + '\n');
    records.push(record);
    writeFileSync(path.join(out, 'partial-receipt.json'), JSON.stringify({ records, g3Authorized: false }, null, 2) + '\n');
    console.log(JSON.stringify({ reviewer: slug, designUnits: result.designUnitsDisposition, g2: result.g2Disposition,
      requestId: saved.requestId, responseId: saved.responseId, messageId: saved.messageId, eventId: saved.eventId }));
  }
  const receipt = { createdAt: new Date().toISOString(), candidateSha256: packet.candidateSha256, sessionId, ownerId: owner.id,
    requestPacketSha256: hash(packetBytes), reviewerExecutionScriptSha256: hash(readFileSync(import.meta.filename)), records,
    sourceArtifactsChanged: false, masterEvidenceRegisterChanged: false, professionalQualificationGranted: false,
    formalG2ApprovalGranted: false, g3Authorized: false, solverRun: false, externalReleaseAuthorized: false };
  writeFileSync(path.join(out, 'REVIEW-EXECUTION-RECEIPT.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log('Actual internal reviewer responses persisted', JSON.stringify({ out, sessionId, reviews: records.length }));
  process.exit(0);
}
main().catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); });
