import type { Response } from "express";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { getDb, getHiveWorkerJobByOwner } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

function response() {
  let body: unknown;
  let statusCode = 200;
  const sink = { status(code: number) { statusCode = code; return sink; }, json(value: unknown) { body = value; return sink; } };
  return { sink, get result() { return { statusCode, body }; } };
}

async function main() {
  const ownerId = 1;
  const missionId = 450001;
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const worker = await getHiveWorkerJobByOwner(ownerId);
  if (!worker || worker.status !== "active") throw new Error("Owner Hive worker is not active.");
  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, missionId))).limit(1))[0];
  if (!mission || mission.state !== "queued") {
    console.log(JSON.stringify({ status: "not-queued", mission: mission ? { id: mission.id, state: mission.state, runCount: mission.runCount, nextAction: mission.nextAction } : null }, null, 2));
    return;
  }
  const output = response();
  await runHiveWorkerForOwner({ ownerId, workerId: worker.id, expectedMissionId: missionId }, output.sink as unknown as Response);
  const current = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, missionId))).limit(1))[0];
  console.log(JSON.stringify({ status: "executed-selected-continuation", missionId, workerId: worker.id, httpEquivalentStatus: output.result.statusCode, result: output.result.body, mission: current ? { id: current.id, state: current.state, runCount: current.runCount, sourceSprintId: current.sourceSprintId, assignments: current.assignments, lastReport: current.lastReport, nextAction: current.nextAction, blocker: current.blocker } : null }, null, 2));
  if (output.result.statusCode >= 400) process.exitCode = 1;
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
