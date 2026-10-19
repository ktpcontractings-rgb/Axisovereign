import { createHash } from "node:crypto";
import { appendForensicEvent, appendLedgerEntry, createAgentCollaborationHandoff, getDb, latestForensicHash } from "../server/db";

const ownerId = 1;
const sessionId = 390001;
const workOrderId = "AXI-LATTICE-GEO-20261019-02";
const packet = {
  workOrderId,
  dispatchMode: "immediate_direct_execution_outside_mission_90001",
  sourceRevision: "AXI-LATTICE-REPAIR-STUDY-20261019-v0.3",
  targetRevision: "AXI-LATTICE-REPAIR-STUDY-20261019-v0.4-envelope-capped-connected",
  objective: "Generate the v0.4 geometry files now using explicit envelope capping and solid-region connectivity enforcement.",
  method: {
    envelope: "50 x 50 x 25 mm; explicitly cap all six faces or use an equivalent mathematically closed clipping/boolean operation",
    connectivity: "label solid components, apply the documented deterministic retention/union rule, and record pre/post component metrics",
    preservation: "do not modify Vault 3930003–3930009, v0.3, or the eight-case sweep",
  },
  requiredArtifacts: [
    "v0.4 generator/source",
    "parameter and change manifest",
    "generated STL candidate",
    "cap-construction log",
    "pre/post connectivity report",
    "topology receipt",
    "SHA-256 manifest",
  ],
  hardGates: [
    "boundaryEdges == 0",
    "nonManifoldEdges == 0",
    "watertight == true",
    "isVolume == true",
    "consistent winding == true",
    "self-intersection status recorded",
    "no unintended isolated shells",
  ],
  constraints: {
    internalOnly: true,
    noFEAOnFailedCandidate: true,
    noQualification: true,
    noManufacturingRelease: true,
    noExternalRelease: true,
    noPerformanceClaim: true,
  },
};

(async () => {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const serialized = JSON.stringify(packet);
  const handoffHash = createHash("sha256").update(serialized).digest("hex");
  const handoffId = await createAgentCollaborationHandoff({
    ownerId,
    sessionId,
    fromAgentSlug: "chief-of-autonomy",
    toAgentSlug: "lattice-engineer",
    collaborationType: "handoff",
    objective: `Immediate generation of ${packet.targetRevision}`,
    packet: serialized,
    status: "accepted",
    handoffHash,
    sourceRef: `direct-dispatch:${workOrderId}:generate-v04-now`,
  });
  const previousHash = await latestForensicHash();
  const details = { workOrderId, handoffId, targetRevision: packet.targetRevision, dispatchMode: packet.dispatchMode, geometryGeneratedByThisRecord: false, originalArtifactsPreserved: true, qualificationGranted: false, externalReleasePerformed: false };
  const auditHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:KAEL_V04_IMMEDIATE_GENERATION:${JSON.stringify(details)}:${handoffHash}`).digest("hex");
  await appendForensicEvent({ action: "KAEL_V04_IMMEDIATE_GENERATION_DISPATCHED", entityType: "agent_collaboration_handoff", entityId: handoffId, hash: auditHash, previousHash, performedBy: ownerId, details });
  await appendLedgerEntry({ eventType: "custom", description: `Immediate Kael generation dispatched for ${packet.targetRevision}; explicit capping and connectivity enforcement required.`, proofHash: auditHash, createdBy: ownerId });
  console.log(JSON.stringify({ ok: true, workOrderId, handoffId, targetRevision: packet.targetRevision, status: "accepted_for_immediate_execution", auditHash }, null, 2));
})().catch((error) => { console.error(error); process.exit(1); });
