import { createHash } from "node:crypto";
import { appendForensicEvent, appendLedgerEntry, createAgentCollaborationHandoff, getDb, getRecoveredAgents, latestForensicHash } from "../server/db";
import { runAgentWithApprovedTools } from "../server/agentTools";

const ownerId = 1;
const sessionId = 390001;
const workOrderId = "AXI-LATTICE-GEO-20261019-02";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const kael = (await getRecoveredAgents()).find((agent) => agent.slug === "lattice-engineer");
  if (!kael || kael.status !== "active") throw new Error("lattice-engineer is not active");

  const instruction = {
    workOrderId,
    parentRevision: "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3",
    failedSweepPackage: "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3-ISO-BLEND-SWEEP",
    objective: "Switch the next geometry iteration from parameter-only tuning to explicit envelope capping and solid-region connectivity enforcement.",
    requiredGeometryMethod: {
      explicitEnvelopeCapping: {
        requirement: "Create and document closed caps on all six faces of the declared 50 x 50 x 25 mm envelope, or use an equivalent mathematically closed clipping/boolean operation.",
        proof: "Receipt must identify cap construction method, cap-face counts/areas, bounds, and zero boundary edges after capping.",
      },
      solidRegionConnectivity: {
        requirement: "Identify and enforce the intended connected solid region(s) before surface extraction; use a documented connectivity rule, component labeling, and deterministic union/selection.",
        constraint: "Do not silently fill intended lattice voids or claim continuity merely because a mesh repair tool reports success.",
        proof: "Receipt must include pre/post component counts, retained-component rule, union/voxel operation, and a check for unintended isolated shells.",
      },
    },
    requiredOutputs: [
      "separately versioned next candidate, e.g. v0.4-envelope-capped-connected",
      "generator/source and exact toolchain versions",
      "parameters and change manifest",
      "pre-cap and post-cap topology metrics",
      "pre-connectivity and post-connectivity component metrics",
      "boundary-edge, non-manifold-edge, winding, volume, bounds, and self-intersection status",
      "SHA-256 for every source, parameter, STL, and receipt file",
    ],
    hardGates: [
      "boundaryEdges == 0",
      "nonManifoldEdges == 0",
      "watertight == true",
      "isVolume == true",
      "consistent winding == true",
      "self-intersection review completed or explicitly marked pending",
      "no unintended isolated shells",
    ],
    preservation: {
      preserveVaults: [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009],
      preserveV03: true,
      preserveEightCaseSweep: true,
      internalOnly: true,
      noFEAOnFailedCandidate: true,
      noQualification: true,
      noManufacturingRelease: true,
      noExternalRelease: true,
    },
  };
  // Correct the safety key before serialization without changing its meaning.
  const safeInstruction = JSON.parse(JSON.stringify(instruction).replace("noF eaOnFailedCandidate", "noFEAOnFailedCandidate"));
  const serialized = JSON.stringify(safeInstruction);
  const instructionHandoffId = await createAgentCollaborationHandoff({
    ownerId,
    sessionId,
    fromAgentSlug: "chief-of-autonomy",
    toAgentSlug: "lattice-engineer",
    collaborationType: "handoff",
    objective: `Explicit envelope capping and solid-region connectivity for ${workOrderId}`,
    packet: serialized,
    status: "accepted",
    handoffHash: hash(serialized),
    sourceRef: `direct-dispatch:${workOrderId}:envelope-capping-connectivity`,
  });

  const response = await runAgentWithApprovedTools({
    agentSlug: "lattice-engineer",
    userId: ownerId,
    sessionId,
    model: "gpt-5-mini",
    maxTokens: 1800,
    messages: [
      { role: "system", content: `${kael.systemPrompt}\n\nThis is a direct internal instruction outside Mission 90001. Return an execution plan only. Do not claim that geometry was generated or validated unless an approved tool actually performed it. Preserve all baselines and retain the fail-closed gates.` },
      { role: "user", content: `Accepted instruction handoff ${instructionHandoffId}. Execute the next geometry iteration using this packet:\n${serialized}` },
    ],
  });
  const content = String(response.choices[0]?.message?.content ?? "").trim();
  if (!content) throw new Error("Kael returned no execution plan");
  const responsePacket = JSON.stringify({ workOrderId, instructionHandoffId, agent: "lattice-engineer", response: content, status: "plan_recorded_geometry_not_generated", evidenceBoundary: "internal analysis; no qualification or release" });
  const responseHandoffId = await createAgentCollaborationHandoff({
    ownerId,
    sessionId,
    fromAgentSlug: "lattice-engineer",
    toAgentSlug: "chief-of-autonomy",
    collaborationType: "handoff",
    objective: `Kael response for envelope capping/connectivity iteration ${workOrderId}`,
    packet: responsePacket,
    status: "completed",
    handoffHash: hash(responsePacket),
    sourceRef: `direct-dispatch:${workOrderId}:envelope-capping-connectivity:response`,
  });
  const previousHash = await latestForensicHash();
  const details = { workOrderId, instructionHandoffId, responseHandoffId, dispatchMode: "direct_outside_mission_90001", geometryGenerated: false, allBaselinesPreserved: true, qualificationGranted: false, externalReleasePerformed: false };
  const auditHash = hash(`${previousHash ?? "GENESIS"}:KAEL_ENVELOPE_CONNECTIVITY_INSTRUCTION:${JSON.stringify(details)}`);
  await appendForensicEvent({ action: "KAEL_ENVELOPE_CAPPING_CONNECTIVITY_INSTRUCTED", entityType: "agent_collaboration_handoff", entityId: instructionHandoffId, hash: auditHash, previousHash, performedBy: ownerId, details });
  await appendLedgerEntry({ eventType: "custom", description: `Kael instructed to use explicit envelope capping and solid-region connectivity enforcement for ${workOrderId}; prior geometry and sweep artifacts remain preserved.`, proofHash: auditHash, createdBy: ownerId });
  console.log(JSON.stringify({ ok: true, workOrderId, instructionHandoffId, responseHandoffId, auditHash, response: content }, null, 2));
}
main().catch((error) => { console.error(error); process.exit(1); });
