import { createHash } from "node:crypto";
import { appendForensicEvent, appendLedgerEntry, createAgentCollaborationHandoff, getDb, getRecoveredAgents, latestForensicHash } from "../server/db";
import { runAgentWithApprovedTools } from "../server/agentTools";
import { agentCollaborationHandoffs } from "../drizzle/schema";
import { and, eq } from "drizzle-orm";

const ownerId = 1;
const sessionId = 390001;
const workOrderId = "AXI-LATTICE-GEO-20261019-02";
const parentRevision = "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const kael = (await getRecoveredAgents()).find((agent) => agent.slug === "lattice-engineer");
  if (!kael || kael.status !== "active") throw new Error("lattice-engineer is not active");

  const objective = "Adjust the v0.3 repair-study iso-threshold and boundary-blend parameters to address the non-watertight geometry issue, using a bounded parameter sweep and independent topology receipts.";
  const packet = {
    workOrderId,
    parentRevision,
    baselineVaultIds: [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009],
    currentFailure: { watertight: false, isVolume: false, boundaryEdges: 1485024, nonManifoldEdges: 0, connectedComponents: 495008 },
    requiredSweep: {
      isoThresholds: [0.20, 0.25, 0.30, 0.35, 0.40, 0.45],
      boundaryBlendRadiusMm: [0.5, 1.0, 1.5, 2.0],
      rule: "Use a bounded, reproducible subset justified by the field geometry; do not silently select a passing candidate without recording all attempted combinations.",
    },
    requiredOutputs: [
      "parameter-sweep manifest listing every attempted combination and generator version",
      "one separately versioned candidate per retained combination",
      "SHA-256 for source, parameters, STL, and topology receipt",
      "boundary-edge, non-manifold-edge, winding, volume, component, self-intersection, and bounds metrics",
      "reasoned disposition: retain, revise, or reject",
    ],
    hardGates: [
      "boundaryEdges == 0",
      "nonManifoldEdges == 0",
      "watertight == true",
      "isVolume == true",
      "consistent winding == true",
      "self-intersection review completed or explicitly marked pending",
    ],
    constraints: {
      preserveOriginalVaults: true,
      preserveV03: true,
      internalOnly: true,
      noFEAOnFailedCandidate: true,
      noQualification: true,
      noManufacturingRelease: true,
      noExternalRelease: true,
      noPerformanceClaim: true,
    },
  };
  const serialized = JSON.stringify(packet);
  const instructionHandoffId = await createAgentCollaborationHandoff({
    ownerId,
    sessionId,
    fromAgentSlug: "chief-of-autonomy",
    toAgentSlug: "lattice-engineer",
    collaborationType: "handoff",
    objective,
    packet: serialized,
    status: "accepted",
    handoffHash: hash(serialized),
    sourceRef: `direct-dispatch:${workOrderId}:iso-blend-adjustment`,
  });

  const response = await runAgentWithApprovedTools({
    agentSlug: "lattice-engineer",
    userId: ownerId,
    sessionId,
    model: "gpt-5-mini",
    maxTokens: 1800,
    messages: [
      { role: "system", content: `${kael.systemPrompt}\n\nYou are being directly instructed outside Mission 90001. Return a concise execution plan for the bounded parameter adjustment. Do not claim to have generated files or run topology tools unless an approved tool actually did so. Preserve every prior artifact and keep all work internal-only.` },
      { role: "user", content: `Accepted instruction handoff ${instructionHandoffId}. Work order: ${workOrderId}. Current v0.3 failed topology with 1,485,024 boundary edges and 495,008 components. Adjust iso-threshold and boundary-blend parameters through a bounded, reproducible sweep. Packet:\n${serialized}` },
    ],
  });
  const content = String(response.choices[0]?.message?.content ?? "").trim();
  if (!content) throw new Error("Kael returned no adjustment plan");
  const responsePacket = JSON.stringify({ workOrderId, instructionHandoffId, agent: "lattice-engineer", response: content, status: "plan_recorded_not_geometry_completed", evidenceBoundary: "internal analysis; no qualification or release" });
  const responseHandoffId = await createAgentCollaborationHandoff({
    ownerId,
    sessionId,
    fromAgentSlug: "lattice-engineer",
    toAgentSlug: "chief-of-autonomy",
    collaborationType: "handoff",
    objective: `Kael response to iso-threshold/boundary-blend adjustment for ${workOrderId}`,
    packet: responsePacket,
    status: "completed",
    handoffHash: hash(responsePacket),
    sourceRef: `direct-dispatch:${workOrderId}:iso-blend-adjustment:response`,
  });
  const previousHash = await latestForensicHash();
  const details = { workOrderId, instructionHandoffId, responseHandoffId, parentRevision, dispatchMode: "direct_outside_mission_90001", geometryGenerated: false, originalArtifactsPreserved: true, qualificationGranted: false, externalReleasePerformed: false };
  const auditHash = hash(`${previousHash ?? "GENESIS"}:KAEL_ISO_BLEND_INSTRUCTION:${JSON.stringify(details)}`);
  await appendForensicEvent({ action: "KAEL_ISO_BLEND_ADJUSTMENT_INSTRUCTED", entityType: "agent_collaboration_handoff", entityId: instructionHandoffId, hash: auditHash, previousHash, performedBy: ownerId, details });
  await appendLedgerEntry({ eventType: "custom", description: `Kael instructed to run a bounded iso-threshold/boundary-blend adjustment sweep for ${workOrderId}; prior artifacts preserved and topology gates retained.`, proofHash: auditHash, createdBy: ownerId });
  console.log(JSON.stringify({ ok: true, workOrderId, instructionHandoffId, responseHandoffId, auditHash, response: content }, null, 2));
}
main().catch((error) => { console.error(error); process.exit(1); });
