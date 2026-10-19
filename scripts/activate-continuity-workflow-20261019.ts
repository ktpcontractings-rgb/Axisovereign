import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { agentCollaborationHandoffs, autonomyMissions } from "../drizzle/schema";
import {
  appendForensicEvent,
  appendLedgerEntry,
  createAgentCollaborationHandoff,
  getDb,
  latestForensicHash,
} from "../server/db";

const OWNER_ID = 1;
const MISSION_ID = 90001;
const SESSION_ID = 390001;
const WORK_ORDER_ID = "AXI-LATTICE-GEO-20261019-02";
const BASELINE = [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009];

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

const kaelObjective =
  "Create the next controlled lattice geometry revision from the preserved v0.1 baseline and the recorded G1 repair-study requirements; do not overwrite Vault 3930003–3930009.";
const kaelPacket = JSON.stringify({
  workOrderId: WORK_ORDER_ID,
  priorWorkOrderId: "AXI-LATTICE-GEO-20261019-01",
  reviewerSlug: "lattice-engineer",
  reviewer: "Dr. Kael Struthers",
  baselineVaultIds: BASELINE,
  requiredInputs: [
    "authoritative parametric source if recoverable",
    "otherwise explicitly labeled repair-study generator",
    "unit cell, envelope, strut/wall thickness, porosity, boundary treatment, minimum feature size, and units",
    "change manifest and SHA-256 receipts for every new artifact",
  ],
  requiredOutputs: [
    "new separately versioned geometry revision, not a replacement for v0.1 or v0.2",
    "source/parameter manifest",
    "topology receipt with boundary, manifold, winding, component, self-intersection, scale, and reproducibility metrics",
    "cross-file comparison against the preserved baseline",
  ],
  gate: "G1 source/revision creation; G2 topology remains a hard gate before solver interpretation.",
  boundaries: {
    internalOnly: true,
    noExternalRelease: true,
    noManufacturingRelease: true,
    noQualification: true,
    no15000PsiClaim: true,
    preserveBaseline: true,
  },
});

const tensorObjective =
  "Continue the independent FEA, volumetric-meshing, and convergence lane from the existing proposed handoff, using the preserved baseline and the next controlled geometry revision when available.";
