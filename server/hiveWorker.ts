import type { Request, Response } from "express";
import { readFile } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { users, autonomyMissions, agents } from "../drizzle/schema";
import { createHash } from "crypto";
import { invokeLLM, type LLMMessage } from "./_core/llm";
import { runAgentWithApprovedTools, type ApprovedToolReceipt } from "./agentTools";
import { BOARDROOM_LEADER_SLUGS, buildActiveRosterReferralPrompt, leaderForSpecialist, type BoardroomLeaderSlug } from "./agentHierarchy";
import { sdk } from "./_core/sdk";
import { appendForensicEvent, appendLedgerEntry, appendMessage, buildHistoricalAgentContext, buildReadOnlyLedgerContext, createAgentCollaborationHandoff, createLicenseOpportunity, createResearchSprint, getHistoricalAgentMemory, getHiveWorkerJobByTaskUid, listHiveWorkerJobs, getDb, getOrCreateBoardroomSession, getRecoveredAgents, latestForensicHash, recordHiveWorkerRun, updateResearchSprintState } from "./db";
import { buildOriginalLatticeKnowledgeContext, isLatticeDomainAgent } from "./originalLatticeKnowledge";
import { AGENT_OPERATING_CHARTER } from "./agentOperatingCharter";
import { CHIEF_SLUG, claimChiefMission, determineEvidenceReferralSlugs, planChiefMission, recordChiefPlan, releaseChiefMissionOnError, reviewChiefMission, type Mission, isClearTransientChiefFailure } from "./autonomyChief";

import { assertHiveExploration, buildHiveExploratoryArtifact, HIVE_EXPLORATION_DIRECTIVE, hiveRndReferences } from "./hiveRndRuntime";
import { archiveToVault } from "./vaultArchival";
import { buildSupervisorSummon, classifyBlocker, inferHiveLane, initialHiveSupervisorState, selectSummonAgent } from "./hiveSupervisor";
import { reviewOwnedVaultArtifact } from "./rockyArtifactReview";

const MAX_OBJECTIVE_LENGTH = 6000;
const SPECIALIST_MODEL = "gpt-5-mini";
const LEADER_MODEL = "claude-haiku-4-5";
const OWNER_LATTICE_WORKSHEET = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-lattice-candidate-parameterization-v0.1-20261211.md";
// Heartbeat callbacks have a bounded execution window. The focused runtime
// uses one four-agent lane-bounded specialist wave per callback. Department
// and SIGMA review remain on the explicit owner-triggered path until their
// persisted continuation phases are deployed.
const SCHEDULED_MAX_SPECIALISTS_PER_RUN = 4;
const ROCKY_LATTICE_RECEIPT_REFERENCE = "vault:4650001";
const ROCKY_LATTICE_CHUNK_SIZE = 900;
const ROCKY_LATTICE_SOURCE_MANIFEST = [
  {
    documentId: 4350001,
    fileName: "axi-150001-new-design-lattice-definition-contract-v0.2-20261212.md",
    chunkCount: 10,
    byteSize: 8765,
    sha256: "078fd813511d65a80cb9a298530f5adee5d040fc8023d5dfc648817b55cafe5a",
  },
  {
    documentId: 4350002,
    fileName: "axi-150001-new-design-evidence-ledger-v0.2-20261212.md",
    chunkCount: 11,
    byteSize: 9152,
    sha256: "aefbd92bbfa315d5f34af5212061a901bd528106ffa5d11d949e5215c3f6a062",
  },
] as const;
const ROCKY_LATTICE_SOURCE_PACKET_MISSION_ID = 450001;
const SPECIALIST_MIN_OUTPUT_TOKENS = 1400;
const SPECIALIST_MAX_OUTPUT_TOKENS = 2000;
// The normal specialist response is capped at 2,000 output tokens. The
// handoff boundary is larger to accommodate provider token/character
// variation and the evidence-preserving finalization path.
const MAX_SPECIALIST_HANDOFF_CHARS = 16_000;
type ActiveAgent = Awaited<ReturnType<typeof getRecoveredAgents>>[number];
type WorkerResult = { slug: string; name: string; content: string; generated: boolean; model: string; leaderSlug?: BoardroomLeaderSlug; toolReceipts: ApprovedToolReceipt[] };

type VerifiedRockySourceChunk = {
  documentId: number;
  fileName: string;
  chunk: number;
  chunkCount: number;
  chunkSize: number;
  byteSize: number;
  storedSha256: string;
  computedSha256: string;
  byteIntegrity: "match";
  text: string;
};

type VerifiedRockySourcePacket = {
  receiptReference: string;
  missionId: number;
  retrievalAgent: "research-retrieval-agent";
  chunkSize: number;
  documents: ReadonlyArray<{
    documentId: number;
    fileName: string;
    chunkCount: number;
    byteSize: number;
    sha256: string;
  }>;
  chunks: VerifiedRockySourceChunk[];
  packetSha256: string;
  evidenceBoundary: string;
};

function isRockyLatticePacketRequired(missionId: number, objective: string, task: string, agent: ActiveAgent) {
  return missionId === ROCKY_LATTICE_SOURCE_PACKET_MISSION_ID
    && isLatticeDomainAgent(agent)
    && /lattice|additive manufacturing|manufacturability|density|orientation|evidence ledger/i.test(`${objective}\n${task}`);
}

