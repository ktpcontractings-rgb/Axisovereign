import type { Response } from "express";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { createChiefMission } from "../server/autonomyChief";
import { appendForensicEvent, getDb, getHiveWorkerJobByOwner, latestForensicHash } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

const ownerId = 1;
const oldMissionId = 300001;
const worksheet = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-lattice-candidate-parameterization-v0.1-20261211.md";
const dedupeKey = "chairman:1:lattice-am-local-source-review-20261211";
const objective = `Review the owner-provided worksheet bytes at ${worksheet} directly. The Hive runner will bind the exact local file contents into the specialist prompt; do not use Rocky, do not search for another copy, and do not report retrieval as a prerequisite. Perform an independent Additive Manufacturing manufacturability completeness review covering minimum feature rules, support/recoater constraints, powder evacuation, thermal assumptions, material/process prerequisites, orientation-specific down-facing geometry, and measurement/witness traceability. Return a field-by-field gap table with bounded corrective wording. Do not generate geometry, run FEA, claim qualification, or authorize fabrication.`;
const constraints = "Internal exploratory review of owner-provided planning input only; local worksheet bytes are declared input, not independent evidence. EOSPRINT remains deferred. No external actions, machine operation, fabrication, FEA, patent filing, or release.";
function response() { let body: unknown; let statusCode = 200; const sink = { status(code: number) { statusCode = code; return sink; }, json(value: unknown) { body = value; return sink; } }; return { sink, get result() { return { statusCode, body }; } }; }
async function main() {
  const db = await getDb(); if (!db) throw new Error("Database unavailable");
  const bytes = await readFile(worksheet); const worksheetSha256 = createHash("sha256").update(bytes).digest("hex");
  const old = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.id, oldMissionId), eq(autonomyMissions.ownerId, ownerId))).limit(1))[0];
  if (old?.state === "queued") {
    const previousHash = await latestForensicHash(); const details = { missionId: oldMissionId, ownerId, reason: "retrieval-dependent AM attempt superseded by exact owner-local source review", worksheet, worksheetSha256 };
    const hash = createHash("sha256").update(JSON.stringify({ previousHash, details })).digest("hex");
    await db.update(autonomyMissions).set({ state: "blocked", blocker: "Superseded by a distinct owner-local source review mission; prior retrieval-dependent attempt produced no worksheet review." }).where(and(eq(autonomyMissions.id, oldMissionId), eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.state, "queued")));
    await appendForensicEvent({ action: "OWNER_MISSION_SUPERSEDED_LOCAL_SOURCE_REVIEW", entityType: "autonomy_mission", entityId: oldMissionId, performedBy: ownerId, previousHash, hash, details });
  }
  const existing = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.dedupeKey, dedupeKey))).limit(1))[0];
  let missionId = existing?.id;
  const worker = await getHiveWorkerJobByOwner(ownerId); if (!worker || worker.status !== "active") throw new Error("Owner Hive worker is not active.");
  if (!missionId) missionId = await createChiefMission({ ownerId, workerId: worker.id, createdBy: ownerId, objective, constraints, dedupeKey });
  if (existing && existing.state !== "queued") { console.log(JSON.stringify({ status: "existing-non-queued", missionId, state: existing.state, worksheetSha256 })); return; }
  const output = response(); await runHiveWorkerForOwner({ ownerId, workerId: worker.id, expectedMissionId: missionId }, output.sink as unknown as Response);
  const current = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, missionId))).limit(1))[0];
  console.log(JSON.stringify({ status: "executed", missionId, worksheetSha256, httpEquivalentStatus: output.result.statusCode, result: output.result.body, mission: current ? { id: current.id, state: current.state, runCount: current.runCount, sourceSprintId: current.sourceSprintId, assignments: current.assignments, lastReport: current.lastReport, nextAction: current.nextAction, blocker: current.blocker } : null }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
