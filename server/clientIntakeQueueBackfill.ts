import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import {
  clientIntakeSubmissions,
  clientIntakeEvaluations,
  clientIntakeReviewJobs,
  forensicEvents,
} from "../drizzle/schema";
import { getDb } from "./db";
import { projectIntakeDetail } from "./clientIntakeService";
import { canonicalJson, intakeHash } from "./clientIntakeValidation";
/** Preserve original hashed reviewer assignments. New intakes include Rocky first. */
export async function backfillOwnedIntakeQueue(ownerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Automatic queue database unavailable");
  const submissions = await db
    .select()
    .from(clientIntakeSubmissions)
    .where(eq(clientIntakeSubmissions.ownerId, ownerId))
    .orderBy(asc(clientIntakeSubmissions.createdAtMs))
    .limit(100);
  const inserted: string[] = [];
  for (const row of submissions) {
    const receipt = projectIntakeDetail(row);
    const reviews = await db
      .select()
      .from(clientIntakeEvaluations)
      .where(
        and(
          eq(clientIntakeEvaluations.ownerId, ownerId),
          eq(clientIntakeEvaluations.submissionId, row.id),
        ),
      );
    for (const [ordinal, reviewerSlug] of receipt.reviewerSlugs.entries()) {
      const exists = (
        await db
          .select()
          .from(clientIntakeReviewJobs)
          .where(
            and(
              eq(clientIntakeReviewJobs.ownerId, ownerId),
              eq(clientIntakeReviewJobs.submissionId, row.id),
              eq(clientIntakeReviewJobs.reviewerSlug, reviewerSlug),
            ),
          )
          .limit(1)
      )[0];
      if (exists) continue;
      const prior = reviews.find(
        (r) => r.reviewerSlug === reviewerSlug && r.state === "completed",
      );
      const id = randomUUID(),
        now = Date.now();
      try {
        await db.transaction(async (tx) => {
          await tx
            .insert(clientIntakeReviewJobs)
            .values({
              id,
              ownerId,
              submissionId: row.id,
              reviewerSlug,
              ordinal,
              state: prior ? "completed" : "queued",
              attempts: 0,
              nextAttemptAtMs: now,
              createdAtMs: row.createdAtMs,
              evaluationId: prior?.id ?? null,
              completedAtMs: prior?.completedAtMs ?? null,
            });
          const details = {
            jobId: id,
            submissionId: row.id,
            reviewerSlug,
            reusedCompletedReview: !!prior,
            receiptUnchanged: true,
            approvalGranted: false,
          };
          await tx
            .insert(forensicEvents)
            .values({
              action: "client_intake_auto_queue_backfill",
              entityType: "client_intake",
              performedBy: ownerId,
              hash: intakeHash(canonicalJson(details)),
              details,
            });
        });
        inserted.push(id);
      } catch (error) {
        if (
          !(error instanceof Error) ||
          !/duplicate|unique/i.test(error.message)
        )
          throw error;
      }
    }
  }
  return {
    jobsAdded: inserted.length,
    receiptsUnchanged: true,
    completedReviewsNotReplayed: true,
    scannedAtMost: 100,
  };
}
