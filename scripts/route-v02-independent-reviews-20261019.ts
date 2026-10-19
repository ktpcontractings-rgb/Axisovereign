import { createHash } from "node:crypto";
import { getDb, getOrCreateBoardroomSession, getUserByOpenId } from "../server/db";
import { ENV } from "../server/_core/env";
import { agents, agentCollaborationHandoffs } from "../drizzle/schema";
import { and, eq } from "drizzle-orm";

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const base = "controlled-geometry-g1:AXI-LATTICE-GEO-20261019-01:v0.2";
const reviews = [
  { slug: "metrology-qa-engineer", objective: "Independent topology and mesh-readiness review", scope: "Recompute or inspect the candidate surface metrics, confirm whether the topology gate is correctly blocked, and specify the minimum evidence required for a passing revision." },
  { slug: "fea-simulation-engineer", objective: "Independent solver-readiness review", scope: "Review the blocked topology receipt and controlled FEA inputs; confirm that volume meshing, CalculiX deck generation, convergence, and solver execution must remain blocked until topology passes." }
];

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner || owner.role !== "admin") throw new Error("Owner-admin context required");
  const session = await getOrCreateBoardroomSession(owner.id);
  if (!session) throw new Error("Boardroom session unavailable");
  const out: unknown[] = [];
  for (const review of reviews) {
    const reviewer = (await db.select({ id: agents.id, slug: agents.slug, name: agents.name }).from(agents).where(and(eq(agents.slug, review.slug), eq(agents.status, "active"))).limit(1))[0];
    if (!reviewer) throw new Error(`Reviewer unavailable: ${review.slug}`);
    const packet = JSON.stringify({
      workOrderId: "AXI-LATTICE-GEO-20261019-01",
      candidatePackage: "AXI-LATTICE-REPAIR-STUDY-20261019-v0.2",
      candidateStlSha256: "2083adb7421206e5712e26f2908445562321a919a2a045d3a3d29faa311afb7c",
      candidateVaultStatus: "local internal candidate; not yet managed",
      baselineVaultIds: [3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009],
      topologyReceipt: { status: "blocked-open-or-invalid-surface", watertight: false, isVolume: false, windingConsistent: false, boundaryEdges: 212831, eulerNumber: -64505 },
      controlledInputs: ["ti-6al-4v-study-card-v1", "mesh-acceptance-v1", "compression-boundary-conditions-v1", "mesh-convergence-plan-v1"],
      objective: review.objective,
      scope: review.scope,
      boundary: "Review activity only. Do not modify baseline artifacts, execute source artifacts, run a solver, grant qualification, authorize manufacturing, or release externally.",
      mandatoryLabel: "Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data."
    });
    const sourceRef = `${base}:${review.slug}`;
    const existing = (await db.select({ id: agentCollaborationHandoffs.id, status: agentCollaborationHandoffs.status, handoffHash: agentCollaborationHandoffs.handoffHash }).from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, sourceRef))).limit(1))[0];
    if (existing) { out.push({ reviewer, reused: true, handoffId: existing.id, status: existing.status, handoffHash: existing.handoffHash }); continue; }
    const inserted = await db.insert(agentCollaborationHandoffs).values({ ownerId: owner.id, sessionId: session.id, fromAgentSlug: "chairman", toAgentSlug: reviewer.slug, collaborationType: "handoff", objective: review.objective, packet, handoffHash: sha256(packet), status: "proposed", sourceRef });
    const handoffId = Number(inserted[0].insertId);
    out.push({ reviewer, reused: false, handoffId, status: "proposed", handoffHash: sha256(packet), sourceRef });
  }
  console.log(JSON.stringify(out, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); });
