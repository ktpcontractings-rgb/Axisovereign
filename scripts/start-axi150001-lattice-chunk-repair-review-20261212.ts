import type { Response } from "express";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { createChiefMission } from "../server/autonomyChief";
import { getDb, getHiveWorkerJobByOwner } from "../server/db";
import { runHiveWorkerForOwner } from "../server/hiveWorker";

const ownerId = 1;
const dedupeKey = "chairman:1:axi150001-lattice-chunk-repair-review-20261212";
const objective = [
  "Run a fresh bounded Lattice Engineer review using Rocky's repaired chunk retrieval path for exact owner-managed Vault artifacts vault:4350001 and vault:4350002. ",
  "For each artifact, request and inspect every reported text/DOCX chunk needed to cover all source sections; do not rely on a single leading excerpt, prior page-1 output, or any prior truncated packet. Confirm the returned chunk number, chunk count, byte-integrity match, stored SHA-256, and retrieval reference before using source text. ",
  "Return only a compact field matrix with columns field, PASS/FAIL/OPEN, source section or chunk, and one short correction. Cover topology identity, strut-versus-wall family separation, density formula/basis/mapping/tolerance, cell period, envelope, boundary rules, reproducibility manifest, O-1/O-2 notation, rotation center, transforms, offsets, load direction, and L0-L3 gates. ",
  "Preserve OPEN whenever the complete source section, numeric basis, or required evidence is absent or ambiguous. Do not convert planning text into qualification evidence. Do not generate geometry, solve radii, calibrate density, create EOSPRINT jobs, run FEA, fabricate, operate a machine, or make legal/patent claims."
].join("");
const constraints = "Owner-scoped internal engineering review only. Rocky must retrieve actual managed bytes and recompute SHA-256 for Vault 4350001 and 4350002. This mission is a new post-repair review and must not replay or overwrite missions 390001 or 420001. Exact byte identity is separate from technical status; all absent or ambiguous fields remain OPEN.";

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
