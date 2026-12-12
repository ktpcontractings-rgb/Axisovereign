import { desc } from "drizzle-orm";
import { autonomyMissions, researchSprints } from "../drizzle/schema";
import { getDb } from "../server/db";

const terms = /lattice|drone|weld|qrls|amil|patent|eos|m290|bridge|inspection|additive|manufactur/i;

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const sprints = await db.select().from(researchSprints).where(researchSprints.accountableOwnerId ? undefined : undefined).orderBy(desc(researchSprints.id));
  const missions = await db.select().from(autonomyMissions).orderBy(desc(autonomyMissions.id));
  const filteredSprints = sprints.filter(row => terms.test(`${row.title} ${row.objective} ${row.hypothesis}`)).map(row => ({
    id: row.id, title: row.title, reviewState: row.reviewState, objective: row.objective, createdAt: row.createdAt, startedAt: row.startedAt, reviewedAt: row.reviewedAt, completedAt: row.completedAt,
  }));
  const filteredMissions = missions.filter(row => terms.test(row.objective)).map(row => ({
    id: row.id, workerId: row.workerId, sourceSprintId: row.sourceSprintId, state: row.state, runCount: row.runCount, objective: row.objective, nextAction: row.nextAction, blocker: row.blocker, createdAt: row.createdAt, updatedAt: row.updatedAt,
  }));
  console.log(JSON.stringify({
    queriedAt: new Date().toISOString(),
    allSprintCount: sprints.length,
    matchingSprintCount: filteredSprints.length,
    allMissionCount: missions.length,
    matchingMissionCount: filteredMissions.length,
    sprints: filteredSprints,
    missions: filteredMissions,
  }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
