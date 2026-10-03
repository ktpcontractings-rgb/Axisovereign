import type { Request, Response } from "express";
import { createHash } from "crypto";
import { invokeLLM, type LLMMessage } from "./_core/llm";
import { runAgentWithApprovedTools } from "./agentTools";
import { BOARDROOM_LEADER_SLUGS, buildActiveRosterReferralPrompt, selectRotatingHiveSpecialists, type BoardroomLeaderSlug } from "./agentHierarchy";
import { sdk } from "./_core/sdk";
import { appendForensicEvent, appendLedgerEntry, appendMessage, buildHistoricalAgentContext, buildReadOnlyLedgerContext, createAgentCollaborationHandoff, createLicenseOpportunity, createResearchSprint, getHistoricalAgentMemory, getHiveWorkerJobByTaskUid, getOrCreateBoardroomSession, getRecoveredAgents, latestForensicHash, recordHiveWorkerRun } from "./db";
import { buildOriginalLatticeKnowledgeContext, isLatticeDomainAgent } from "./originalLatticeKnowledge";
import { AGENT_OPERATING_CHARTER } from "./agentOperatingCharter";

const MAX_OBJECTIVE_LENGTH = 6000;
const SPECIALIST_MODEL = "gpt-5-mini";
const LEADER_MODEL = "claude-haiku-4-5";
type ActiveAgent = Awaited<ReturnType<typeof getRecoveredAgents>>[number];
type WorkerResult = { slug: string; name: string; content: string; generated: boolean; model: string; leaderSlug?: BoardroomLeaderSlug };

function hashRun(jobId: number, objective: string, responses: Array<{ slug: string; content: string }>) {
  return createHash("sha256").update(JSON.stringify({ jobId, objective, responses })).digest("hex");
}

