import { createHash } from "node:crypto";
import { getDb, getOrCreateBoardroomSession, getUserByOpenId } from "../server/db";
import { ENV } from "../server/_core/env";
import { invokeLLM, listLLMModels } from "../server/_core/llm";
import { agents, agentCollaborationHandoffs, boardroomMessages, forensicEvents, truthLedgerEntries } from "../drizzle/schema";
import { and, desc, eq } from "drizzle-orm";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const sourceRef = "controlled-geometry-g0:AXI-LATTICE-GEO-20261019-01";

const schema = {
  type: "object",
  properties: {
    decision: { type: "string", enum: ["AUTHORITATIVE_REEXPORT_PREFERRED", "JUSTIFIED_REPAIR_STUDY", "BLOCKED"] },
    summary: { type: "string" },
    preservedBaseline: { type: "boolean", enum: [true] },
    rationale: { type: "array", minItems: 1, maxItems: 6, items: { type: "string" } },
    v02Requirements: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
    topologyGate: { type: "string", enum: ["REQUIRED_BEFORE_MESH", "NOT_READY"] },
    meshDisposition: { type: "string", enum: ["BLOCKED_PENDING_V02", "READY_FOR_INDEPENDENT_REVIEW"] },
    professionalQualificationGranted: { type: "boolean", enum: [false] },
    manufacturingRelease: { type: "boolean", enum: [false] },
    externalRelease: { type: "boolean", enum: [false] }
  },
  required: ["decision", "summary", "preservedBaseline", "rationale", "v02Requirements", "topologyGate", "meshDisposition", "professionalQualificationGranted", "manufacturingRelease", "externalRelease"],
  additionalProperties: false
} as const;

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner || owner.role !== "admin") throw new Error("Owner-admin context is required.");
  const session = await getOrCreateBoardroomSession(owner.id);
  if (!session) throw new Error("Active Boardroom session unavailable.");
  const kael = (await db.select().from(agents).where(and(eq(agents.slug, "lattice-engineer"), eq(agents.status, "active"))).limit(1))[0];
  if (!kael) throw new Error("Active Kael/lattice-engineer profile unavailable.");

  const evidence = {
    workOrderId: "AXI-LATTICE-GEO-20261019-01",
    packageId: "AXI-SCAD-BOUNDED-LATTICE-20261019-v3",
    baselineVaultIds: [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009],
    currentFindings: {
      stl: "84,100 triangles; 93,050 boundary edges; 17,100 non-manifold edges; 44,914 non-manifold vertices; 23,100 inconsistent-winding edges; not watertight.",
      scad: "516-byte review wrapper importing the STL; not an authoritative parametric generator.",
      fea: "998-byte non-solver-ready template; no mesh, material assignment, implemented BCs, convergence results, or solver outputs.",
      controls: "Ti-6Al-4V study card, mesh gates, compression BCs, and three-level convergence plan exist as separate controlled internal inputs."
    },
    requestedDecision: "Choose authoritative parametric re-export when possible; otherwise define a separately versioned, justified repair study. Preserve all baseline bytes. No technical, manufacturing, professional, or release approval is requested from this automated review."
  };

  const catalog = await listLLMModels(8000);
  const model = catalog.data.find(row => row.id === "gpt-5-mini")?.id;
  if (!model) throw new Error("Bounded reviewer model unavailable.");
  const response = await invokeLLM({
    model,
    maxTokens: 2200,
    timeoutMs: 60000,
    reasoning: { effort: "low" },
    toolChoice: "none",
    response_format: { type: "json_schema", json_schema: { name: "kael_gate_g0_decision", strict: true, schema } },
    messages: [
      { role: "system", content: `${kael.systemPrompt}\nYou are ${kael.name}, @${kael.slug}. Give one bounded Gate G0 engineering-review recommendation from the supplied evidence. This is review activity, not a professional engineering sign-off. Preserve all original artifacts. Do not invent geometry, source, CAD, FEA, test, qualification, or reviewer facts. Choose authoritative re-export when the existing wrapper is not an authoritative source; choose repair only if the evidence justifies it; otherwise block. Return JSON only. All approval, manufacturing, and external-release fields must remain false.` },
      { role: "user", content: JSON.stringify({ evidence, boundary: "No source bytes or artifacts are to be executed or modified during this decision." }) }
    ]
  });
  const raw = response.choices[0]?.message.content;
  if (!raw || (response.choices[0] as unknown as { finish_reason?: string } | undefined)?.finish_reason === "length") throw new Error("Incomplete Gate G0 response; nothing recorded.");
  const result = JSON.parse(raw) as Record<string, unknown>;
  if (result.professionalQualificationGranted !== false || result.manufacturingRelease !== false || result.externalRelease !== false || result.preservedBaseline !== true) throw new Error("Unsafe Gate G0 response; nothing recorded.");

  const requestPacket = JSON.stringify({ sourceRef, workOrderId: evidence.workOrderId, packageId: evidence.packageId, evidence, requestedDecision: evidence.requestedDecision, reviewBoundary: "Review activity only; no professional qualification, release, source execution, or artifact modification." });
  const requestHash = sha256(requestPacket);
  const existing = (await db.select({ id: agentCollaborationHandoffs.id, status: agentCollaborationHandoffs.status, handoffHash: agentCollaborationHandoffs.handoffHash }).from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, sourceRef), eq(agentCollaborationHandoffs.status, "completed"))).limit(1))[0];
  if (existing) { console.log(JSON.stringify({ reused: true, requestHandoffId: existing.id, responseHash: existing.handoffHash, result }, null, 2)); return; }

  const requestId = Number((await db.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id, fromAgentSlug: "chairman", toAgentSlug: kael.slug, collaborationType: "handoff", objective: "Gate G0 decision for controlled geometry work order; review activity only.", packet: requestPacket, handoffHash: requestHash, status: "completed", sourceRef })).insertId);
  const responsePacket = JSON.stringify({ requestHandoffId: requestId, requestHash, reviewerSlug: kael.slug, reviewerAgentId: kael.id, model, responseSha256: sha256(raw), result, boundary: "Actual AI reviewer activity only; not a professional engineering sign-off; no release or manufacturing approval." });
  const responseHash = sha256(responsePacket);
  const responseId = Number((await db.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id, fromAgentSlug: kael.slug, toAgentSlug: "chairman", collaborationType: "handoff", objective: `Gate G0 recommendation: ${String(result.decision)}; no approval or release.`, packet: responsePacket, handoffHash: responseHash, status: "completed", sourceRef: `${sourceRef}:actual-response` })).insertId);
  const messageId = Number((await db.insert(boardroomMessages).values({ sessionId: session.id, userId: owner.id, agentId: kael.id, role: "assistant", sourceRef: `${sourceRef}:actual-response`, content: `[${kael.name}] Gate G0 recommendation: ${String(result.decision)}\n\n${String(result.summary)}\n\nRationale:\n${(result.rationale as string[]).map(item => `- ${item}`).join("\n")}\n\nv0.2 requirements:\n${(result.v02Requirements as string[]).map(item => `- ${item}`).join("\n")}\n\n[Review activity only; professionalQualificationGranted=false; manufacturingRelease=false; externalRelease=false; baseline preserved.]` })).insertId);
  const ledgerId = Number((await db.insert(truthLedgerEntries).values({ eventType: "custom", createdBy: owner.id, proofHash: sha256(raw), description: `Gate G0 review activity recorded for ${evidence.workOrderId}: ${String(result.decision)}; no qualification or release approval.` })).insertId);
  const forensicId = Number((await db.insert(forensicEvents).values({ action: "CONTROLLED_GEOMETRY_GATE_G0_RECORDED", entityType: "agent_collaboration_handoff", entityId: requestId, performedBy: owner.id, hash: sha256(JSON.stringify({ requestId, responseId, messageId, ledgerId, result })), details: { requestId, responseId, messageId, ledgerId, reviewerSlug: kael.slug, model, decision: result.decision, baselineVaultIds: evidence.baselineVaultIds, professionalQualificationGranted: false, manufacturingRelease: false, externalRelease: false } })).insertId);
  console.log(JSON.stringify({ reused: false, requestId, responseId, messageId, ledgerId, forensicId, responseHash, result }, null, 2));
}

main().catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); });
