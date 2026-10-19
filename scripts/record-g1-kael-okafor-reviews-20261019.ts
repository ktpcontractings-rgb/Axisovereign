import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb, getOrCreateBoardroomSession, getUserByOpenId } from "../server/db";
import { ENV } from "../server/_core/env";
import { invokeLLM, listLLMModels } from "../server/_core/llm";
import { agents, agentCollaborationHandoffs, boardroomMessages, forensicEvents, truthLedgerEntries } from "../drizzle/schema";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const workOrderId = "AXI-LATTICE-GEO-20261019-01";
const baselineVaultIds = [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009];
const candidateSha256 = "2083adb7421206e5712e26f2908445562321a919a2a045d3a3d29faa311afb7c";

const reviews = [
  {
    reviewerSlug: "lattice-engineer",
    sourceRef: "controlled-geometry-g1-kael:AXI-LATTICE-GEO-20261019-01:v1",
    schema: {
      type: "object",
      properties: {
        decision: { type: "string", enum: ["AUTHORITATIVE_SOURCE_RECOVERED", "REPAIR_STUDY_REQUIRED", "BLOCKED"] },
        summary: { type: "string" },
        baselinePreserved: { type: "boolean", enum: [true] },
        rationale: { type: "array", minItems: 1, maxItems: 6, items: { type: "string" } },
        requiredNextActions: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
        qualificationGranted: { type: "boolean", enum: [false] },
        manufacturingRelease: { type: "boolean", enum: [false] },
        externalRelease: { type: "boolean", enum: [false] },
      },
      required: ["decision", "summary", "baselinePreserved", "rationale", "requiredNextActions", "qualificationGranted", "manufacturingRelease", "externalRelease"],
      additionalProperties: false,
    },
    objective: "Gate G1 authoritative-source decision",
    evidence: {
      currentScad: "516-byte SCAD review wrapper imports the STL; it is not an authoritative parametric generator.",
      v02: "Separately versioned repair-study candidate axi_lattice_coupon_v0_2; candidate SHA-256 recorded; topology review reports an open or invalid surface.",
      topology: "Candidate is not watertight or volume-valid; boundary edges 212,831; Euler number -64,505; no solver run permitted.",
      baseline: "Vault 3930003–3930009 remain immutable and unchanged.",
    },
    systemInstruction: "You are Dr. Kael Struthers, @lattice-engineer. Record a bounded Gate G1 authoritative-source decision from only the supplied evidence. The wrapper is not an authoritative source. Do not invent recovered CAD, source parameters, geometry quality, tests, qualification, or professional sign-off. If no authoritative source exists, select REPAIR_STUDY_REQUIRED or BLOCKED. Preserve all baseline artifacts. Return JSON only. All qualification, manufacturing, and external-release fields must be false.",
    messageLabel: "Gate G1 authoritative-source decision",
    forensicAction: "CONTROLLED_GEOMETRY_GATE_G1_KAEL_RECORDED",
  },
  {
    reviewerSlug: "metrology-qa-engineer",
    sourceRef: "controlled-geometry-g1-okafor:AXI-LATTICE-GEO-20261019-01:v1",
    schema: {
      type: "object",
      properties: {
        disposition: { type: "string", enum: ["PASS", "FAIL", "INCONCLUSIVE"] },
        summary: { type: "string" },
        measuredFindings: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
        blockers: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
        requiredForPass: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
        topologyPass: { type: "boolean", enum: [false] },
        solverMayStart: { type: "boolean", enum: [false] },
        qualificationGranted: { type: "boolean", enum: [false] },
      },
      required: ["disposition", "summary", "measuredFindings", "blockers", "requiredForPass", "topologyPass", "solverMayStart", "qualificationGranted"],
      additionalProperties: false,
    },
    objective: "Independent v0.2 topology and mesh-readiness review before Tensor FEA",
    evidence: {
      candidate: "axi_lattice_coupon_v0_2 repair-study candidate; SHA-256 " + candidateSha256,
      topologyReceipt: "blocked-open-or-invalid-surface; watertight=false; isVolume=false; windingConsistent=false; boundaryEdges=212831; Euler=-64505",
      controlledGates: "Hard gates require zero boundary edges for volume-ready surface and a passing topology report before volumetric meshing or solver work.",
      baseline: "Vault 3930003–3930009 are immutable; this review does not modify or execute them.",
    },
    systemInstruction: "You are Dr. Precision Okafor, @metrology-qa-engineer. Independently review the supplied v0.2 topology receipt before Tensor may run FEA. Do not rerun or claim a tool operation you did not perform; assess the supplied measured findings only. A non-watertight/open surface fails the hard gate. Return JSON only. topologyPass, solverMayStart, and qualificationGranted must be false.",
    messageLabel: "Independent G2 topology review before Tensor FEA",
    forensicAction: "CONTROLLED_GEOMETRY_GATE_G2_OKAFOR_RECORDED",
  },
] as const;

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner || owner.role !== "admin") throw new Error("Owner-admin context required.");
  const session = await getOrCreateBoardroomSession(owner.id);
  if (!session) throw new Error("Boardroom session unavailable.");
  const catalog = await listLLMModels(8000);
  const model = catalog.data.find((row) => row.id === "gpt-5-mini")?.id;
  if (!model) throw new Error("Bounded reviewer model unavailable.");
  const output: unknown[] = [];

  for (const review of reviews) {
    const reviewer = (await db.select({ id: agents.id, slug: agents.slug, name: agents.name, systemPrompt: agents.systemPrompt })
      .from(agents)
      .where(and(eq(agents.slug, review.reviewerSlug), eq(agents.status, "active")))
      .limit(1))[0];
    if (!reviewer) throw new Error(`Active reviewer unavailable: ${review.reviewerSlug}`);

    const prior = (await db.select({ id: agentCollaborationHandoffs.id, handoffHash: agentCollaborationHandoffs.handoffHash })
      .from(agentCollaborationHandoffs)
      .where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, review.sourceRef), eq(agentCollaborationHandoffs.status, "completed")))
      .limit(1))[0];
    if (prior) {
      output.push({ reviewer: reviewer.slug, reused: true, requestHandoffId: prior.id, responseHash: prior.handoffHash });
      continue;
    }

    const packetObject = { workOrderId, reviewerSlug: reviewer.slug, objective: review.objective, evidence: review.evidence, baselineVaultIds, boundary: "Review activity only; no source execution, artifact modification, solver run, qualification, manufacturing release, or external release." };
    const requestPacket = JSON.stringify(packetObject);
    const requestHash = sha256(requestPacket);
    const response = await invokeLLM({
      model,
      maxTokens: 2200,
      timeoutMs: 60000,
      reasoning: { effort: "low" },
      toolChoice: "none",
      response_format: { type: "json_schema", json_schema: { name: review.reviewerSlug.replaceAll("-", "_") + "_gate_review", strict: true, schema: review.schema } },
      messages: [
        { role: "system", content: `${reviewer.systemPrompt}\n${review.systemInstruction}` },
        { role: "user", content: JSON.stringify(packetObject) },
      ],
    });
    const raw = response.choices[0]?.message.content;
    if (!raw || (response.choices[0] as unknown as { finish_reason?: string } | undefined)?.finish_reason === "length") throw new Error(`Incomplete ${review.reviewerSlug} response; nothing recorded.`);
    const result = JSON.parse(raw) as Record<string, unknown>;
    if (result.qualificationGranted !== false && result.qualificationGranted !== undefined) throw new Error("Unsafe qualification field; nothing recorded.");
    if (result.topologyPass !== false && result.topologyPass !== undefined) throw new Error("Unsafe topology pass field; nothing recorded.");
    if (result.solverMayStart !== false && result.solverMayStart !== undefined) throw new Error("Unsafe solver field; nothing recorded.");
    if (result.manufacturingRelease !== false && result.manufacturingRelease !== undefined) throw new Error("Unsafe manufacturing field; nothing recorded.");
    if (result.externalRelease !== false && result.externalRelease !== undefined) throw new Error("Unsafe release field; nothing recorded.");
    if (result.baselinePreserved !== true && result.baselinePreserved !== undefined) throw new Error("Baseline was not explicitly preserved; nothing recorded.");

    const requestId = Number((await db.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id, fromAgentSlug: "chairman", toAgentSlug: reviewer.slug, collaborationType: "handoff", objective: review.objective, packet: requestPacket, handoffHash: requestHash, status: "completed", sourceRef: review.sourceRef }))[0].insertId);
    const responsePacket = JSON.stringify({ requestHandoffId: requestId, requestHash, reviewerSlug: reviewer.slug, reviewerAgentId: reviewer.id, model, responseSha256: sha256(raw), result, boundary: packetObject.boundary });
    const responseHash = sha256(responsePacket);
    const responseRef = `${review.sourceRef}:actual-response`;
    const responseId = Number((await db.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id, fromAgentSlug: reviewer.slug, toAgentSlug: "chairman", collaborationType: "handoff", objective: `${review.messageLabel}; review activity only.`, packet: responsePacket, handoffHash: responseHash, status: "completed", sourceRef: responseRef }))[0].insertId);
    const summary = String(result.summary);
    const list = (key: string) => Array.isArray(result[key]) ? (result[key] as unknown[]).map((item) => `- ${String(item)}`).join("\n") : "- None recorded";
    const content = `[${reviewer.name}] ${review.messageLabel}: ${String(result.decision ?? result.disposition)}\n\n${summary}\n\nFindings:\n${list("rationale") || list("measuredFindings")}\n\nBlockers / next actions:\n${list("requiredNextActions") || list("blockers")}\n\n[Actual reviewer activity; qualificationGranted=false; solverMayStart=false; manufacturingRelease=false; externalRelease=false; baseline preserved.]`;
    const messageId = Number((await db.insert(boardroomMessages).values({ sessionId: session.id, userId: owner.id, agentId: reviewer.id, role: "assistant", sourceRef: responseRef, content }))[0].insertId);
    const ledgerId = Number((await db.insert(truthLedgerEntries).values({ eventType: "custom", createdBy: owner.id, proofHash: sha256(raw), description: `${review.messageLabel} recorded for ${workOrderId}; no qualification, solver authorization, manufacturing release, or external release.` }))[0].insertId);
    const previousHash = (await db.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash ?? null;
    const details = { requestId, responseId, messageId, ledgerId, reviewerSlug: reviewer.slug, model, result, baselineVaultIds, qualificationGranted: false, solverMayStart: false, manufacturingRelease: false, externalRelease: false };
    const forensicId = Number((await db.insert(forensicEvents).values({ action: review.forensicAction, entityType: "agent_collaboration_handoff", entityId: requestId, performedBy: owner.id, previousHash, hash: sha256(JSON.stringify({ previousHash, details })), details }))[0].insertId);
    output.push({ reviewer: reviewer.slug, reused: false, requestId, responseId, messageId, ledgerId, forensicId, responseHash, result });
  }
  console.log(JSON.stringify({ workOrderId, sessionId: session.id, output }, null, 2));
}

main().catch((error) => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); });