const tensorPacket = JSON.stringify({
  workOrderId: WORK_ORDER_ID,
  priorHandoffIds: [3960003, 3930002],
  reviewerSlug: "fea-simulation-engineer",
  reviewer: "Dr. Tensor Nakamura",
  baselineVaultIds: BASELINE,
  continuationMode: "independent_parallel_internal_work",
  allowedNow: [
    "review the existing controlled material card, boundary-condition document, convergence plan, and recorded v0.2 failure",
    "prepare volumetric-mesh and CalculiX deck structure, solver assumptions, result fields, and convergence bookkeeping",
    "run only on a geometry candidate that independently passes the topology/mesh-readiness gate",
    "use a clearly labeled synthetic/control geometry for toolchain validation if the lattice candidate remains blocked",
  ],
  hardStops: [
    "do not run FEA on the failed v0.2 open surface",
    "do not treat a preparatory deck, synthetic run, or convergence scaffold as lattice validation",
    "do not claim qualification, physical correlation, manufacturing readiness, or 15,000 PSI performance",
  ],
  dependencyOverride: "Okafor's prior failure is preserved as evidence, but it does not stop Tensor's independent preparation or a run on a newly passing revision.",
  boundaries: {
    internalOnly: true,
    noExternalRelease: true,
    noQualification: true,
    noPhysicalValidation: true,
  },
});

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");

  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.id, MISSION_ID), eq(autonomyMissions.ownerId, OWNER_ID))).limit(1))[0];
  if (!mission) throw new Error(`Mission ${MISSION_ID} not found`);

  const bridgeNextAction =
    "Continue Bridge/Weld acquisition architecture from existing knowledge: produce Baseline Evidence Register v1, System Interface Map v1, and the smallest synthetic capture-to-twin-to-finding receipt; Rocky retrieval is supplemental and may not stop independent architecture or synthetic work unless a specific deliverable genuinely requires bytes.";
  const bridgeBlocker =
    "Rocky artifact retrieval remains an evidence gap only. Continue all independent architecture, interface, synthetic, and evidence-packaging tasks; pause only the specific byte-dependent claim or comparison.";
  const bridgeAssignments = [
    {
      agentSlug: "drone-uas-specialist",
      task: "Draft the LiDAR/RTK/UAS acquisition and registration interface from the existing bridge-inspection baseline, including CRS, units, transforms, calibration, timing, RTK states, GNSS-denied coverage, occlusions, and swarm-loss handling.",
      evidenceRequired: "Existing Mission 90001 requirements plus any Rocky receipts; label historical leads, current facts, and unresolved gaps.",
    },
    {
      agentSlug: "systems-architect-mbse",
      task: "Draft the versioned bridge/component/weld digital-twin interface and the smallest reproducible capture-to-finding synthetic demonstration from the existing architecture.",
      evidenceRequired: "Existing digital-twin, provenance, TDA, and interface knowledge; Rocky bytes only where available.",
    },
    {
      agentSlug: "cyrus-blackwell",
      task: "Draft the zero-trust evidence-receipt controls and test matrix for alteration, deletion, reordering, replay, missing dependencies, cross-owner access, revocation, and unauthorized bytes.",
      evidenceRequired: "Existing Truth Tax, audit, identity, and security requirements; no protected Root substance.",
    },
    {
      agentSlug: "molecular-engineer",
      task: "Draft the weld/material/NDE inspection evidence interface, separating surface LiDAR findings from subsurface weld acceptance and specifying modality, uncertainty, defect taxonomy, and qualified ground truth.",
      evidenceRequired: "Existing weld/material requirements and historical handoffs; distinguish targets from measured results.",
    },
  ];

  await db.update(autonomyMissions).set({
    state: "queued",
    nextAction: bridgeNextAction,
    blocker: bridgeBlocker,
    assignments: bridgeAssignments,
    lastReport: "Chairman continuity override: preserve all prior evidence and continue independent Bridge/Weld work without waiting for Rocky bytes.",
    leaseExpiresAt: null,
  }).where(and(eq(autonomyMissions.id, MISSION_ID), eq(autonomyMissions.ownerId, OWNER_ID)));

  // Release Tensor's latest proposed solver handoff without changing the historical record.
  await db.update(agentCollaborationHandoffs).set({ status: "accepted" }).where(and(
    eq(agentCollaborationHandoffs.id, 3960003),
    eq(agentCollaborationHandoffs.ownerId, OWNER_ID),
    eq(agentCollaborationHandoffs.toAgentSlug, "fea-simulation-engineer"),
  ));

  const existingKael = await db.select({ id: agentCollaborationHandoffs.id }).from(agentCollaborationHandoffs).where(and(
    eq(agentCollaborationHandoffs.ownerId, OWNER_ID),
    eq(agentCollaborationHandoffs.sourceRef, `continuity-override:${WORK_ORDER_ID}:kael`),
  )).limit(1);
  if (!existingKael.length) {
    await createAgentCollaborationHandoff({
      ownerId: OWNER_ID,
      sessionId: SESSION_ID,
      fromAgentSlug: "chief-of-autonomy",
      toAgentSlug: "lattice-engineer",
      collaborationType: "handoff",
      objective: kaelObjective,
      packet: kaelPacket,
      status: "accepted",
      handoffHash: hash(kaelPacket),
      sourceRef: `continuity-override:${WORK_ORDER_ID}:kael`,
    });
  }

  const existingTensor = await db.select({ id: agentCollaborationHandoffs.id }).from(agentCollaborationHandoffs).where(and(
    eq(agentCollaborationHandoffs.ownerId, OWNER_ID),
    eq(agentCollaborationHandoffs.sourceRef, `continuity-override:${WORK_ORDER_ID}:tensor`),
  )).limit(1);
  if (!existingTensor.length) {
    await createAgentCollaborationHandoff({
      ownerId: OWNER_ID,
      sessionId: SESSION_ID,
      fromAgentSlug: "chief-of-autonomy",
      toAgentSlug: "fea-simulation-engineer",
      collaborationType: "handoff",
      objective: tensorObjective,
      packet: tensorPacket,
      status: "accepted",
      handoffHash: hash(tensorPacket),
      sourceRef: `continuity-override:${WORK_ORDER_ID}:tensor`,
    });
  }

  const previousHash = await latestForensicHash();
  const details = {
    missionId: MISSION_ID,
    workOrderId: WORK_ORDER_ID,
    priorBaselineVaultIds: BASELINE,
    tensor: "activated independently from proposed handoff; hard topology gates preserved",
    kael: "new controlled G1 geometry revision requested",
    bridgeWeld: "continued from existing knowledge; Rocky no longer global blocker",
    okafor: "prior review preserved; no deletion or new assignment required",
    externalActionPerformed: false,
    qualificationGranted: false,
    physicalValidation: false,
  };
  const eventHash = hash(`${previousHash ?? "GENESIS"}:CONTINUITY_OVERRIDE:${JSON.stringify(details)}`);
  await appendForensicEvent({
    action: "CONTINUITY_OVERRIDE_APPLIED",
    entityType: "autonomy_mission",
    entityId: MISSION_ID,
    hash: eventHash,
    previousHash,
    performedBy: OWNER_ID,
    details,
  });
  await appendLedgerEntry({
    eventType: "custom",
    description: `Continuity override applied to Mission ${MISSION_ID}: Tensor activated independently, Kael issued ${WORK_ORDER_ID}, Bridge/Weld released from Rocky-only blocking. Internal work only; no qualification or release granted.`,
    proofHash: eventHash,
    createdBy: OWNER_ID,
  });

  console.log(JSON.stringify({
    ok: true,
    missionId: MISSION_ID,
    missionState: "queued",
    tensor: "accepted/activated",
    kaelWorkOrder: WORK_ORDER_ID,
    bridgeWeld: "queued to continue independently",
    rocky: "supplemental evidence dependency only",
    auditHash: eventHash,
  }, null, 2));
}

main().catch((error) => { console.error(error); process.exit(1); });
