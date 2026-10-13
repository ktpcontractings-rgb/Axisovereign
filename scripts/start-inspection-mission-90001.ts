import { writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import type { Response } from "express";
import { runHiveWorkerForOwner } from "../server/hiveWorker";
import { getDb, appendForensicEvent, latestForensicHash } from "../server/db";
import { autonomyMissions } from "../drizzle/schema";
import { and, eq } from "drizzle-orm";

const outputDir = "/home/ubuntu/exports/bridge-weld-lidar-rtk-restart-2026-10-13";
const input = { ownerId: 1, workerId: 1, expectedMissionId: 90001 };

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, input.ownerId), eq(autonomyMissions.id, input.expectedMissionId))).limit(1))[0];
  if (!mission || mission.state !== "queued" || mission.runCount !== (process.argv.includes("--corrected-planner-retry") ? 1 : 0)) throw new Error("First cycle already started or mission no longer queued; no duplicate run will be launched.");
  const startedAtUtc = new Date().toISOString();
  const previousHash = await latestForensicHash();
  const details = { ...input, startedAtUtc, source: "explicit_owner_manus_request", mode: "one_time_internal_worker_execution", scheduleChanged: false, cronIdentityImpersonated: false, projectCompleted: false };
  const auditHash = createHash("sha256").update(JSON.stringify({ previousHash, details })).digest("hex");
  await appendForensicEvent({ action: "OWNER_MANUAL_HIVE_CYCLE_REQUESTED", entityType: "autonomy_mission", entityId: input.expectedMissionId, performedBy: input.ownerId, previousHash, hash: auditHash, details });
  console.log(JSON.stringify({ phase: "starting-owner-authorized-cycle", ...details }));
  let httpEquivalentStatus = 200;
  let body: unknown;
  const sink = {
    status(code: number) { httpEquivalentStatus = code; return sink; },
    json(value: unknown) { body = value; return sink; },
  };
  await runHiveWorkerForOwner(input, sink as unknown as Response);
  const current = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, input.ownerId), eq(autonomyMissions.id, input.expectedMissionId))).limit(1))[0];
  const receipt = { ...details, auditHash, finishedAtUtc: new Date().toISOString(), httpEquivalentStatus, result: body, liveMission: current ? { id: current.id, state: current.state, runCount: current.runCount, sourceSprintId: current.sourceSprintId, assignments: current.assignments, lastReport: current.lastReport, nextAction: current.nextAction, blocker: current.blocker, lastRunHash: current.lastRunHash, leaseExpiresAt: current.leaseExpiresAt } : null };
  await mkdir(outputDir, { recursive: true });
  const receiptPath = `${outputDir}/first-cycle-execution-receipt.json`;
  await writeFile(receiptPath, JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify({ phase: "cycle-returned", httpEquivalentStatus, result: body, state: current?.state, runCount: current?.runCount, receiptPath }));
  if (httpEquivalentStatus >= 400) process.exitCode = 1;
}
main().then(() => process.exit(process.exitCode ?? 0)).catch(error => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
