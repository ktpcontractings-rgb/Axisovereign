import type { Response } from "express";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { createChiefMission } from "../server/autonomyChief";
import { getDb, getHiveWorkerJobByOwner } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

const ownerId = 1;
const dedupeKey = "chairman:1:lattice-am-parameterization-review-20261211";
const objective = [
  "Review the proposed lattice candidate-parameterization worksheet at ",
  "/home/ubuntu/hive-cc-recovery/docs/axi-150001-lattice-candidate-parameterization-v0.1-20261211.md ",
  "as the Additive Manufacturing specialist. Assess manufacturability-related completeness independently of EOSPRINT, including minimum feature rules, support and recoater implications, powder evacuation, thermal assumptions, material and process prerequisites, orientation-specific down-facing geometry, and measurement/witness traceability. ",
  "Return exact missing fields and bounded corrections. Do not generate geometry, run FEA, claim qualification, authorize fabrication, or claim machine/process validation."
].join("");
const constraints = "Internal R&D review only; EOSPRINT remains deferred. No external actions, machine operation, fabrication, FEA execution, patent filing, or release. Treat all dimensions and density values as provisional planning assumptions and preserve design-versus-measured separation.";

function response() {
  let body: unknown;
  let statusCode = 200;
  const sink = { status(code: number) { statusCode = code; return sink; }, json(value: unknown) { body = value; return sink; } };
  return { sink, get result() { return { statusCode, body }; } };
}

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const existing = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.dedupeKey, dedupeKey))).limit(1))[0];
  let missionId = existing?.id;
  if (existing && existing.state !== "queued") {
    console.log(JSON.stringify({ status: "existing-non-queued", missionId, state: existing.state, runCount: existing.runCount }));
    return;
  }
  const worker = await getHiveWorkerJobByOwner(ownerId);
  if (!worker || worker.status !== "active") throw new Error("The existing owner Hive worker is not active; no mission was queued.");
  if (!missionId) missionId = await createChiefMission({ ownerId, workerId: worker.id, createdBy: ownerId, objective, constraints, dedupeKey });
  const output = response();
  await runHiveWorkerForOwner({ ownerId, workerId: worker.id, expectedMissionId: missionId }, output.sink as unknown as Response);
  const current = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, missionId))).limit(1))[0];
  console.log(JSON.stringify({ status: "executed", missionId, workerId: worker.id, httpEquivalentStatus: output.result.statusCode, result: output.result.body, mission: current ? { id: current.id, state: current.state, runCount: current.runCount, sourceSprintId: current.sourceSprintId, assignments: current.assignments, lastReport: current.lastReport, nextAction: current.nextAction, blocker: current.blocker } : null }, null, 2));
  if (output.result.statusCode >= 400) process.exitCode = 1;
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
