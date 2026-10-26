import { createHash } from "node:crypto";
import { appendMessage, getRecoveredAgents, getSessionMessages, recordBoardroomSocketEvent } from "../server/db";
import { runAgentWithApprovedTools } from "../server/agentTools";

const ownerId = 1;
const sessionId = 390001;
const objective = `Live Boardroom discussion for accepted handoff 4110001 and work order AXI-LATTICE-GEO-20261019-02. Review the v0.4 envelope-capped, solid-region-connectivity geometry iteration. Kael owns the geometry revision, Precision Okafor owns independent topology/metrology QA, Tensor Nakamura owns solver readiness and convergence planning, and SIGMA synthesizes. Preserve Vault 3930003–3930009, v0.3, and the eight-case sweep unchanged. Do not run FEA on a failed candidate. Do not claim qualification, manufacturing readiness, physical validation, licensing, or external release. Distinguish generated discussion from verified engineering results.`;

const slugOrder = ["lattice-engineer", "metrology-qa-engineer", "fea-simulation-engineer", "sigma"];

function textOf(result: any): string {
  const content = result?.choices?.[0]?.message?.content;
  return typeof content === "string" && content.trim() ? content.trim() : "No generated response; no finding is claimed.";
}

async function main() {
  const agents = await getRecoveredAgents();
  const bySlug = new Map(agents.map((a: any) => [a.slug, a]));
  const selected = slugOrder.map(slug => bySlug.get(slug)).filter(Boolean) as any[];
  if (selected.length !== slugOrder.length) throw new Error(`Required Boardroom agents unavailable: ${slugOrder.filter(slug => !bySlug.has(slug)).join(", ")}`);

  const prior = (await getSessionMessages(sessionId)).slice(-8).map((m: any) => ({
    role: m.role === "assistant" ? "assistant" as const : "user" as const,
    content: String(m.content).slice(0, 1600),
  }));
  const userMessage = `[Live v0.4 Boardroom roundtable requested] ${objective}`;
  const userMessageId = await appendMessage({ sessionId, userId: ownerId, role: "user", content: userMessage });
  const eventBase = `${ownerId}:${sessionId}:v04-roundtable:${Date.now()}`;
  await recordBoardroomSocketEvent({ ownerId, sessionId, eventType: "roundtable_started", label: "ROUND TABLE", detail: "v0.4 geometry handoff discussion started; browser audio remains gesture-gated on mobile.", eventHash: createHash("sha256").update(`${eventBase}:started`).digest("hex") });

  const responses: Array<{ slug: string; name: string; content: string }> = [];
  let positions = "";
  for (const agent of selected) {
    const role = agent.slug === "lattice-engineer"
      ? "You are Kael Struthers. State the current v0.4 geometry-generation status, the exact topology gates still to verify, and what evidence would permit the next gate. Do not imply artifacts exist unless the supplied context proves it."
      : agent.slug === "metrology-qa-engineer"
        ? "You are Precision Okafor. Independently critique the required v0.4 topology and connectivity acceptance checks. Treat Kael's position as a proposal, not proof. State what you would measure and the fail-closed disposition."
        : agent.slug === "fea-simulation-engineer"
          ? "You are Tensor Nakamura. Review whether any FEA or volumetric convergence work is currently authorized. Give the precise prerequisites and explain what must remain blocked."
          : "You are SIGMA, lead synthesis. Reconcile the preceding positions into a concise Chairman-facing status, preserving disagreements and separating generated discussion from verified results.";
    const priorPositions = positions ? `\n\nPreceding roundtable positions:\n${positions}` : "";
    const result = await runAgentWithApprovedTools({
      agentSlug: agent.slug,
      userId: ownerId,
      sessionId,
      model: "claude-haiku-4-5",
      maxTokens: 700,
      messages: [
        { role: "system", content: `${agent.systemPrompt}\n\nYou are participating in a bounded internal Boardroom roundtable. ${role}\n\nSafety boundary: this is internal analysis only. Do not execute code, alter Vault artifacts, authorize release, or claim engineering qualification. Audio delivery is a client presentation concern; your task is to produce the text packet that the authenticated Boardroom may voice after browser audio unlock.` },
        ...prior,
        { role: "user", content: `${objective}${priorPositions}` },
      ],
    });
    const content = textOf(result);
    await appendMessage({ sessionId, agentId: agent.id, role: "assistant", content: `[${agent.name}]: ${content}` });
    await recordBoardroomSocketEvent({ ownerId, sessionId, eventType: "agent_roundtable_turn", label: "SPEAKING", detail: `${agent.name} completed a v0.4 roundtable position.`, agentSlug: agent.slug, eventHash: createHash("sha256").update(`${eventBase}:${agent.slug}:${content}`).digest("hex") });
    responses.push({ slug: agent.slug, name: agent.name, content });
    positions += `${positions ? "\n\n" : ""}[${agent.name}] ${content}`;
  }

  await recordBoardroomSocketEvent({ ownerId, sessionId, eventType: "roundtable_complete", label: "TURN COMPLETE", detail: `v0.4 roundtable completed with ${responses.length} generated positions; no gate or work-order status changed.`, eventHash: createHash("sha256").update(`${eventBase}:complete:${responses.map(r => r.content).join("\n")}`).digest("hex") });
  console.log(JSON.stringify({ ok: true, sessionId, userMessageId, handoffId: 4110001, audio: { textPacketsReady: true, browserAudioUnlockRequired: true, audioStreamDeliveredToPhone: false }, speakers: responses.map(r => ({ slug: r.slug, name: r.name, chars: r.content.length })), engineeringStatus: "unchanged; v0.4 remains subject to topology gates" }, null, 2));
}

main().catch(error => { console.error(error); process.exit(1); });