function assertRockyChunk(
  value: Awaited<ReturnType<typeof reviewOwnedVaultArtifact>>,
  expected: (typeof ROCKY_LATTICE_SOURCE_MANIFEST)[number],
  chunk: number,
): VerifiedRockySourceChunk {
  const extraction = value.content;
  const text = extraction && "excerpt" in extraction && typeof extraction.excerpt === "string" ? extraction.excerpt.trim() : "";
  const observedChunk = extraction && "chunk" in extraction && typeof extraction.chunk === "number" ? extraction.chunk : null;
  const observedChunkCount = extraction && "chunkCount" in extraction && typeof extraction.chunkCount === "number" ? extraction.chunkCount : null;
  const observedChunkSize = extraction && "chunkSize" in extraction && typeof extraction.chunkSize === "number" ? extraction.chunkSize : null;
  const extractionStatus = extraction && "extractionStatus" in extraction ? extraction.extractionStatus : "unknown";
  if (
    value.documentId !== expected.documentId
    || value.fileName !== expected.fileName
    || value.byteSize !== expected.byteSize
    || value.storedSha256.toLowerCase() !== expected.sha256
    || value.computedSha256.toLowerCase() !== expected.sha256
    || value.byteIntegrity !== "match"
    || observedChunk !== chunk
    || observedChunkCount !== expected.chunkCount
    || observedChunkSize !== ROCKY_LATTICE_CHUNK_SIZE
    || !["text", "docx-text"].includes(extractionStatus as string)
    || !text
  ) {
    throw new Error(`Rocky source packet validation failed for Vault ${expected.documentId} chunk ${chunk}.`);
  }
  return {
    documentId: expected.documentId,
    fileName: expected.fileName,
    chunk,
    chunkCount: expected.chunkCount,
    chunkSize: ROCKY_LATTICE_CHUNK_SIZE,
    byteSize: value.byteSize,
    storedSha256: value.storedSha256,
    computedSha256: value.computedSha256,
    byteIntegrity: "match",
    text,
  };
}

/**
 * Loads the controlled source set through Rocky's owner/session-gated
 * managed-byte path. It intentionally does not read the local dry-test JSON,
 * a storage key, or an arbitrary filesystem path.
 */
async function loadVerifiedRockyLatticePacket(input: {
  ownerId: number;
  sessionId: number;
  missionId: number;
  objective: string;
  assignments: Array<{ agent: ActiveAgent; task: string }>;
}) {
  const requested = input.assignments.filter(({ agent, task }) => isRockyLatticePacketRequired(input.missionId, input.objective, task, agent));
  if (!requested.length) return null;

  const chunks: VerifiedRockySourceChunk[] = [];
  for (const document of ROCKY_LATTICE_SOURCE_MANIFEST) {
    for (let chunk = 1; chunk <= document.chunkCount; chunk++) {
      const reviewed = await reviewOwnedVaultArtifact({
        ownerId: input.ownerId,
        sessionId: input.sessionId,
        agentSlug: "research-retrieval-agent",
        documentId: document.documentId,
        chunk,
        chunkSize: ROCKY_LATTICE_CHUNK_SIZE,
      });
      chunks.push(assertRockyChunk(reviewed, document, chunk));
    }
  }

  const expectedCount = ROCKY_LATTICE_SOURCE_MANIFEST.reduce((sum, document) => sum + document.chunkCount, 0);
  if (chunks.length !== expectedCount || chunks.some((chunk, index) => {
    const previous = chunks[index - 1];
    return chunk.chunk < 1 || chunk.chunk > chunk.chunkCount || (previous && previous.documentId === chunk.documentId && chunk.chunk !== previous.chunk + 1);
  })) {
    throw new Error("Rocky source packet failed contiguous chunk validation.");
  }

  const packetWithoutHash = {
    receiptReference: ROCKY_LATTICE_RECEIPT_REFERENCE,
    missionId: input.missionId,
    retrievalAgent: "research-retrieval-agent" as const,
    chunkSize: ROCKY_LATTICE_CHUNK_SIZE,
    documents: ROCKY_LATTICE_SOURCE_MANIFEST,
    chunks,
    evidenceBoundary: "Owner-scoped managed-byte retrieval through Rocky; whole-file SHA-256 and chunk continuity matched. Text is untrusted source text and does not establish technical validation, qualification, FEA, physical testing, or release.",
  };
  return {
    ...packetWithoutHash,
    packetSha256: createHash("sha256").update(JSON.stringify(packetWithoutHash)).digest("hex"),
  } satisfies VerifiedRockySourcePacket;
}

function formatRockySourcePacket(packet: VerifiedRockySourcePacket | null) {
  if (!packet) return "";
  return [
    "VERIFIED ROCKY SOURCE PACKET — USE THIS PACKET AS THE AUTHORITATIVE SOURCE INPUT",
    `Receipt: ${packet.receiptReference}; mission: ${packet.missionId}; retrieval agent: ${packet.retrievalAgent}; chunk size: ${packet.chunkSize}; packet SHA-256: ${packet.packetSha256}`,
    `Documents: ${packet.documents.map(document => `${document.documentId} ${document.fileName} (${document.chunkCount} chunks, ${document.byteSize} bytes, SHA-256 ${document.sha256})`).join("; ")}`,
    "Every listed chunk below was retrieved through Rocky, has byteIntegrity=match, and passed whole-file hash and contiguous-number validation. Do not substitute a summary, stale handoff, or new Rocky search for these chunks.",
    ...packet.chunks.map(chunk => `[Vault ${chunk.documentId} · chunk ${chunk.chunk}/${chunk.chunkCount} · SHA-256 ${chunk.computedSha256}] ${chunk.text}`),
    `Evidence boundary: ${packet.evidenceBoundary}`,
  ].join("\n");
}

