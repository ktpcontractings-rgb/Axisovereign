import type { Request, Response } from "express";
import { createHash } from "crypto";
import { invokeLLM } from "./_core/llm";
import { sdk } from "./_core/sdk";
import { appendForensicEvent, appendLedgerEntry, appendMessage, createLicenseOpportunity, createResearchSprint, getHiveWorkerJobByTaskUid, getOrCreateBoardroomSession, getRecoveredAgents, latestForensicHash, recordHiveWorkerRun } from "./db";
import { suggestRecoveredAgentProfilesFast } from "../shared/axi";
import { prioritizeSourceBackedHiveSpecialists } from "./hiveCycle";

const MAX_OBJECTIVE_LENGTH = 6000;

function hashRun(jobId: number, objective: string, responses: Array<{ slug: string; content: string }>) {
  return createHash("sha256").update(JSON.stringify({ jobId, objective, responses })).digest("hex");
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
    await appendMessage({ sessionId: session.id, role: "system", content: `[Always-on Hive] Research cycle started for worker ${job.name}. Objective: ${job.objective}. Research sprint ${sprintId} opened for accountable review.` });
    const activeAgentPool = (await getRecoveredAgents()).filter(agent => agent.status === "active");
    const routedSlugs = prioritizeSourceBackedHiveSpecialists(job.objective, suggestRecoveredAgentProfilesFast(job.objective, [], Math.max(1, Math.min(job.maxAgentsPerRun, 4))).map(agent => agent.slug), job.maxAgentsPerRun);
    const activeAgents = routedSlugs
      .map(slug => activeAgentPool.find(agent => agent.slug === slug))
      .filter((agent): agent is NonNullable<typeof agent> => Boolean(agent));
    const responses: Array<{ slug: string; content: string }> = [];

    await Promise.all(activeAgents.map(async agent => {
      let content = `[Continuity mode] ${agent.name} is unavailable for this scheduled cycle; no finding is claimed.`;
      try {
        const result = await invokeLLM({
          model: "claude-haiku-4-5",
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 128), 900),
          messages: [
            { role: "system", content: `${agent.systemPrompt}\n\nYou are an autonomous but bounded Axi Sovereign, LLC R&D worker. Research the scheduled objective, distinguish evidence from hypothesis, identify next actions, and avoid Dynamic Root substance, legal conclusions, financial commitments, physical execution, and unsupported performance claims.` },
            { role: "user", content: job.objective },
          ],
        });
        const generated = result.choices[0]?.message?.content;
        if (typeof generated === "string" && generated.trim()) content = generated.trim();
      } catch (error) {
        console.error("[Hive worker] agent unavailable", { agent: agent.slug, error });
      }
      responses.push({ slug: agent.slug, content });
      await appendMessage({ sessionId: session.id, agentId: agent.id, role: "assistant", content: `[Scheduled ${agent.name}] ${content}` });
    }));

    const orderedResponses = responses.sort((a, b) => a.slug.localeCompare(b.slug));
    const synthesisAgent = activeAgentPool.find(agent => agent.slug === "sigma");
    let synthesisGenerated = false;
    let synthesis = "[Continuity mode] Sigma synthesis was unavailable for this scheduled cycle; specialist responses remain separately recorded.";
    if (synthesisAgent && orderedResponses.length > 0) {
      try {
        const result = await invokeLLM({
          model: "claude-haiku-4-5",
          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 128), 900),
          messages: [
            { role: "system", content: `${synthesisAgent.systemPrompt}\n\nYou are the accountable synthesis lead for an Axi Sovereign, LLC R&D cycle. Reconcile the specialist responses below into evidence, hypotheses, disagreements, and proposed next research actions. Do not claim validation, disclose Dynamic Root substance, execute external actions, or invent metrics.` },
            { role: "user", content: `Objective:\n${job.objective}\n\nSpecialist responses:\n${orderedResponses.map(response => `[${response.slug}] ${response.content}`).join("\n\n")}` },
          ],
        });
        const generated = result.choices[0]?.message?.content;
        if (typeof generated === "string" && generated.trim()) { synthesis = generated.trim(); synthesisGenerated = true; }
      } catch (error) {
        console.error("[Hive worker] synthesis unavailable", { error });
      }
      await appendMessage({ sessionId: session.id, agentId: synthesisAgent.id, role: "assistant", content: `[Hive synthesis · ${synthesisAgent.name}] ${synthesis}` });
      responses.push({ slug: synthesisAgent.slug, content: synthesis });
    }

    const runHash = hashRun(job.id, job.objective, responses.sort((a, b) => a.slug.localeCompare(b.slug)));
    if (synthesisGenerated && synthesis.length >= 20) {
      const normalizedObjective = job.objective.toLowerCase();
      const sector = normalizedObjective.includes("lattice") || normalizedObjective.includes("material") ? "materials" : normalizedObjective.includes("biomedical") || normalizedObjective.includes("medical") ? "biomedical" : normalizedObjective.includes("manufactur") || normalizedObjective.includes("g-code") ? "manufacturing" : normalizedObjective.includes("space") || normalizedObjective.includes("aerospace") ? "space" : normalizedObjective.includes("crypt") || normalizedObjective.includes("security") ? "cryptology" : "other";
      const opportunityNumber = `AXS-OPP-${new Date().getUTCFullYear()}-${Date.now().toString(36).toUpperCase()}`;
      const opportunityBasis = { opportunityNumber, objective: job.objective, synthesis, sprintId, runHash, ownerId: job.ownerId };
      const opportunityHash = createHash("sha256").update(JSON.stringify(opportunityBasis)).digest("hex");
      const opportunityId = await createLicenseOpportunity({
        opportunityNumber,
        title: `Hive candidate · ${job.objective.slice(0, 180)}`,
        sector,
        problemStatement: `Investigate the scheduled objective as a potential product problem; this record is an unvalidated research candidate, not a market or customer claim. Objective: ${job.objective}`,
        proposedProduct: synthesis,
        evidenceReferences: [{ type: "research_sprint", reference: String(sprintId) }, { type: "boardroom_session", reference: String(session.id) }, { type: "hive_run", reference: runHash }],
        licensingPath: "research",
        status: "idea",
        opportunityHash,
        accountableOwnerId: job.ownerId,
        sourceSprintId: sprintId,
        createdBy: job.ownerId,
      });
      const previousHash = await latestForensicHash();
      const eventHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:LICENSE_OPPORTUNITY_CREATED:${opportunityId}:${opportunityHash}`).digest("hex");
      await appendForensicEvent({ action: "LICENSE_OPPORTUNITY_CREATED", entityType: "license_opportunity", entityId: opportunityId, hash: eventHash, previousHash, performedBy: job.ownerId, details: { opportunityNumber, source: "scheduled_hive_synthesis", sourceSprintId: sprintId, status: "idea", revenueClaim: false, customerClaim: false, patentClaim: false, performanceClaim: false } });
      await appendLedgerEntry({ eventType: "custom", description: `Hive candidate ${opportunityNumber} recorded from a scheduled synthesis. It remains an unvalidated research opportunity, not a revenue, customer, patent, performance, legal, or market validation claim.`, proofHash: opportunityHash, createdBy: job.ownerId });
      await appendMessage({ sessionId: session.id, role: "system", content: `[Hive commercial handoff] Opportunity ${opportunityNumber} recorded as an idea candidate for human review.` });
    }
    const summary = `Scheduled cycle completed with ${responses.length} observed agent response${responses.length === 1 ? "" : "s"}, including a recorded synthesis pass; findings remain evidence-review governed.`;
    await recordHiveWorkerRun({ id: job.id, lastRunAt: startedAt, lastRunHash: runHash, lastRunSummary: summary });
    return res.status(200).json({ ok: true, runHash, responseCount: responses.length, sessionId: session.id });
  } catch (error) {
    console.error("[Hive worker] callback failed", error);
    return res.status(500).json({ error: String(error), timestamp: new Date().toISOString() });
  }
}
