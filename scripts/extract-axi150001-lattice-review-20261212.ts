import { createHash } from "node:crypto";
import { and, eq, like } from "drizzle-orm";
import { agentCollaborationHandoffs } from "../drizzle/schema";
import { getDb } from "../server/db";

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select().from(agentCollaborationHandoffs).where(and(
    eq(agentCollaborationHandoffs.ownerId, 1),
    eq(agentCollaborationHandoffs.sessionId, 360001),
    like(agentCollaborationHandoffs.sourceRef, "%autonomy-mission:390001%"),
  )).orderBy(agentCollaborationHandoffs.id);
  const summary = rows.map(row => ({
    id: row.id,
    fromAgentSlug: row.fromAgentSlug,
    toAgentSlug: row.toAgentSlug,
    collaborationType: row.collaborationType,
    status: row.status,
    objective: row.objective,
    sourceRef: row.sourceRef,
    packetBytes: Buffer.byteLength(row.packet, "utf8"),
    packetSha256: createHash("sha256").update(row.packet).digest("hex"),
    packet: row.packet,
  }));
  console.log(JSON.stringify({ ownerId: 1, sessionId: 360001, missionId: 390001, count: summary.length, handoffs: summary }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
