import type { Response } from "express";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { createChiefMission } from "../server/autonomyChief";
import { getDb, getHiveWorkerJobByOwner } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

const ownerId = 1;
const dedupeKey = "chairman:1:axi150001-lattice-21chunk-review-20261212";
const objective = [
  "Run a fresh bounded Lattice Engineer review using the complete adjusted-buffer Rocky receipt vault:4650001 and all 21 complete content chunks: vault:4350001 chunks 1-10 and vault:4350002 chunks 1-11, each requested with chunkSize 900. ",
  "Before technical judgment, confirm the receipt's two whole-file SHA-256 matches and cite source document plus chunk number/range. Do not use prior truncated specialist packets as source evidence. ",
  "Return only a compact field matrix, maximum 30 rows, with columns field, PASS/FAIL/OPEN, source document/chunk(s), and one short correction. Cover topology identity, strut-versus-wall family separation, density formula/basis/mapping/tolerance, cell period, envelope, boundary rules, reproducibility manifest, O-1/O-2 notation, rotation center, transforms, offsets, load direction, and L0-L3 gates. ",
  "Use PASS only for an explicit source-backed planning-contract disposition; use OPEN for absent, ambiguous, provisional, or non-qualified engineering evidence. Do not include retrieval narrative, do not repeat source text, and do not generate geometry, solve radii, calibrate density, create EOSPRINT jobs, run FEA, fabricate, operate a machine, or make legal/patent claims."
].join("");
const constraints = "Owner-scoped internal lattice engineering review only. Use Rocky for actual managed bytes and per-chunk extraction; receipt vault:4650001 is a custody/coverage aid, not technical validation. This is a new post-repair mission and must not replay or overwrite missions 390001, 420001, or 450001. Preserve OPEN for unresolved fields and keep EOSPRINT, FEA, fabrication, qualification, and release gates open.";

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
  if (!worker || worker.status !== "active") throw new Error("The owner Hive worker is not active; no review was queued.");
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
