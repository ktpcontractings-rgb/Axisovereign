import { desc, eq } from "drizzle-orm";
import { agents, boardroomMessages, historicalAgentMemory, hiveWorkerJobs, users } from "../drizzle/schema";
import { ensureRecoveredAgents, getDb } from "../server/db";
import { invokeLLM } from "../server/_core/llm";

const db = await getDb();
if (!db) throw new Error("Database unavailable");
await ensureRecoveredAgents();

const [roster, userRows, memories, workers, recentMessages] = await Promise.all([
  db.select({ id: agents.id, originalAgentId: agents.originalAgentId, slug: agents.slug, name: agents.name, title: agents.title, division: agents.division, status: agents.status }).from(agents),
  db.select({ id: users.id, role: users.role }).from(users),
  db.select({ agentId: historicalAgentMemory.agentId, memoryType: historicalAgentMemory.memoryType, isActive: historicalAgentMemory.isActive }).from(historicalAgentMemory),
  db.select({ id: hiveWorkerJobs.id, ownerId: hiveWorkerJobs.ownerId, name: hiveWorkerJobs.name, status: hiveWorkerJobs.status, cronExpression: hiveWorkerJobs.cronExpression, runCount: hiveWorkerJobs.runCount, lastRunAt: hiveWorkerJobs.lastRunAt, lastRunSummary: hiveWorkerJobs.lastRunSummary }).from(hiveWorkerJobs),
  db.select({ agentId: boardroomMessages.agentId, role: boardroomMessages.role, content: boardroomMessages.content, createdAt: boardroomMessages.createdAt }).from(boardroomMessages).orderBy(desc(boardroomMessages.id)).limit(200),
]);

const targetPattern = /raven|cyrus|lattice|kaelen|molecular|quantum material/i;
const targets = roster.filter(row => targetPattern.test(`${row.slug} ${row.name} ${row.title} ${row.division}`));
const memoryCounts = new Map<number, number>();
for (const row of memories) if (row.agentId && row.isActive) memoryCounts.set(row.agentId, (memoryCounts.get(row.agentId) ?? 0) + 1);
const continuityByAgent = new Map<number, number>();
for (const row of recentMessages) {
  if (row.role === "assistant" && row.agentId && /continuity mode|managed response path did not return/i.test(row.content)) {
    continuityByAgent.set(row.agentId, (continuityByAgent.get(row.agentId) ?? 0) + 1);
  }
}

let llmProbe: { ok: boolean; responseLength?: number; error?: string };
try {
  const result = await invokeLLM({
    model: "claude-haiku-4-5",
    maxTokens: 80,
    messages: [
      { role: "system", content: "Return one concise sentence confirming that the managed reasoning path is operational. Do not claim any external action." },
      { role: "user", content: "Activation health probe." },
    ],
  });
  const content = result.choices[0]?.message?.content;
  llmProbe = { ok: typeof content === "string" && content.trim().length > 0, responseLength: typeof content === "string" ? content.trim().length : 0 };
} catch (error) {
  llmProbe = { ok: false, error: error instanceof Error ? error.message : String(error) };
}

console.log(JSON.stringify({
  roster: {
    total: roster.length,
    active: roster.filter(row => row.status === "active").length,
    originalIdentityRows: roster.filter(row => row.originalAgentId !== null).length,
    targets: targets.map(row => ({ ...row, historicalMemoryRecords: memoryCounts.get(row.id) ?? 0, recentContinuityFallbacks: continuityByAgent.get(row.id) ?? 0 })),
  },
  owners: userRows.filter(row => row.role === "admin").map(row => row.id),
  workers,
  llmProbe,
}, null, 2));