async function runWorkerAgent(input: { agent: ActiveAgent; userId: number; sessionId: number; preferredModel: string; maxTokens: number; messages: LLMMessage[] }) {
  const models = Array.from(new Set([input.preferredModel, input.preferredModel === LEADER_MODEL ? SPECIALIST_MODEL : LEADER_MODEL]));
  let lastError: unknown;
  for (const model of models) {
    try {
      const result = await runAgentWithApprovedTools({ agentSlug: input.agent.slug, userId: input.userId, sessionId: input.sessionId, model, maxTokens: input.maxTokens, messages: input.messages });
      const generated = result.choices[0]?.message?.content;
      if (typeof generated === "string" && generated.trim()) return { content: generated.trim(), model };
      lastError = new Error(`Managed model ${model} returned no usable content`);
    } catch (error) {
      lastError = error;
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
    "You are an individual autonomous-but-bounded Axi Sovereign, LLC R&D agent. Perform your own analysis under your own identity and specialty; do not imitate another agent or collapse your work into a generic assistant response.",
    "Use approved server-side tools when relevant. Separate evidence, hypothesis, calculations, uncertainty, and next actions. Do not disclose Dynamic Root substance, execute external actions, or claim legal, financial, safety, physical-test, licensing, compliance, or performance outcomes without evidence and required review.",
    "When a specific company file is needed, use request_rocky_file_search with a filename keyword, vault or phone source, and reason. Rocky returns only bounded owner-scoped file-location metadata through reciprocal handoffs; if the phone is offline or content is unavailable, record the gap and do not claim file review or validation.",
    historicalContext ? `Your recovered historical continuity evidence:\n${historicalContext}` : "No attributable historical-memory records were retrieved for this cycle.",
    isLatticeDomainAgent(agent) ? `Canonical original-repository lattice knowledge:\n${buildOriginalLatticeKnowledgeContext(agent.specialty)}` : "",
    ledgerContext,
    buildActiveRosterReferralPrompt(agent.slug, activeAgents),
  ].filter(Boolean).join("\n\n");
}

export async function runHiveWorker(req: Request, res: Response) {
  const startedAt = new Date();
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid) return res.status(403).json({ error: "cron-only" });

    const job = await getHiveWorkerJobByTaskUid(user.taskUid);
    if (!job) return res.status(200).json({ ok: true, skipped: "orphan" });
    if (job.status !== "active") return res.status(200).json({ ok: true, skipped: job.status });
    if (job.objective.length > MAX_OBJECTIVE_LENGTH) return res.status(400).json({ error: "objective-too-long" });

    const session = await getOrCreateBoardroomSession(job.ownerId);
    const sprintTitle = `Hive research cycle · ${startedAt.toISOString().slice(0, 10)}`;
    const sprintBasis = { sprintTitle, objective: job.objective, ownerId: job.ownerId, sessionId: session.id, workerId: job.id };
    const sprintHash = createHash("sha256").update(JSON.stringify(sprintBasis)).digest("hex");
    const sprintId = await createResearchSprint({
      title: sprintTitle,
      hypothesis: `The scheduled objective may identify a research direction that merits evidence review: ${job.objective}`,
      objective: job.objective,
      constraints: "Evidence review required; no Dynamic Root substance, legal conclusion, financial commitment, physical execution, or unsupported performance claim.",
      evidenceManifest: [{ type: "boardroom_session", sessionId: session.id }, { type: "hive_worker", workerId: job.id, taskUid: user.taskUid }],
      reviewState: "active",
      completionStatement: "Open research item; completion requires human review and documented evidence.",
      accountableOwnerId: job.ownerId,
      leadAgentId: null,
      sprintHash,
      createdBy: job.ownerId,
    });
    await appendMessage({ sessionId: session.id, role: "system", content: `[Always-on Hive] Independent specialist cycle started for worker ${job.name}. Objective: ${job.objective}. Research sprint ${sprintId} opened for accountable review.` });

    const activeAgents = (await getRecoveredAgents()).filter(agent => agent.status === "active");
    const specialistAssignments = selectRotatingHiveSpecialists(activeAgents, job.objective, job.maxAgentsPerRun, Number(job.runCount ?? 0));
    const leaders = BOARDROOM_LEADER_SLUGS.map(slug => activeAgents.find(agent => agent.slug === slug)).filter((agent): agent is ActiveAgent => Boolean(agent));
    const contextAgents = Array.from(new Map([...specialistAssignments.map(item => item.agent), ...leaders].map(agent => [agent.id, agent])).values());
    const memoryRows = await getHistoricalAgentMemory(job.ownerId, contextAgents.map(agent => agent.id), 8);
    const ledgerContexts = new Map<string, string>();
    await Promise.all(contextAgents.map(async agent => ledgerContexts.set(agent.slug, await buildReadOnlyLedgerContext(job.ownerId, agent.slug, job.objective))));

    const specialistResults: WorkerResult[] = await Promise.all(specialistAssignments.map(async ({ agent, leaderSlug }) => {
      let content = `[Continuity mode] ${agent.name} was unavailable for this autonomous cycle; no finding is claimed.`;
      let generated = false;
      let model = SPECIALIST_MODEL;
      try {
        const result = await runWorkerAgent({
          agent,
          userId: job.ownerId,
          sessionId: session.id,
          preferredModel: SPECIALIST_MODEL,
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 256), 650),
          messages: [
            { role: "system", content: `${agentPrompt(agent, buildHistoricalAgentContext(memoryRows, agent.id), ledgerContexts.get(agent.slug) ?? "", activeAgents)}\n\nWork silently and independently. Return an internal packet for ${leaderSlug}: analysis performed, evidence used, uncertainties, referrals, and the next bounded R&D action.` },
            { role: "user", content: job.objective },
          ],
        });
        content = result.content;
        model = result.model;
        generated = true;
      } catch (error) {
        console.error("[Hive worker] specialist unavailable", { agent: agent.slug, error });
      }
      const workerResult = { slug: agent.slug, name: agent.name, content, generated, model, leaderSlug };
      try { await saveHandoff({ ownerId: job.ownerId, sessionId: session.id, objective: job.objective, result: workerResult }); }
      catch (error) { console.error("[Hive worker] handoff persistence failed", { agent: agent.slug, error }); }
      return workerResult;
    }));

    const leaderResults: WorkerResult[] = [];
    for (const leader of leaders.filter(agent => agent.slug !== "sigma")) {
      const assigned = specialistResults.filter(result => result.leaderSlug === leader.slug);
      let content = `[Continuity mode] ${leader.name} was unavailable to synthesize the department packet; no finding is claimed.`;
      let generated = false;
      let model = LEADER_MODEL;
      try {
        const result = await runWorkerAgent({
          agent: leader,
          userId: job.ownerId,
          sessionId: session.id,
          preferredModel: LEADER_MODEL,
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 256), 700),
          messages: [
            { role: "system", content: `${agentPrompt(leader, buildHistoricalAgentContext(memoryRows, leader.id), ledgerContexts.get(leader.slug) ?? "", activeAgents)}\n\nYou are one of five department leaders. Speak for your department by synthesizing the independent specialist packets. Preserve disagreements and do not convert missing work into a finding.` },
            { role: "user", content: `Objective:\n${job.objective}\n\nDepartment packets:\n${assigned.length ? assigned.map(result => `[${result.name} · ${result.generated ? "generated" : "unavailable"}] ${result.content}`).join("\n\n") : "No specialist packet was assigned; provide only your own bounded department assessment."}` },
          ],
        });
        content = result.content;
        model = result.model;
        generated = true;
      } catch (error) {
        console.error("[Hive worker] leader unavailable", { leader: leader.slug, error });
      }
      leaderResults.push({ slug: leader.slug, name: leader.name, content, generated, model });
      await appendMessage({ sessionId: session.id, agentId: leader.id, role: "assistant", content: `[Scheduled department report · ${leader.name}] ${content}` });
    }

    const sigma = leaders.find(agent => agent.slug === "sigma");
    let synthesisGenerated = false;
    let synthesis = "[Continuity mode] SIGMA synthesis was unavailable; department packets remain separately recorded.";
    let synthesisModel = LEADER_MODEL;
    if (sigma) {
      try {
        const result = await runWorkerAgent({
          agent: sigma,
          userId: job.ownerId,
          sessionId: session.id,
          preferredModel: LEADER_MODEL,
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 256), 800),
          messages: [
            { role: "system", content: `${agentPrompt(sigma, buildHistoricalAgentContext(memoryRows, sigma.id), ledgerContexts.get(sigma.slug) ?? "", activeAgents)}\n\nYou are the primary synthesis leader. Reconcile the four other department reports and the independently generated specialist packets into evidence, hypotheses, disagreements, named owners, and next R&D actions.` },
            { role: "user", content: `Objective:\n${job.objective}\n\nDepartment reports:\n${leaderResults.map(result => `[${result.name}] ${result.content}`).join("\n\n")}\n\nSpecialist packets:\n${specialistResults.map(result => `[${result.name} -> ${result.leaderSlug}] ${result.content}`).join("\n\n")}` },
          ],
        });
        synthesis = result.content;
        synthesisModel = result.model;
        synthesisGenerated = true;
      } catch (error) {
        console.error("[Hive worker] SIGMA synthesis unavailable", { error });
      }
      await appendMessage({ sessionId: session.id, agentId: sigma.id, role: "assistant", content: `[Hive synthesis · ${sigma.name}] ${synthesis}` });
    }

    const allResults = [...specialistResults, ...leaderResults, ...(sigma ? [{ slug: sigma.slug, name: sigma.name, content: synthesis, generated: synthesisGenerated, model: synthesisModel }] : [])];
    const runHash = hashRun(job.id, job.objective, allResults.map(result => ({ slug: result.slug, content: result.content })).sort((a, b) => a.slug.localeCompare(b.slug)));
    if (synthesisGenerated && specialistResults.some(result => result.generated)) {
      const normalizedObjective = job.objective.toLowerCase();
      const sector = normalizedObjective.includes("lattice") || normalizedObjective.includes("material") ? "materials" : normalizedObjective.includes("biomedical") || normalizedObjective.includes("medical") ? "biomedical" : normalizedObjective.includes("manufactur") || normalizedObjective.includes("g-code") ? "manufacturing" : normalizedObjective.includes("space") || normalizedObjective.includes("aerospace") ? "space" : normalizedObjective.includes("crypt") || normalizedObjective.includes("security") ? "cryptology" : "other";
      const opportunityNumber = `AXS-OPP-${new Date().getUTCFullYear()}-${Date.now().toString(36).toUpperCase()}`;
      const opportunityBasis = { opportunityNumber, objective: job.objective, synthesis, sprintId, runHash, ownerId: job.ownerId };
      const opportunityHash = createHash("sha256").update(JSON.stringify(opportunityBasis)).digest("hex");
      const opportunityId = await createLicenseOpportunity({ opportunityNumber, title: `Hive candidate · ${job.objective.slice(0, 180)}`, sector, problemStatement: `Investigate the scheduled objective as a potential product problem; this record is an unvalidated research candidate, not a market or customer claim. Objective: ${job.objective}`, proposedProduct: synthesis, evidenceReferences: [{ type: "research_sprint", reference: String(sprintId) }, { type: "boardroom_session", reference: String(session.id) }, { type: "hive_run", reference: runHash }], licensingPath: "research", status: "idea", opportunityHash, accountableOwnerId: job.ownerId, sourceSprintId: sprintId, createdBy: job.ownerId });
      const previousHash = await latestForensicHash();
      const eventHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:LICENSE_OPPORTUNITY_CREATED:${opportunityId}:${opportunityHash}`).digest("hex");
      await appendForensicEvent({ action: "LICENSE_OPPORTUNITY_CREATED", entityType: "license_opportunity", entityId: opportunityId, hash: eventHash, previousHash, performedBy: job.ownerId, details: { opportunityNumber, source: "scheduled_hive_synthesis", sourceSprintId: sprintId, status: "idea", revenueClaim: false, customerClaim: false, patentClaim: false, performanceClaim: false } });
      await appendLedgerEntry({ eventType: "custom", description: `Hive candidate ${opportunityNumber} recorded from a scheduled synthesis. It remains an unvalidated research opportunity, not a revenue, customer, patent, performance, legal, or market validation claim.`, proofHash: opportunityHash, createdBy: job.ownerId });
      await appendMessage({ sessionId: session.id, role: "system", content: `[Hive commercial handoff] Opportunity ${opportunityNumber} recorded as an idea candidate for human review.` });
    }

    const generatedSpecialists = specialistResults.filter(result => result.generated).length;
    const summary = `Autonomous cycle completed: ${generatedSpecialists}/${specialistResults.length} independent specialists produced internal packets; ${leaderResults.filter(result => result.generated).length}/4 department leaders reported; SIGMA synthesis ${synthesisGenerated ? "generated" : "unavailable"}.`;
    await recordHiveWorkerRun({ id: job.id, lastRunAt: startedAt, lastRunHash: runHash, lastRunSummary: summary });
    return res.status(200).json({ ok: true, runHash, specialistCount: specialistResults.length, generatedSpecialists, leaderReports: leaderResults.length, synthesisGenerated, sessionId: session.id });
  } catch (error) {
    console.error("[Hive worker] callback failed", error);
    return res.status(500).json({ error: String(error), timestamp: new Date().toISOString() });
  }
}