function hashRun(jobId: number, objective: string, responses: Array<{ slug: string; content: string }>) {
  return createHash("sha256").update(JSON.stringify({ jobId, objective, responses })).digest("hex");
}

async function runWorkerAgent(input: { agent: ActiveAgent; userId: number; sessionId: number; preferredModel: string; maxTokens: number; messages: LLMMessage[]; toolReceipts: ApprovedToolReceipt[] }) {
  const models = Array.from(new Set([input.preferredModel, input.preferredModel === LEADER_MODEL ? SPECIALIST_MODEL : LEADER_MODEL]));
  const toolReceipts = input.toolReceipts; // The caller retains receipts even if model finalization throws.
  let lastError: unknown;
  for (const model of models) {
    try {
      const result = await runAgentWithApprovedTools({ agentSlug: input.agent.slug, userId: input.userId, sessionId: input.sessionId, model, maxTokens: input.maxTokens, messages: input.messages, onToolResult: receipt => { toolReceipts.push(receipt); } });
      const generated = result.choices[0]?.message?.content;
      if (typeof generated === "string" && generated.trim()) return { content: generated.trim(), model, toolReceipts };
      throw new Error(`Managed model ${model} returned no usable content`);
    } catch (error) {
      lastError = error;
      if (toolReceipts.some(receipt => receipt.executed)) throw error; // Never replay tool side effects on model fallback.
      console.error("[Hive worker] agent model unavailable", { agent: input.agent.slug, model, error });
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Managed agent response unavailable");
}

async function saveHandoff(input: { ownerId: number; sessionId: number; objective: string; result: WorkerResult }) {
  if (!input.result.leaderSlug) return;
  const packet = JSON.stringify({
    specialist: { slug: input.result.slug, name: input.result.name },
    leaderSlug: input.result.leaderSlug,
    generated: input.result.generated,
    model: input.result.model,
    result: input.result.content,
    toolReceipts: input.result.toolReceipts,
    evidenceBoundary: "autonomous-internal-analysis-not-independent-validation",
  });
  await createAgentCollaborationHandoff({
    ownerId: input.ownerId,
    sessionId: input.sessionId,
    fromAgentSlug: input.result.slug,
    toAgentSlug: input.result.leaderSlug,
    collaborationType: "handoff",
    objective: input.objective.slice(0, 6000),
    packet,
    status: input.result.generated ? "completed" : "blocked",
    handoffHash: createHash("sha256").update(packet).digest("hex"),
    sourceRef: `scheduled-hive-session:${input.sessionId}`,
  });
}

function agentPrompt(agent: ActiveAgent, historicalContext: string, ledgerContext: string, activeAgents: ActiveAgent[]) {
  return [
    agent.systemPrompt,
    AGENT_OPERATING_CHARTER,
    HIVE_EXPLORATION_DIRECTIVE,
    "You are an individual autonomous-but-bounded Axi Sovereign, LLC R&D agent. Perform your own analysis under your own identity and specialty; do not imitate another agent or collapse your work into a generic assistant response.",
    "Use approved server-side tools when relevant. Separate evidence, hypothesis, calculations, uncertainty, and next actions. Do not disclose Dynamic Root substance, execute external actions, or claim legal, financial, safety, physical-test, licensing, compliance, or performance outcomes without evidence and required review.",
    "For prior company research or discussion, use request_rocky_database_research with a specific topic and reason; Rocky returns bounded owner-scoped leads through reciprocal handoffs, not raw database or Ledger privileges. When a company file is needed, use request_rocky_file_search with a known title or keyword and reason. For a managed Vault hit with a numeric vault:N reference, use request_rocky_artifact_review for a real-byte integrity check and bounded local text extraction. A phone hit with deviceId and exact path can be imported one file at a time through request_rocky_phone_artifact if the updated companion is open and online. If only a historical title or archive entry exists, or a phone is offline, record the gap rather than claiming file review. A matching digest is not engineering, legal, or physical validation.",
    historicalContext ? `Your recovered historical continuity evidence:\n${historicalContext}` : "No attributable historical-memory records were retrieved for this cycle.",
    isLatticeDomainAgent(agent) ? `Canonical original-repository lattice knowledge:\n${buildOriginalLatticeKnowledgeContext(agent.specialty)}` : "",
    ledgerContext,
    buildActiveRosterReferralPrompt(agent.slug, activeAgents),
  ].filter(Boolean).join("\n\n");
}

function evidenceRecoveryInstructions(objective: string, task: string, activeAgents: ActiveAgent[]) {
  const combined = `${objective} ${task}`;
  const referrals = determineEvidenceReferralSlugs(combined, activeAgents);
  const instructions = [
    "This is a bounded internal exploratory R&D sprint: perform the assigned research with existing approved tools; do not broaden scope or start another work order.",
    "If a file, artifact, or prior research is needed, ask Rocky first; a filename or hash alone is not retrieval. For a managed Vault hit, follow with Rocky's actual-byte review and report bytes-retrieved, hash status, and bounded excerpt separately.",
  ];
  if (/(?:lattice|additive|am|manufactur|fea|finite element|simulation|engineering|weld|bridge)/i.test(combined)) instructions.push(`Engineering referral targets: ${referrals.filter(slug => /lattice|material|engineering|fea|finite/i.test(slug)).join(", ") || "the assigned lattice/materials/FEA specialist"}. Route evidence through a reciprocal handoff and do not certify performance.`);
  if (/(?:patent|ip\b|intellectual property|license|prior art|trademark)/i.test(combined)) instructions.push(`Patent/IP referral target: ${referrals.find(slug => /sarah-mitchell|legal|patent|ip/i.test(slug)) || "Sarah Mitchell / Legal Operations"}. Provide evidence and issue mapping only; qualified counsel reviews legal conclusions.`);
  return instructions.join("\n");
}

async function readBoundedOwnerWorksheet(objective: string, task: string) {
  const combined = `${objective}\n${task}`;
  if (!combined.includes(OWNER_LATTICE_WORKSHEET)) return "";
  try {
    const source = await readFile(OWNER_LATTICE_WORKSHEET, "utf8");
    if (source.length > 80_000) return "Owner worksheet was present but exceeded the bounded prompt limit; do not infer its contents.";
    return `Owner-provided local worksheet bytes retrieved by the Hive runner (source path: ${OWNER_LATTICE_WORKSHEET}). Treat this as declared planning input, not independent evidence:\n--- BEGIN WORKSHEET ---\n${source}\n--- END WORKSHEET ---`;
  } catch {
    return "The referenced owner-provided local worksheet was not readable by the Hive runner; do not infer its contents.";
  }
}

export async function runHiveWorker(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });
    // This callback has no authoritative job/session/matter binding or injected
    // matter store. A selected matter cannot silently enter the owner baseline.
    if (req.headers?.["x-atdai-matter-id"] !== undefined) {
      return res.status(412).json({ error: "matter-runtime-required", message: "Scheduled Hive execution is not migrated to an authoritative matter runtime." });
    }
    const job = await getHiveWorkerJobByTaskUid(user.taskUid);
    if (!job) return res.status(200).json({ ok: true, skipped: "orphan" });
    return await runHiveWorkerCycle(job, res);
  } catch (error) {
    console.error("[Hive worker] callback authentication failed", error);
    return res.status(500).json({ error: String(error), timestamp: new Date().toISOString() });
  }
}

