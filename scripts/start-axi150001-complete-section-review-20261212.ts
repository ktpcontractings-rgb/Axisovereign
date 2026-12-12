import type { Response } from "express";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { createChiefMission } from "../server/autonomyChief";
import { getDb, getHiveWorkerJobByOwner } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

const ownerId = 1;
const dedupeKey = "chairman:1:axi150001-complete-section-review-20261212";
const objective = [
  "Run a new bounded follow-up review of exact Vault artifacts vault:4350001 and vault:4350002. ",
  "Obtain complete section-level source extracts before judging fields; do not rely on page-1 excerpts or prior truncated packets. ",
  "Assign the Lattice Engineer to return only a compact field matrix with columns field, PASS/FAIL/OPEN, source section, and one short correction. Cover topology identity, family separation, density formula/basis/mapping/tolerance, cell period, envelope, boundary rules, reproducibility manifest, O-1/O-2 notation, rotation center, transforms, offsets, load direction, and L0-L3 gates. ",
  "Assign the Additive Manufacturing specialist to return only a compact field matrix with the same columns. Cover machine-independent screens, evidence-state separation, machine/material identity, recoater, laser, process, thermal, support, powder access, measurement, FEA, validation, qualification, and release. ",
  "Use no more than 40 matrix rows per specialist. Do not include narrative retrieval summaries. Preserve OPEN whenever a source field or complete section extract is absent. Do not generate geometry, solve radii, calibrate density, create EOSPRINT jobs, run FEA, fabricate, operate a machine, or make legal/patent claims."
].join("");
const constraints = "Owner-scoped internal review only. Exact Vault-byte identity must be reported separately from technical status. This follow-up exists to replace the truncated field matrix; it does not authorize geometry, machine work, FEA, fabrication, qualification, or release.";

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
  const worker = await getHiveWorkerJobByOwner(ownerId);
  if (!worker || worker.status !== "active") throw new Error("The owner Hive worker is not active; no follow-up was queued.");
  if (existing && existing.state !== "queued") {
    console.log(JSON.stringify({ status: "existing-non-queued", missionId, workerId: worker.id, state: existing.state, runCount: existing.runCount }, null, 2));
    return;
  }
  if (!missionId) missionId = await createChiefMission({ ownerId, workerId: worker.id, createdBy: ownerId, objective, constraints, dedupeKey });
  const output = response();
  await runHiveWorkerForOwner({ ownerId, workerId: worker.id, expectedMissionId: missionId }, output.sink as unknown as Response);
  const current = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, missionId))).limit(1))[0];
  console.log(JSON.stringify({ status: "executed", missionId, workerId: worker.id, httpEquivalentStatus: output.result.statusCode, result: output.result.body, mission: current ? { id: current.id, state: current.state, runCount: current.runCount, sourceSprintId: current.sourceSprintId, assignments: current.assignments, lastReport: current.lastReport, nextAction: current.nextAction, blocker: current.blocker } : null }, null, 2));
  if (output.result.statusCode >= 400) process.exitCode = 1;
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
