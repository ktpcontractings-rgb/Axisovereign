import { agents } from "../drizzle/schema";
import { ensureRecoveredAgents, getDb } from "../server/db";

const LEADER_NAMES = new Set(["SIGMA", "Archimedes", "Dr. Elena Vasquez", "Dr. Cassandra Voss", "Sarah Mitchell"]);
const db = await getDb();
if (!db) throw new Error("Database unavailable");
await ensureRecoveredAgents();
const rows = (await db.select({ id: agents.id, originalAgentId: agents.originalAgentId, slug: agents.slug, name: agents.name, title: agents.title, division: agents.division, specialty: agents.specialty, status: agents.status, sortOrder: agents.sortOrder }).from(agents))
  .filter(row => row.status === "active")
  .sort((a, b) => a.sortOrder - b.sortOrder);
console.log(JSON.stringify({
  leaders: rows.filter(row => LEADER_NAMES.has(row.name)),
  departments: Object.groupBy(rows, row => row.division),
}, null, 2));
process.exit(0);