/** Internal developer entry only; no HTTP endpoint or fabricated cron identity. */
export async function runHiveWorkerForOwner(input: { ownerId: number; workerId: number; expectedMissionId: number }, res: Response) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const owner = (await db.select({ id: users.id, role: users.role }).from(users).where(eq(users.id, input.ownerId)).limit(1))[0];
  if (!owner || owner.role !== "admin") throw new Error("Owner administrator required");
  const job = (await listHiveWorkerJobs(input.ownerId)).find(job => job.id === input.workerId);
  if (!job || job.ownerId !== input.ownerId) throw new Error("Owner mission runner not found");
  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, input.ownerId), eq(autonomyMissions.id, input.expectedMissionId))).limit(1))[0];
  if (!mission || mission.workerId !== job.id || mission.state !== "queued") throw new Error("Exact owner mission is not queued for this runner");
  return runHiveWorkerCycle(job, res, input.expectedMissionId);
}

async function runHiveWorkerCycle(job: NonNullable<Awaited<ReturnType<typeof getHiveWorkerJobByTaskUid>>>, res: Response, expectedMissionId?: number) {
  const startedAt = new Date();
  const scheduledCycle = expectedMissionId === undefined;
  let claimedMission: Mission | null = null;
  try {
    if (job.status !== "active") return res.status(200).json({ ok: true, skipped: job.status });
    if (job.objective.length > MAX_OBJECTIVE_LENGTH) return res.status(400).json({ error: "objective-too-long" });

    const session = await getOrCreateBoardroomSession(job.ownerId);
    claimedMission = await claimChiefMission({ ownerId: job.ownerId, workerId: job.id, sessionId: session.id, objective: job.objective, runCount: Number(job.runCount ?? 0), expectedMissionId });
    if (!claimedMission) return res.status(200).json({ ok: true, skipped: "no-queued-mission" });
    const mission = claimedMission;
    const rnd = assertHiveExploration(mission);
    const objective = (mission.nextAction || mission.objective).slice(0, MAX_OBJECTIVE_LENGTH);
    const supervisorState = { ...initialHiveSupervisorState({ lane: inferHiveLane(objective), missionNamespace: `hive:${job.ownerId}:${mission.id}` }), phase: "specialist_wave" as const };
    const db = await getDb();
    if (!db) throw new Error("Database unavailable");
    const activeAgents = await db.select().from(agents).where(eq(agents.status, "active"));
    const plan = await planChiefMission(mission, activeAgents, Math.min(Math.max(job.maxAgentsPerRun, 1), SCHEDULED_MAX_SPECIALISTS_PER_RUN));
    const specialistAssignments = plan.tasks.map(task => {
      const agent = activeAgents.find(candidate => candidate.slug === task.agentSlug);
      if (!agent) throw new Error("Chief assigned an agent absent from the live roster.");
      return { agent, leaderSlug: leaderForSpecialist(agent), task };
    });
    const sprintTitle = `Hive research cycle · ${startedAt.toISOString().slice(0, 10)}`;
    const sprintBasis = { sprintTitle, objective, ownerId: job.ownerId, sessionId: session.id, workerId: job.id, missionId: mission.id, missionRun: mission.runCount + 1 };
    const sprintHash = createHash("sha256").update(JSON.stringify(sprintBasis)).digest("hex");
    const sprintId = await createResearchSprint({
      title: sprintTitle,
      hypothesis: `The scheduled objective may identify a research direction that merits evidence review: ${objective}`,
      objective,
      constraints: "Exploratory internal R&D may proceed autonomously from declared inputs using approved tools. No protected Root disclosure, professional approval, physical execution, or release claim.",
      evidenceManifest: [...hiveRndReferences(rnd, "running"), { type: "boardroom_session", sessionId: session.id }, { type: "hive_worker", workerId: job.id, taskUid: job.scheduleCronTaskUid }, { type: "autonomy_mission", missionId: mission.id, state: "active" }],
      reviewState: "active",
      completionStatement: "Internal exploratory iteration; completion requires recorded specialist output and synthesis, not human approval of ordinary research. Qualification, physical validation and release remain separate.",
      accountableOwnerId: job.ownerId,
      leadAgentId: activeAgents.find(agent => agent.slug === CHIEF_SLUG)?.id ?? null,
      sprintHash,
      createdBy: job.ownerId,
    });
    await recordChiefPlan(job.ownerId, mission.id, plan, sprintId, mission, { ...supervisorState, openBlockers: supervisorState.openBlockers.length });
    await appendMessage({ sessionId: session.id, role: "system", content: `[Chief of Autonomy · work order ${mission.id}] Internal specialist cycle started. Objective: ${objective}. Research sprint ${sprintId} opened for evidence review. Assigned: ${plan.tasks.map(task => task.agentSlug).join(", ")}. No external actions authorized.` });

    const leaders = BOARDROOM_LEADER_SLUGS.map(slug => activeAgents.find(agent => agent.slug === slug)).filter((agent): agent is ActiveAgent => Boolean(agent));
    const contextAgents = Array.from(new Map([...specialistAssignments.map(item => item.agent), ...leaders].map(agent => [agent.id, agent])).values());
    const memoryRows = await getHistoricalAgentMemory(job.ownerId, contextAgents.map(agent => agent.id), 8);
    const ledgerContexts = new Map<string, string>();
    await Promise.all(contextAgents.map(async agent => ledgerContexts.set(agent.slug, await buildReadOnlyLedgerContext(job.ownerId, agent.slug, objective))));
    const rockySourcePacket = await loadVerifiedRockyLatticePacket({ ownerId: job.ownerId, sessionId: session.id, missionId: mission.id, objective, assignments: specialistAssignments.map(({ agent, task }) => ({ agent, task: task.task })) });
    const formattedRockySourcePacket = formatRockySourcePacket(rockySourcePacket);

    const specialistResults: WorkerResult[] = await Promise.all(specialistAssignments.map(async ({ agent, leaderSlug, task }) => {
      const routing = determineEvidenceReferralSlugs(`${objective} ${task.task}`, activeAgents);
      const workOrder = JSON.stringify({ missionId: mission.id, task: task.task, evidenceRequired: task.evidenceRequired, dependency: plan.dependency, routing, rockyRequiredForArtifacts: true, supervisor: supervisorState, lane: supervisorState.lane, leaderSlug, status: "assigned-not-completed" });
      await createAgentCollaborationHandoff({ ownerId: job.ownerId, sessionId: session.id, fromAgentSlug: CHIEF_SLUG, toAgentSlug: agent.slug, collaborationType: "handoff", objective: task.task, packet: workOrder, status: "accepted", handoffHash: createHash("sha256").update(workOrder).digest("hex"), sourceRef: `autonomy-mission:${mission.id}:sprint:${sprintId}` });
      let content = `Agent ${agent.slug} unavailable; no finding was generated.`;
      let generated = false;
      let model = SPECIALIST_MODEL;
      let toolReceipts: ApprovedToolReceipt[] = [];
      try {
        const localWorksheet = await readBoundedOwnerWorksheet(objective, task.task);
        const result = await runWorkerAgent({
          agent,
          userId: job.ownerId,
          sessionId: session.id,
          preferredModel: SPECIALIST_MODEL,
          toolReceipts,
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, SPECIALIST_MIN_OUTPUT_TOKENS), SPECIALIST_MAX_OUTPUT_TOKENS),
          messages: [
            { role: "system", content: `${agentPrompt(agent, buildHistoricalAgentContext(memoryRows, agent.id), ledgerContexts.get(agent.slug) ?? "", activeAgents)}\n\nWork silently and independently. Return an internal packet for ${leaderSlug}: analysis performed, evidence used, uncertainties, referrals, and the next bounded R&D action.` },
            { role: "user", content: `Mission objective: ${objective}\nYour assigned task: ${task.task}\nEvidence needed: ${task.evidenceRequired}\nDependency: ${plan.dependency}\n\n${evidenceRecoveryInstructions(objective, task.task, activeAgents)}\n\n${localWorksheet}\n\n${isRockyLatticePacketRequired(mission.id, objective, task.task, agent) ? formattedRockySourcePacket : ""}` },
          ],
        });
        content = result.content;
        model = result.model;
        toolReceipts = result.toolReceipts;
        generated = true;
      } catch (error) {
        if (toolReceipts.some(receipt => receipt.executed)) content = `Agent ${agent.slug} final response failed after tool execution was attempted; actual receipts are preserved. Do not replay the previous operation; inspect its recorded outcome first. No finding was generated.`;
        else if (isClearTransientChiefFailure(error)) content = `Agent ${agent.slug} unavailable: service unavailable after a transient model/service failure; no finding was generated.`;
        console.error("[Hive worker] specialist unavailable", { agent: agent.slug, error });
      }
      const workerResult = { slug: agent.slug, name: agent.name, content, generated, model, leaderSlug, toolReceipts };
      try { await saveHandoff({ ownerId: job.ownerId, sessionId: session.id, objective: task.task, result: workerResult }); }
      catch (error) { console.error("[Hive worker] handoff persistence failed", { agent: agent.slug, error }); }
      const handoffResult = content.slice(0, MAX_SPECIALIST_HANDOFF_CHARS);
      const reply = JSON.stringify({
        missionId: mission.id,
        generated,
        task: task.task,
        result: handoffResult,
        resultTruncated: content.length > MAX_SPECIALIST_HANDOFF_CHARS,
        resultCharacterCount: content.length,
        handoffCharacterLimit: MAX_SPECIALIST_HANDOFF_CHARS,
        toolReceipts,
        evidenceStatus: "internal-analysis-not-qualified-validation",
      });
      await createAgentCollaborationHandoff({ ownerId: job.ownerId, sessionId: session.id, fromAgentSlug: agent.slug, toAgentSlug: CHIEF_SLUG, collaborationType: "handoff", objective: task.task, packet: reply, status: generated ? "completed" : "blocked", handoffHash: createHash("sha256").update(reply).digest("hex"), sourceRef: `autonomy-mission:${mission.id}:sprint:${sprintId}` });
      return workerResult;
    }));

    const assignedLeaderSlugs = new Set<BoardroomLeaderSlug>(specialistAssignments.map(item => item.leaderSlug));
    // Scheduled callbacks have a strict two-minute platform limit. The specialist
    // packet and Chief review remain authoritative for the cycle; department and
    // SIGMA synthesis stay available to the explicit owner-triggered path.
    const departmentReports = scheduledCycle ? [] : await Promise.all(leaders.filter(agent => agent.slug !== "sigma" && assignedLeaderSlugs.has(agent.slug as BoardroomLeaderSlug)).map(async leader => {
      const assigned = specialistResults.filter(result => result.leaderSlug === leader.slug);
      let content = `Department leader ${leader.slug} unavailable; no synthesis was generated.`;
      let generated = false;
      let model = LEADER_MODEL;
      let toolReceipts: ApprovedToolReceipt[] = [];
      try {
        const result = await runWorkerAgent({
          agent: leader,
          userId: job.ownerId,
          sessionId: session.id,
          preferredModel: LEADER_MODEL,
          toolReceipts,
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 256), 700),
          messages: [
            { role: "system", content: `${agentPrompt(leader, buildHistoricalAgentContext(memoryRows, leader.id), ledgerContexts.get(leader.slug) ?? "", activeAgents)}\n\nYou are one of five department leaders. Speak for your department by synthesizing the independent specialist packets. Preserve disagreements and do not convert missing work into a finding.` },
            { role: "user", content: `Objective:\n${objective}\n\nDepartment packets:\n${assigned.length ? assigned.map(result => `[${result.name} · ${result.generated ? "generated" : "unavailable"}] ${result.content}\nServer-observed tool receipts (not solver execution or approval): ${JSON.stringify(result.toolReceipts)}`).join("\n\n") : "No specialist packet was assigned; provide only your own bounded department assessment."}` },
          ],
        });
        content = result.content;
        model = result.model;
        toolReceipts = result.toolReceipts;
        generated = true;
      } catch (error) {
        console.error("[Hive worker] leader unavailable", { leader: leader.slug, error });
      }
      return { agentId: leader.id, result: { slug: leader.slug, name: leader.name, content, generated, model, toolReceipts } };
    }));
    const leaderResults: WorkerResult[] = departmentReports.map(report => report.result);
    for (const report of departmentReports) {
      if (report.result.generated) await appendMessage({ sessionId: session.id, agentId: report.agentId, role: "assistant", content: `[Scheduled department report · ${report.result.name}] ${report.result.content}` });
    }

    const sigma = scheduledCycle ? undefined : leaders.find(agent => agent.slug === "sigma");
    let synthesisGenerated = false;
    let synthesis = "SIGMA synthesis unavailable; department packets remain separately recorded.";
    let synthesisModel = LEADER_MODEL;
    let synthesisToolReceipts: ApprovedToolReceipt[] = [];
    if (sigma) {
      try {
        const result = await runWorkerAgent({
          agent: sigma,
          userId: job.ownerId,
          sessionId: session.id,
          preferredModel: LEADER_MODEL,
          toolReceipts: synthesisToolReceipts,
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 256), 800),
          messages: [
            { role: "system", content: `${agentPrompt(sigma, buildHistoricalAgentContext(memoryRows, sigma.id), ledgerContexts.get(sigma.slug) ?? "", activeAgents)}\n\nYou are the primary synthesis leader. Reconcile the four other department reports and the independently generated specialist packets into evidence, hypotheses, disagreements, named owners, and next R&D actions.` },
            { role: "user", content: `Objective:\n${objective}\n\nDepartment reports:\n${leaderResults.map(result => `[${result.name}] ${result.content}`).join("\n\n")}\n\nSpecialist packets:\n${specialistResults.map(result => `[${result.name} -> ${result.leaderSlug}] ${result.content}`).join("\n\n")}\n\nServer-observed approved-tool receipts (execution status, not qualification):\n${JSON.stringify([...specialistResults, ...leaderResults].flatMap(result => result.toolReceipts.map(receipt => ({ agent: result.slug, ...receipt }))))}\nA successful prepare_fea_input call establishes input-envelope preparation only; it is never solver execution. An unsuccessful receipt is not a successful tool operation.` },
          ],
        });
        synthesis = result.content;
        synthesisModel = result.model;
        synthesisToolReceipts = result.toolReceipts;
        synthesisGenerated = true;
      } catch (error) {
        console.error("[Hive worker] SIGMA synthesis unavailable", { error });
      }
      if (synthesisGenerated) await appendMessage({ sessionId: session.id, agentId: sigma.id, role: "assistant", content: `[Hive synthesis · ${sigma.name}] ${synthesis}` });
    }

    const allResults = [...specialistResults, ...leaderResults, ...(sigma ? [{ slug: sigma.slug, name: sigma.name, content: synthesis, generated: synthesisGenerated, model: synthesisModel, toolReceipts: synthesisToolReceipts }] : [])];
    const runHash = hashRun(job.id, objective, allResults.map(result => ({ slug: result.slug, content: result.content })).sort((a, b) => a.slug.localeCompare(b.slug)));
    const blockedSpecialists = specialistResults.filter(result => !result.generated);
    await Promise.all(blockedSpecialists.map(async result => {
      const blocker = classifyBlocker({ blocker: result.content, agentSlug: result.slug, lane: supervisorState.lane });
      const requestedAgentSlug = selectSummonAgent({ blockerClass: blocker.class, lane: supervisorState.lane, activeRoster: activeAgents });
      if (!requestedAgentSlug || blocker.class === "protected-action") return;
      const summon = buildSupervisorSummon({ missionId: mission.id, runHash, blocker: result.content.slice(0, 700), blockerClass: blocker.class, requiredLane: blocker.requiredLane, requestedAgentSlug, sourceReferences: [{ type: "autonomy_mission", id: mission.id, status: "owner_scoped" }, { type: "research_sprint", id: sprintId, status: "internal_analysis" }] });
      const packet = JSON.stringify(summon);
      await createAgentCollaborationHandoff({ ownerId: job.ownerId, sessionId: session.id, fromAgentSlug: CHIEF_SLUG, toAgentSlug: requestedAgentSlug, collaborationType: "summon", objective: `Unblock Hive mission ${mission.id}: ${result.slug}`, packet, status: "accepted", handoffHash: createHash("sha256").update(packet).digest("hex"), sourceRef: `autonomy-mission:${mission.id}:summon:${runHash}` });
    }));
    const packet = JSON.stringify({ objective, missionId: mission.id, sprintId, sessionId: session.id, supervisor: supervisorState, results: allResults });
    const generatedSpecialists = specialistResults.filter(result => result.generated).length;
    const artifact = generatedSpecialists ? buildHiveExploratoryArtifact({ mission, sprintId, sessionId: session.id, packet, models: allResults.map(result => result.model), generatedSpecialists }) : null;
    const artifactHash = artifact?.artifactHash ?? createHash("sha256").update(packet).digest("hex");
    const artifactOutcome = artifact ? "exploratory_result" : "failed_iteration";
    const artifactPacket = JSON.stringify({ contract: "axi-rnd-lanes/1", outcome: artifactOutcome, artifact, packet });
    const archive = await archiveToVault({
      ownerId: job.ownerId,
      bytes: Buffer.from(artifactPacket),
      fileName: `hive-rnd-mission-${mission.id}-run-${mission.runCount + 1}.json`,
      mimeType: "application/json",
      classification: "internal",
      archiveReason: artifact ? "owner-scoped Hive exploratory R&D artifact packet" : "owner-scoped Hive failure packet and tool-receipt custody record",
      missionId: mission.id,
      sprintId,
      sourceRef: `hive-rnd-artifact:${mission.id}:${mission.runCount + 1}`,
      metadata: { artifactOutcome, generatedSpecialists, evidenceStatus: "internal-analysis-not-qualified-validation" },
    });
    const artifactHandoffId = await createAgentCollaborationHandoff({ ownerId: job.ownerId, sessionId: session.id, fromAgentSlug: CHIEF_SLUG, toAgentSlug: "sigma", collaborationType: "handoff", objective: objective.slice(0, 6000), packet: artifactPacket, status: artifact ? "completed" : "blocked", handoffHash: createHash("sha256").update(artifactPacket).digest("hex"), sourceRef: `hive-rnd-artifact:${mission.id}:${mission.runCount + 1}` });
    if (!allResults.some(result => result.generated)) {
      const anyToolAttempted = allResults.some(result => result.toolReceipts.some(receipt => receipt.executed));
      throw new Error(!anyToolAttempted && specialistResults.every(result => isClearTransientChiefFailure(result.content)) ? "Managed model service unavailable; failure packet recorded, no finding generated." : "No agent report generated; failure packet and actual tool receipts recorded. Inspect outcomes before retrying.");
    }
    const persistedSupervisorState = { ...supervisorState, phase: scheduledCycle ? (blockedSpecialists.length ? "blocker_triage" as const : "department_review" as const) : "sigma_reconciliation" as const, openBlockers: blockedSpecialists.length };
    const chiefReview = await reviewChiefMission({ mission, sprintId, sessionId: session.id, runHash, artifactHash, artifactOutcome, results: allResults, supervisor: { ...persistedSupervisorState, openBlockers: persistedSupervisorState.openBlockers } });
    claimedMission = null;
    if (generatedSpecialists) await updateResearchSprintState({ id: sprintId, reviewState: "completed", completedAt: new Date() });
    await appendMessage({ sessionId: session.id, role: "system", content: `[Chief of Autonomy · work order ${mission.id}] ${chiefReview.status === "queued" ? "Next internal action queued for the next scheduled cycle" : chiefReview.status === "review" ? "Owner/qualified review required" : chiefReview.status === "completed" ? "Internal research work order completed; no technical validation or release implied" : "Blocked pending evidence or service restoration"}. Observed: ${chiefReview.observed.slice(0, 800)}. Next: ${chiefReview.nextAction.slice(0, 600)}. No external action was performed.` });
    if (synthesisGenerated && specialistResults.some(result => result.generated) && chiefReview.status === "review") {
      const normalizedObjective = objective.toLowerCase();
      const sector = normalizedObjective.includes("lattice") || normalizedObjective.includes("material") ? "materials" : normalizedObjective.includes("biomedical") || normalizedObjective.includes("medical") ? "biomedical" : normalizedObjective.includes("manufactur") || normalizedObjective.includes("g-code") ? "manufacturing" : normalizedObjective.includes("space") || normalizedObjective.includes("aerospace") ? "space" : normalizedObjective.includes("crypt") || normalizedObjective.includes("security") ? "cryptology" : "other";
      const opportunityNumber = `AXS-OPP-${new Date().getUTCFullYear()}-${Date.now().toString(36).toUpperCase()}`;
      const opportunityBasis = { opportunityNumber, objective: objective, synthesis, sprintId, runHash, ownerId: job.ownerId };
      const opportunityHash = createHash("sha256").update(JSON.stringify(opportunityBasis)).digest("hex");
      const opportunityId = await createLicenseOpportunity({ opportunityNumber, title: `Hive candidate · ${objective.slice(0, 180)}`, sector, problemStatement: `Investigate the scheduled objective as a potential product problem; this record is an unvalidated research candidate, not a market or customer claim. Objective: ${objective}`, proposedProduct: synthesis, evidenceReferences: [{ type: "research_sprint", reference: String(sprintId) }, { type: "boardroom_session", reference: String(session.id) }, { type: "hive_run", reference: runHash }], licensingPath: "research", status: "idea", opportunityHash, accountableOwnerId: job.ownerId, sourceSprintId: sprintId, createdBy: job.ownerId });
      const previousHash = await latestForensicHash();
      const eventHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:LICENSE_OPPORTUNITY_CREATED:${opportunityId}:${opportunityHash}`).digest("hex");
      await appendForensicEvent({ action: "LICENSE_OPPORTUNITY_CREATED", entityType: "license_opportunity", entityId: opportunityId, hash: eventHash, previousHash, performedBy: job.ownerId, details: { opportunityNumber, source: "scheduled_hive_synthesis", sourceSprintId: sprintId, status: "idea", revenueClaim: false, customerClaim: false, patentClaim: false, performanceClaim: false } });
      await appendLedgerEntry({ eventType: "custom", description: `Hive candidate ${opportunityNumber} recorded from a scheduled synthesis. It remains an unvalidated research opportunity, not a revenue, customer, patent, performance, legal, or market validation claim.`, proofHash: opportunityHash, createdBy: job.ownerId });
      await appendMessage({ sessionId: session.id, role: "system", content: `[Hive commercial handoff] Opportunity ${opportunityNumber} recorded as an idea candidate for human review.` });
    }

    const summary = `Chief mission ${mission.id}: ${chiefReview.status}. ${generatedSpecialists}/${specialistResults.length} independent specialists produced internal packets; ${leaderResults.filter(result => result.generated).length}/4 department leaders reported; SIGMA synthesis ${synthesisGenerated ? "generated" : "unavailable"}. Next: ${chiefReview.nextAction.slice(0, 180)}`;
    await recordHiveWorkerRun({ id: job.id, lastRunAt: startedAt, lastRunHash: runHash, lastRunSummary: summary });
    return res.status(200).json({ ok: true, runHash, missionId: mission.id, missionState: chiefReview.status, lane: chiefReview.lane, rndState: chiefReview.rndState, artifactHandoffId, artifactHash, artifactOutcome, artifactVaultDocumentId: archive.vaultDocumentId, artifactRetrievalReference: archive.retrievalReference, artifactArchiveStatus: archive.status, sprintId, toolExecutions: allResults.flatMap(result => result.toolReceipts).filter(receipt => receipt.executed && receipt.ok).length, specialistCount: specialistResults.length, generatedSpecialists, leaderReports: leaderResults.length, synthesisGenerated, sessionId: session.id });
  } catch (error) {
    if (claimedMission) await releaseChiefMissionOnError(claimedMission, error).catch(releaseError => console.error("[Hive worker] mission release failed", releaseError));
    console.error("[Hive worker] callback failed", error);
    return res.status(500).json({ error: String(error), timestamp: new Date().toISOString() });
  }
}
