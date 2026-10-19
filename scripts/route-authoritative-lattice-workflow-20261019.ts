import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { getDb, getUserByOpenId } from "../server/db";
import { ENV } from "../server/_core/env";
import {
  agents,
  agentCollaborationHandoffs,
  boardroomMessages,
  boardroomSessions,
  forensicEvents,
  truthLedgerEntries,
} from "../drizzle/schema";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const sourceRef = "owner:authoritative-lattice-workflow:20261019:v1";
const baselineRefs = ["Vault 3930003", "Vault 3930004", "Vault 3930005", "Vault 3930006", "Vault 3930007", "Vault 3930008", "Vault 3930009"];

const workflow = `AUTHORITATIVE LATTICE RECOVERY WORKFLOW — AXI-LATTICE-GEO-20261019-v1

Lead: Dr. Kael Struthers @lattice-engineer
Required collaborators: Dr. Precision Okafor @metrology-qa-engineer; Dr. Tensor Nakamura @fea-simulation-engineer; Dr. Kaelen Morrow @molecular-engineer

Objective
Create the missing, separately versioned engineering package needed to move beyond the blocked v0.1 concept. The original Vault 3930003–3930009 artifacts are immutable evidence and must not be edited, repaired in place, overwritten, or represented as qualified.

Phase G0 — Freeze and baseline
1. Preserve and reference Vault 3930003–3930009 unchanged.
2. Use the recorded v0.1 hashes and Rocky evidence only as lineage inputs; do not treat them as fresh technical validation.
3. Create a change manifest that names the baseline IDs, baseline hashes, tool versions, units assumptions, and the reason for the new revision.

Phase G1 — Authoritative geometry source
4. Kael leads creation or recovery of an authoritative parametric source. Preferred path: a native, reviewable lattice generator/SCAD/CAD source defining unit cell, envelope, wall/strut thickness, porosity, boundary treatment, minimum feature size, and units.
5. If no authoritative source can be recovered, create a separately labeled repair-study generator and record every assumption; do not call it a reconstruction of the original design.
6. Generate axi_lattice_coupon_v0_2 as a new artifact set. Never replace v0.1.

Phase G2 — Metrology and topology gate
7. Okafor independently checks v0.2: parseability, duplicate and zero-area facets, boundary edges, non-manifold edges/vertices, winding, connected components, self-intersections, scale, bounds, minimum feature size, and reproducibility from source.
8. Kael compares source parameters against measured v0.2 geometry and issues a signed-by-hash comparison report.
9. Stop if any hard mesh-readiness gate fails. Repair or re-export v0.2 and repeat; do not proceed to solver work on a failed candidate.

Phase G3 — Materials and solver inputs
10. Kaelen reviews the controlled Ti-6Al-4V study card, material/process assumptions, units, and AM limitations. No material property becomes a qualification claim without source and applicability limits.
11. Tensor creates a solver-ready volumetric mesh and CalculiX input deck only after Okafor records a passing topology/mesh-readiness result.
12. The deck must explicitly contain element type, material assignment, compression boundary conditions, load control, contact assumptions if applicable, output fields, solver version, and input hashes.

Phase G4 — Mesh convergence and evidence
13. Tensor runs the predefined coarse/medium/fine convergence sequence, records mesh quality and displacement/stress results, and hashes every input/output.
14. Okafor independently checks mesh statistics and result reproducibility.
15. Kael reconciles source, geometry, mesh, material, boundary conditions, convergence, and solver outputs into one cross-file evidence matrix.

Acceptance gates
- G0 baseline preserved: required.
- G1 authoritative or explicitly labeled repair-study source: required.
- G2 topology and mesh-readiness pass: required.
- G3 solver-ready deck and controlled material inputs: required.
- G4 three-level convergence and independent QA: required.
- Physical compression correlation: still pending until real test data exists.

Deliverables
A. v0.2 source/generator and parameter manifest.
B. v0.2 STL/CAD export with SHA-256 manifest.
C. Okafor topology and mesh-acceptance report.
D. Kaelen material/process applicability review.
E. Tensor volumetric mesh, CalculiX input deck, and solver-output hashes.
F. Three-level convergence report.
G. Kael final cross-file evidence matrix and next-gate recommendation.

Boundaries
Internal-only. No external release, licensing, manufacturing authorization, 15,000 PSI claim, or technical qualification. Review activity is not professional certification. Any failed gate remains failed until new evidence is recorded.`;

const participants = [
  { slug: "lattice-engineer", role: "lead", objective: "Own G0–G4 coordination, authoritative source or explicitly labeled repair-study decision, and final cross-file evidence matrix." },
  { slug: "metrology-qa-engineer", role: "independent QA", objective: "Independently measure v0.2 topology, scale, feature size, mesh readiness, and reproducibility; stop on hard-gate failure." },
  { slug: "fea-simulation-engineer", role: "solver lane", objective: "After a passing topology gate, create the volumetric mesh, CalculiX deck, and three-level convergence evidence." },
  { slug: "molecular-engineer", role: "materials/process", objective: "Review Ti-6Al-4V material/process applicability, units, AM assumptions, and limitations before solver interpretation." },
] as const;

