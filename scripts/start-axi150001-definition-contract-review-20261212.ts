import type { Response } from "express";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { createChiefMission } from "../server/autonomyChief";
import { getDb, getHiveWorkerJobByOwner } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

const ownerId = 1;
const dedupeKey = "chairman:1:axi150001-definition-contract-review-20261212";
const objective = [
  "Run a bounded specialist review of the owner-scoped Vault artifacts vault:4350001 and vault:4350002. ",
  "Artifact vault:4350001 is the new-design lattice definition contract v0.2 at /home/ubuntu/hive-cc-recovery/docs/axi-150001-new-design-lattice-definition-contract-v0.2-20261212.md. ",
  "Artifact vault:4350002 is the new-design evidence ledger v0.2 at /home/ubuntu/hive-cc-recovery/docs/axi-150001-new-design-evidence-ledger-v0.2-20261212.md. ",
  "The Lattice Engineer must review field completeness, density semantics, family separation, orientation notation, manifest requirements, and L0-L3 gate logic. ",
  "The Additive Manufacturing specialist must review the machine-independent screens, evidence-state separation, machine/material dependency register, recoater/laser open fields, and whether any wording could be mistaken for process qualification. ",
  "Use Rocky actual-byte review for the two exact Vault references when available and report retrieval and hash status separately from technical conclusions. ",
  "Return field-level PASS, FAIL, or OPEN dispositions and exact corrections. Preserve OPEN for topology, geometry, machine, material, process, FEA, physical validation, qualification, and release. Do not generate geometry, solve radii, calibrate density, create EOSPRINT jobs, run FEA, fabricate, operate a machine, or make legal/patent claims."
].join("");
const constraints = "Owner-scoped internal R&D review only. Separate the engineering and additive-manufacturing lanes. SIGMA may reconcile findings but may not convert planning records into qualification evidence or authorize protected actions.";

function response() {
  let body: unknown;
  let statusCode = 200;
  const sink = {
    status(code: number) { statusCode = code; return sink; },
    json(value: unknown) { body = value; return sink; },
  };
  return { sink, get result() { return { statusCode, body }; } };
}

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const existing = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.dedupeKey, dedupeKey))).limit(1))[0];
  let missionId = existing?.id;
  const worker = await getHiveWorkerJobByOwner(ownerId);
  if (!worker || worker.status !== "active") throw new Error("The owner Hive worker is not active; no review was queued.");
  if (existing && existing.state !== "queued") {
    console.log(JSON.stringify({ status: "existing-non-queued", missionId, workerId: worker.id, state: existing.state, runCount: existing.runCount }, null, 2));
    return;
  }
  if (!missionId) missionId = await createChiefMission({ ownerId, workerId: worker.id, createdBy: ownerId, objective, constraints, dedupeKey });
  const output = response();
  await runHiveWorkerForOwner({ ownerId, workerId: worker.id, expectedMissionId: missionId }, output.sink as unknown as Response);
  const current = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, missionId))).limit(1))[0];
  console.log(JSON.stringify({
    status: "executed",
    missionId,
    workerId: worker.id,
    httpEquivalentStatus: output.result.statusCode,
    result: output.result.body,
    mission: current ? {
      id: current.id,
      state: current.state,
      runCount: current.runCount,
      sourceSprintId: current.sourceSprintId,
      assignments: current.assignments,
      lastReport: current.lastReport,
      nextAction: current.nextAction,
      blocker: current.blocker,
    } : null,
  }, null, 2));
  if (output.result.statusCode >= 400) process.exitCode = 1;
}

main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
