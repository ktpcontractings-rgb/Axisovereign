import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { and, asc, eq, lte, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  clientIntakeAutomation,
  clientIntakeReviewJobs,
  forensicEvents,
} from "../drizzle/schema";
import { getDb, getOrCreateBoardroomSession } from "./db";
import { evaluateOwnedIntake } from "./clientIntakeEvaluation";
import { canonicalJson, intakeHash } from "./clientIntakeValidation";
import { sdk } from "./_core/sdk";

export const INTAKE_SHIFT_MS = 24 * 60 * 60 * 1000;
export const INTAKE_AUTO_MAX_ATTEMPTS = 3;
export type AutoJob = typeof clientIntakeReviewJobs.$inferSelect;
export function selectAutomaticReview(jobs: AutoJob[], now: number) {
  if (
    jobs.some((j) => j.state === "running" && (j.leaseExpiresAtMs ?? 0) > now)
  )
    return null;
  const ordered = [...jobs].sort(
    (a, b) =>
      a.createdAtMs - b.createdAtMs ||
      a.submissionId.localeCompare(b.submissionId) ||
      a.ordinal - b.ordinal,
  );
  return (
    ordered.find(
      (j) =>
        (j.state === "queued" ||
          (j.state === "running" && (j.leaseExpiresAtMs ?? 0) <= now)) &&
        j.nextAttemptAtMs <= now &&
        j.attempts < INTAKE_AUTO_MAX_ATTEMPTS &&
        !ordered.some(
          (p) =>
            p.submissionId === j.submissionId &&
            p.ordinal < j.ordinal &&
            (p.state === "queued" || p.state === "running"),
        ),
    ) ?? null
  );
}
export function automaticFailure(
  error: unknown,
  attempts: number,
  now: number,
) {
  const code =
    error instanceof TRPCError ? error.code : "INTERNAL_SERVER_ERROR";
  const permanent =
    ["FORBIDDEN", "UNAUTHORIZED", "NOT_FOUND", "BAD_REQUEST"].includes(code) ||
    (error instanceof TRPCError &&
      /Evidence integrity|handoff.*(?:missing|altered|no longer)|Assigned reviewer is unavailable/i.test(
        error.message,
      ));
  const exhausted = attempts >= INTAKE_AUTO_MAX_ATTEMPTS;
  return {
    state: permanent || exhausted ? ("blocked" as const) : ("queued" as const),
    nextAttemptAtMs: now + (attempts <= 1 ? 60000 : 300000),
    lastErrorCode: permanent
      ? "evidence_or_authorization_block"
      : exhausted
        ? "retry_limit_reached"
        : "transient_review_failure",
  };
}
async function database() {
  const db = await getDb();
  if (!db) throw new Error("Automatic review database unavailable");
  return db;
}
export async function getIntakeAutomationStatus(ownerId: number) {
  const db = await database();
  const config = (
    await db
      .select()
      .from(clientIntakeAutomation)
      .where(eq(clientIntakeAutomation.ownerId, ownerId))
      .limit(1)
  )[0];
  const jobs = await db
    .select()
    .from(clientIntakeReviewJobs)
    .where(eq(clientIntakeReviewJobs.ownerId, ownerId))
    .orderBy(asc(clientIntakeReviewJobs.createdAtMs))
    .limit(1000);
  const now = Date.now(),
    started = config?.shiftStartedAtMs ?? now;
  const shiftStart =
    started +
    Math.floor(Math.max(0, now - started) / INTAKE_SHIFT_MS) * INTAKE_SHIFT_MS;
  return {
    enabled: config?.enabled ?? true,
    scheduleRegistered: !!config?.scheduleCronTaskUid,
    cadenceSeconds: 60,
    shiftDurationHours: 24,
    shiftStartsAtMs: shiftStart,
    shiftEndsAtMs: shiftStart + INTAKE_SHIFT_MS,
    lastCallbackAtMs: config?.lastCallbackAtMs ?? null,
    queued: jobs.filter((j) => j.state === "queued").length,
    running: jobs.filter((j) => j.state === "running").length,
    completed: jobs.filter((j) => j.state === "completed").length,
    blocked: jobs.filter((j) => j.state === "blocked").length,
    countsBoundedAt: 1000,
    execution: "platform-heartbeat" as const,
    browserRequired: false as const,
  };
}
export async function setIntakeAutomationEnabled(
  ownerId: number,
  enabled: boolean,
) {
  const db = await database(),
    now = Date.now();
  await db.transaction(async (tx) => {
    await tx
      .insert(clientIntakeAutomation)
      .values({ ownerId, enabled, shiftStartedAtMs: now })
      .onDuplicateKeyUpdate({ set: { enabled } });
    const details = {
      ownerId,
      enabled,
      shiftHours: 24,
      externalRelease: false,
    };
    await tx
      .insert(forensicEvents)
      .values({
        action: "client_intake_automation_setting",
        entityType: "client_intake",
        performedBy: ownerId,
        hash: intakeHash(canonicalJson(details)),
        details,
      });
  });
  return getIntakeAutomationStatus(ownerId);
}
export async function runAutomaticIntakeStep(ownerId: number) {
  const db = await database();
  const config = (
    await db
      .select()
      .from(clientIntakeAutomation)
      .where(eq(clientIntakeAutomation.ownerId, ownerId))
      .limit(1)
  )[0];
  if (!config?.enabled)
    return { ok: true, skipped: "paused-or-not-configured" };
  const now = Date.now();
  await db
    .update(clientIntakeReviewJobs)
    .set({
      state: "blocked",
      runningOwnerId: null,
      leaseToken: null,
      leaseExpiresAtMs: null,
      lastErrorCode: "retry_limit_reached",
    })
    .where(
      and(
        eq(clientIntakeReviewJobs.ownerId, ownerId),
        eq(clientIntakeReviewJobs.state, "running"),
        lte(clientIntakeReviewJobs.leaseExpiresAtMs, now),
        eq(clientIntakeReviewJobs.attempts, INTAKE_AUTO_MAX_ATTEMPTS),
      ),
    );
  const jobs = await db
    .select()
    .from(clientIntakeReviewJobs)
    .where(
      and(
        eq(clientIntakeReviewJobs.ownerId, ownerId),
        or(
          eq(clientIntakeReviewJobs.state, "queued"),
          eq(clientIntakeReviewJobs.state, "running"),
        ),
      ),
    )
    .orderBy(
      asc(clientIntakeReviewJobs.createdAtMs),
      asc(clientIntakeReviewJobs.ordinal),
    )
    .limit(1000);
  const candidate = selectAutomaticReview(jobs, now);
  if (!candidate) return { ok: true, skipped: "no-ready-work" };
  if (candidate.attempts >= INTAKE_AUTO_MAX_ATTEMPTS)
    return { ok: true, skipped: "retry-limit" };
  const leaseToken = randomUUID();
  let claimed: boolean;
  try {
    claimed = await db.transaction(async (tx) => {
      // Expired work is retried under a new token; never duplicate a live run.
      await tx
        .update(clientIntakeReviewJobs)
        .set({
          state: "queued",
          runningOwnerId: null,
          leaseToken: null,
          leaseExpiresAtMs: null,
        })
        .where(
          and(
            eq(clientIntakeReviewJobs.ownerId, ownerId),
            eq(clientIntakeReviewJobs.state, "running"),
            lte(clientIntakeReviewJobs.leaseExpiresAtMs, now),
          ),
        );
      const changed = await tx
        .update(clientIntakeReviewJobs)
        .set({
          state: "running",
          runningOwnerId: ownerId,
          leaseToken,
          leaseExpiresAtMs: now + 240000,
          attempts: candidate.attempts + 1,
        })
        .where(
          and(
            eq(clientIntakeReviewJobs.ownerId, ownerId),
            eq(clientIntakeReviewJobs.id, candidate.id),
            eq(clientIntakeReviewJobs.state, "queued"),
            eq(clientIntakeReviewJobs.attempts, candidate.attempts),
          ),
        );
      if (!changed[0].affectedRows) return false;
      const details = {
        jobId: candidate.id,
        submissionId: candidate.submissionId,
        reviewerSlug: candidate.reviewerSlug,
        attempt: candidate.attempts + 1,
        startedAtMs: now,
      };
      await tx
        .insert(forensicEvents)
        .values({
          action: "client_intake_auto_review_started",
          entityType: "client_intake",
          performedBy: ownerId,
          hash: intakeHash(canonicalJson(details)),
          details,
        });
      return true;
    });
  } catch (error) {
    if (error instanceof Error && /duplicate|unique/i.test(error.message))
      return { ok: true, skipped: "already-running" };
    throw error;
  }
  if (!claimed) return { ok: true, skipped: "claimed-by-another-worker" };
  const ownedLease = and(
    eq(clientIntakeReviewJobs.id, candidate.id),
    eq(clientIntakeReviewJobs.ownerId, ownerId),
    eq(clientIntakeReviewJobs.leaseToken, leaseToken),
    eq(clientIntakeReviewJobs.state, "running"),
  );
  try {
    // Internal session is derived from the owner, never from untrusted callback payload.
    const session = await getOrCreateBoardroomSession(ownerId);
    const review = await evaluateOwnedIntake({
      ownerId,
      id: candidate.submissionId,
      sessionId: session.id,
      reviewerSlug: candidate.reviewerSlug,
    });
    await db.transaction(async (tx) => {
      const changed = await tx
        .update(clientIntakeReviewJobs)
        .set({
          state: "completed",
          runningOwnerId: null,
          leaseExpiresAtMs: null,
          evaluationId: review.evaluationId,
          completedAtMs: Date.now(),
          lastErrorCode: null,
        })
        .where(ownedLease);
      if (!changed[0].affectedRows)
        throw new Error("Automatic review lease lost");
      const details = {
        jobId: candidate.id,
        evaluationId: review.evaluationId,
        submissionId: candidate.submissionId,
        reviewerSlug: candidate.reviewerSlug,
        responseSha256: review.responseSha256,
        approvalGranted: false,
      };
      await tx
        .insert(forensicEvents)
        .values({
          action: "client_intake_auto_review_completed",
          entityType: "client_intake",
          performedBy: ownerId,
          hash: intakeHash(canonicalJson(details)),
          details,
        });
    });
    return {
      ok: true,
      jobId: candidate.id,
      reviewerSlug: candidate.reviewerSlug,
      evaluationId: review.evaluationId,
      disposition: review.result.disposition,
      approvalGranted: false,
    };
  } catch (error) {
    const failure = automaticFailure(error, candidate.attempts + 1, Date.now());
    await db.transaction(async (tx) => {
      const changed = await tx
        .update(clientIntakeReviewJobs)
        .set({ ...failure, runningOwnerId: null, leaseExpiresAtMs: null })
        .where(ownedLease);
      if (!changed[0].affectedRows) return;
      const details = {
        jobId: candidate.id,
        submissionId: candidate.submissionId,
        reviewerSlug: candidate.reviewerSlug,
        ...failure,
        approvalGranted: false,
      };
      await tx
        .insert(forensicEvents)
        .values({
          action: "client_intake_auto_review_failure",
          entityType: "client_intake",
          performedBy: ownerId,
          hash: intakeHash(canonicalJson(details)),
          details,
        });
    });
    return {
      ok: true,
      jobId: candidate.id,
      ...failure,
      approvalGranted: false,
    };
  }
}
export async function runAutomaticIntakeCallback(req: Request, res: Response) {
  try {
    let user: Awaited<ReturnType<typeof sdk.authenticateRequest>>;
    try {
      user = await sdk.authenticateRequest(req);
    } catch {
      return res.status(403).json({ error: "cron-only" });
    }
    if (!user.isCron || !user.taskUid)
      return res.status(403).json({ error: "cron-only" });
    const db = await database();
    const config = (
      await db
        .select()
        .from(clientIntakeAutomation)
        .where(eq(clientIntakeAutomation.scheduleCronTaskUid, user.taskUid))
        .limit(1)
    )[0];
    if (!config) return res.status(200).json({ ok: true, skipped: "orphan" });
    await db
      .update(clientIntakeAutomation)
      .set({ lastCallbackAtMs: Date.now() })
      .where(eq(clientIntakeAutomation.ownerId, config.ownerId));
    return res.status(200).json(await runAutomaticIntakeStep(config.ownerId));
  } catch (error) {
    console.error("[Automatic intake callback]", error);
    return res
      .status(500)
      .json({
        error: "automatic-intake-callback-failed",
        timestamp: new Date().toISOString(),
      });
  }
}
