import { eq } from "drizzle-orm";
import { hiveWorkerJobs } from "../drizzle/schema";
import { createHeartbeatJob, deleteHeartbeatJob, listHeartbeatJobs, updateHeartbeatJob } from "../server/_core/heartbeat";
import { getDb, updateHiveWorkerSchedule } from "../server/db";

const db = await getDb();
if (!db) throw new Error("Database unavailable");
const job = (await db.select().from(hiveWorkerJobs).where(eq(hiveWorkerJobs.name, "axi-hive-primary")).limit(1))[0];
if (!job) throw new Error("Primary Hive worker is not configured");

const scheduled = await listHeartbeatJobs("", { page: 1, pageSize: 100 });
const existing = job.scheduleCronTaskUid ? scheduled.jobs.find(item => item.taskUid === job.scheduleCronTaskUid) : undefined;
let taskUid: string;
let repaired = false;
let nextExecutionAt: string | null = null;
if (existing) {
  const updated = await updateHeartbeatJob(existing.taskUid, { enable: true, cron: job.cronExpression, path: "/api/scheduled/hive-research", method: "POST", description: "Axi Sovereign, LLC hierarchical independent-agent R&D cycle" }, "");
  const candidateNextExecutionAt = updated.nextExecutionAt ?? existing.nextExecutionAt ?? null;
  if (candidateNextExecutionAt && new Date(candidateNextExecutionAt).getTime() > Date.now()) {
    taskUid = existing.taskUid;
    nextExecutionAt = candidateNextExecutionAt;
  } else {
    await deleteHeartbeatJob(existing.taskUid, "");
    const created = await createHeartbeatJob({ name: job.name, cron: job.cronExpression, path: "/api/scheduled/hive-research", method: "POST", description: "Axi Sovereign, LLC hierarchical independent-agent R&D cycle" }, "");
    taskUid = created.taskUid;
    nextExecutionAt = created.nextExecutionAt ?? null;
    repaired = true;
  }
} else {
  const created = await createHeartbeatJob({
    name: job.name,
    cron: job.cronExpression,
    path: "/api/scheduled/hive-research",
    method: "POST",
    description: "Axi Sovereign, LLC hierarchical independent-agent R&D cycle",
  }, "");
  taskUid = created.taskUid;
  nextExecutionAt = created.nextExecutionAt ?? null;
  repaired = true;
}
await updateHiveWorkerSchedule(job.id, taskUid, "active");
console.log(JSON.stringify({ ok: true, workerId: job.id, status: "active", cronExpression: job.cronExpression, taskUid, repaired, nextExecutionAt }, null, 2));
process.exit(0);
