import { createHash } from "node:crypto";
import { appendForensicEvent, appendLedgerEntry, appendMessage, createAgentCollaborationHandoff, getDb, getOrCreateBoardroomSession, getRecoveredAgents, latestForensicHash } from "../server/db";
import { agentCollaborationHandoffs } from "../drizzle/schema";
import { and, eq } from "drizzle-orm";
import { runAgentWithApprovedTools } from "../server/agentTools";

const ownerId = 1;
const sessionId = 390001;
const workOrderId = "AXI-LATTICE-GEO-20261019-02";
const sourceRef = `continuity-override:${workOrderId}:kael`;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const kael = (await getRecoveredAgents()).find((agent) => agent.slug === "lattice-engineer");
  if (!kael) throw new Error("lattice-engineer is not present in the recovered roster");
  if (kael.status !== "active") throw new Error(`lattice-engineer is not active: ${kael.status}`);
  const workOrder = (await db.select().from(agentCollaborationHandoffs).where(and(
    eq(agentCollaborationHandoffs.ownerId, ownerId),
    eq(agentCollaborationHandoffs.sourceRef, sourceRef),
    eq(agentCollaborationHandoffs.status, "accepted"),
  )).limit(1))[0];
  if (!workOrder) throw new Error("Accepted Kael work order was not found");

  const system = [
    kael.systemPrompt,
    "You are Dr. Kael Struthers, lattice-engineer. This is a direct, owner-authorized internal dispatch outside the Mission 90001 queue.",
    "Perform the bounded work-order execution now using only approved tools and evidence available in this conversation or returned by approved tools.",
    "Do not claim to have created, parsed, hashed, repaired, or validated a geometry file unless an approved tool actually returned that result.",
    "If the managed source bytes are unavailable, produce a concrete revision specification and an explicitly labeled repair-study generation packet; do not invent a recovered authoritative source.",
    "Preserve Vault 3930003–3930009. No FEA on the failed v0.2 surface. No qualification, manufacturing release, external release, or 15,000 PSI claim.",
    "Return a concise execution packet with: work performed, evidence used, current geometry/revision status, exact missing inputs, proposed next artifact filenames and parameters, topology acceptance gates, and whether the work order remains open.",
  ].join("\n\n");
  const user = `Work order: ${workOrderId}\nExisting packet: ${workOrder.packet}\n\nDirect execution objective: Create the next separately versioned controlled lattice geometry revision from the preserved v0.1 baseline and the recorded G1 repair-study requirements. Prefer an authoritative parametric re-export if recoverable; otherwise define an explicitly labeled repair-study revision. Record all assumptions and keep the work order internal-only.`;

  await appendMessage({ sessionId, role: "system", content: `[Direct dispatch] Kael work order ${workOrderId} started outside Mission 90001. Existing baseline remains immutable.` });
  const response = await runAgentWithApprovedTools({
    agentSlug: "lattice-engineer",
    userId: ownerId,
    sessionId,
    model: "gpt-5-mini",
    maxTokens: 2200,
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
  });
  const content = String(response.choices[0]?.message?.content ?? "").trim();
  if (!content) throw new Error("Kael returned no execution packet");
  const packet = JSON.stringify({
    workOrderId,
    parentHandoffId: workOrder.id,
    reviewerSlug: "lattice-engineer",
    reviewer: "Dr. Kael Struthers",
    dispatchMode: "direct_outside_mission_90001",
    model: "gpt-5-mini",
    response: content,
    evidenceBoundary: "internal-analysis; no qualification or release",
  });
  const packetHash = hash(packet);
  const responseHandoffId = await createAgentCollaborationHandoff({
    ownerId,
    sessionId,
    fromAgentSlug: "lattice-engineer",
    toAgentSlug: "chief-of-autonomy",
    collaborationType: "handoff",
    objective: `Execution packet for ${workOrderId}`,
    packet,
    status: "completed",
    handoffHash: packetHash,
    sourceRef: `direct-dispatch:${workOrderId}:response`,
  });
  await appendMessage({ sessionId, role: "agent", agentId: kael.id, content });
  const previousHash = await latestForensicHash();
  const details = { workOrderId, parentHandoffId: workOrder.id, responseHandoffId, agent: "lattice-engineer", dispatchMode: "direct_outside_mission_90001", externalActionPerformed: false, qualificationGranted: false, baselinePreserved: true };
  const auditHash = hash(`${previousHash ?? "GENESIS"}:DIRECT_KAEL_DISPATCH:${JSON.stringify(details)}:${packetHash}`);
  await appendForensicEvent({ action: "DIRECT_KAEL_WORK_ORDER_DISPATCHED", entityType: "agent_collaboration_handoff", entityId: workOrder.id, hash: auditHash, previousHash, performedBy: ownerId, details });
  await appendLedgerEntry({ eventType: "custom", description: `Direct Kael dispatch executed for ${workOrderId} outside Mission 90001. Response packet ${responseHandoffId} recorded; no qualification or release granted.`, proofHash: auditHash, createdBy: ownerId });
  console.log(JSON.stringify({ ok: true, workOrderId, parentHandoffId: workOrder.id, responseHandoffId, status: "execution_packet_recorded_work_order_remains_open", packetHash, auditHash, response: content }, null, 2));
}
main().catch((error) => { console.error(error); process.exit(1); });
