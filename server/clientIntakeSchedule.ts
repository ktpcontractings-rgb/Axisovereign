import { eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { clientIntakeAutomation } from "../drizzle/schema";
import { getDb } from "./db";
import { createHeartbeatJob, updateHeartbeatJob } from "./_core/heartbeat";
import { getIntakeAutomationStatus } from "./clientIntakeAutomation";
import { backfillOwnedIntakeQueue } from "./clientIntakeQueueBackfill";

export const INTAKE_AUTOMATION_VERSION = "rocky-24h-v1";
/** Caller supplies only its existing authenticated cookie, never owner/task IDs. */
export async function activateIntakeSchedule(
  ownerId: number,
  sessionToken: string,
  origin: string,
) {
  if (!sessionToken)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Authentication required for scheduler activation.",
    });
  const url = new URL(origin);
  if (
    url.protocol !== "https:" ||
    !(
      url.hostname.endsWith(".manus.space") ||
      ["axisovereign.com", "www.axisovereign.com"].includes(url.hostname)
    )
  )
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Publish this checkpoint first, then activate the 24-hour shift once on the published site.",
    });
  const response = await fetch(
    new URL("/api/client-intake/automation-version", url),
    { signal: AbortSignal.timeout(8000) },
  );
  const version = (await response.json().catch(() => null)) as {
    version?: string;
  } | null;
  if (!response.ok || version?.version !== INTAKE_AUTOMATION_VERSION)
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Published automatic-review callback not detected. Publish the current checkpoint before activation.",
    });
  const db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Scheduler store unavailable.",
    });
  const config = (
    await db
      .select()
      .from(clientIntakeAutomation)
      .where(eq(clientIntakeAutomation.ownerId, ownerId))
      .limit(1)
  )[0];
  if (config?.scheduleCronTaskUid) {
    await updateHeartbeatJob(
      config.scheduleCronTaskUid,
      {
        enable: true,
        cron: "0 * * * * *",
        path: "/api/scheduled/client-intake",
      },
      sessionToken,
    );
  } else {
    const job = await createHeartbeatJob(
      {
        name: `axi-intake-24h-${ownerId}`,
        cron: "0 * * * * *",
        path: "/api/scheduled/client-intake",
        description:
          "Continuous 24-hour shifts: one owner-scoped Rocky/evidence reviewer step when work is queued; no external release.",
      },
      sessionToken,
    );
    // If persistence fails, the orphan callback is harmless: owner resolution is by the stored task UID only.
    await db
      .insert(clientIntakeAutomation)
      .values({
        ownerId,
        enabled: true,
        shiftStartedAtMs: Date.now(),
        scheduleCronTaskUid: job.taskUid,
      })
      .onDuplicateKeyUpdate({
        set: { enabled: true, scheduleCronTaskUid: job.taskUid },
      });
  }
  await db
    .update(clientIntakeAutomation)
    .set({ enabled: true })
    .where(eq(clientIntakeAutomation.ownerId, ownerId));
  await backfillOwnedIntakeQueue(ownerId);
  return getIntakeAutomationStatus(ownerId);
}
