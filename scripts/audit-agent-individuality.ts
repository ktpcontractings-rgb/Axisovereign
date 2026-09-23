import { createHash } from "node:crypto";
import { agents } from "../drizzle/schema";
import { ensureRecoveredAgents, getDb } from "../server/db";

const db = await getDb();
if (!db) throw new Error("Database unavailable");
await ensureRecoveredAgents();
const rows = await db.select({ id: agents.id, originalAgentId: agents.originalAgentId, slug: agents.slug, name: agents.name, title: agents.title, division: agents.division, specialty: agents.specialty, systemPrompt: agents.systemPrompt, status: agents.status }).from(agents);
const active = rows.filter(row => row.status === "active");
const fingerprints = active.map(row => ({
  id: row.id,
  originalAgentId: row.originalAgentId,
  slug: row.slug,
  name: row.name,
  title: row.title,
  division: row.division,
  specialtyLength: row.specialty.length,
  promptLength: row.systemPrompt.length,
  promptFingerprint: createHash("sha256").update(row.systemPrompt).digest("hex").slice(0, 12),
}));
console.log(JSON.stringify({ activeCount: active.length, distinctPromptCount: new Set(fingerprints.map(row => row.promptFingerprint)).size, duplicatePromptGroups: Object.values(Object.groupBy(fingerprints, row => row.promptFingerprint)).filter(group => (group?.length ?? 0) > 1).map(group => group?.map(row => row.slug)), targets: fingerprints.filter(row => /raven|cyrus|lattice|kaelen|quantum/i.test(`${row.slug} ${row.name} ${row.title}`)) }, null, 2));
process.exit(0);
