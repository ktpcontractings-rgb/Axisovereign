import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { autonomyMissions } from "../drizzle/schema";
import { appendForensicEvent, getDb, latestForensicHash } from "../server/db";

const ownerId = 1;
const missionId = 270001;
async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.id, missionId), eq(autonomyMissions.ownerId, ownerId))).limit(1))[0];
  if (!mission) throw new Error("Owner mission not found");
  if (mission.state !== "queued") { console.log(JSON.stringify({ status: "unchanged", missionId, state: mission.state })); return; }
  const blocker = "BLOCKED: source-backed worksheet review could not proceed because Rocky retrieval returned no worksheet bytes or owner-provided content copy. Exploratory findings remain recorded; no approval or geometry-generation authorization inferred.";
  const previousHash = await latestForensicHash();
  const details = { missionId, ownerId, priorState: mission.state, reason: "missing-source-bytes", sourcePath: "/home/ubuntu/hive-cc-recovery/docs/axi-150001-lattice-candidate-parameterization-v0.1-20261211.md", externalActionPerformed: false };
  const hash = createHash("sha256").update(JSON.stringify({ previousHash, details })).digest("hex");
  await db.update(autonomyMissions).set({ state: "blocked", blocker, nextAction: "Obtain an owner-provided content copy or successful approved retrieval before issuing a source-backed redline." }).where(and(eq(autonomyMissions.id, missionId), eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.state, "queued")));
  await appendForensicEvent({ action: "OWNER_MISSION_BLOCKED_MISSING_SOURCE_BYTES", entityType: "autonomy_mission", entityId: missionId, performedBy: ownerId, previousHash, hash, details });
  console.log(JSON.stringify({ status: "blocked", missionId, blocker, auditHash: hash }));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