async function main() {
  const db = await getDb();
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!db || !owner || owner.role !== "admin") throw new Error("Owner-admin database required.");

  const session = (await db.select({ id: boardroomSessions.id })
    .from(boardroomSessions)
    .where(and(eq(boardroomSessions.userId, owner.id), eq(boardroomSessions.isActive, true)))
    .orderBy(desc(boardroomSessions.updatedAt))
    .limit(1))[0];
  if (!session) throw new Error("No active Boardroom session found.");

  const identities = await db.select({ slug: agents.slug, name: agents.name, title: agents.title, status: agents.status })
    .from(agents)
    .where(eq(agents.status, "active"));
  const identityMap = new Map(identities.map((identity) => [identity.slug, identity]));
  for (const participant of participants) {
    if (!identityMap.has(participant.slug)) throw new Error(`Required active agent is missing: ${participant.slug}`);
  }

  const workflowHash = sha256(workflow);
  const result = await db.transaction(async (tx) => {
    const existingMessage = (await tx.select({ id: boardroomMessages.id })
      .from(boardroomMessages)
      .where(and(eq(boardroomMessages.userId, owner.id), eq(boardroomMessages.sourceRef, sourceRef)))
      .limit(1))[0];
    if (existingMessage) {
      return { reused: true, sessionId: session.id, messageId: existingMessage.id, workflowHash, handoffs: [] };
    }

    const messageId = Number((await tx.insert(boardroomMessages).values({
      sessionId: session.id,
      userId: owner.id,
      role: "system",
      sourceRef,
      content: `[Owner-routed engineering workflow — internal routing notice]\\n\\n${workflow}\\n\\nBoardroom participants: ${participants.map((participant) => `@${participant.slug}`).join(", ")}. This is a proposed execution workflow; no technical qualification, physical validation, or external release is claimed.`,
    }))[0].insertId);

    const handoffs: Array<{ id: number; toAgentSlug: string; status: string }> = [];
    for (const participant of participants) {
      const packet = JSON.stringify({
        workflowVersion: "AXI-LATTICE-GEO-20261019-v1",
        workflowHash,
        sessionId: session.id,
        lead: "lattice-engineer",
        recipientRole: participant.role,
        objective: participant.objective,
        baselineRefs,
        requiredCollaborators: participants.map((item) => item.slug),
        workflow,
        boundaries: { internalOnly: true, externalRelease: false, qualificationGranted: false, physicalValidation: false },
      });
      const handoffHash = sha256(packet);
      const id = Number((await tx.insert(agentCollaborationHandoffs).values({
        ownerId: owner.id,
        sessionId: session.id,
        fromAgentSlug: "lattice-engineer",
        toAgentSlug: participant.slug,
        collaborationType: participant.slug === "lattice-engineer" ? "summon" : "handoff",
        objective: `Create the missing authoritative lattice engineering evidence for ${participant.role} lane; preserve v0.1 and fail closed on missing inputs.`,
        packet,
        status: "proposed",
        handoffHash,
        sourceRef: `${sourceRef}:handoff:${participant.slug}`,
      }))[0].insertId);
      handoffs.push({ id, toAgentSlug: participant.slug, status: "proposed" });
    }

    const ledger = Number((await tx.insert(truthLedgerEntries).values({
      eventType: "custom",
      createdBy: owner.id,
      proofHash: workflowHash,
      description: `Owner routed internal authoritative lattice workflow ${sourceRef} into Boardroom session ${session.id}; baseline Vault 3930003–3930009 preserved; proposed participants include Kael, Kaelen, Okafor, and Tensor; no qualification or release.`,
    }))[0].insertId);
    const priorHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash ?? null;
    const details = { sourceRef, sessionId: session.id, messageId, handoffs, workflowHash, baselineRefs, participants, internalOnly: true, actualAgentResponses: false, qualificationGranted: false, externalRelease: false };
    const forensicId = Number((await tx.insert(forensicEvents).values({
      action: "AUTHORITATIVE_LATTICE_WORKFLOW_ROUTED",
      entityType: "boardroom_session",
      entityId: session.id,
      performedBy: owner.id,
      previousHash: priorHash,
      hash: sha256(JSON.stringify({ priorHash, details })),
      details,
    }))[0].insertId);
    return { reused: false, sessionId: session.id, messageId, ledgerId: ledger, forensicId, workflowHash, handoffs };
  });

  console.log(JSON.stringify({ ...result, workflow, participantIdentities: participants.map((participant) => identityMap.get(participant.slug)) }, null, 2));
}

main().catch((error) => { console.error(error); process.exit(1); });
