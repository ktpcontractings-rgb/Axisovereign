import { and, desc, eq, sql } from "drizzle-orm";
import {
  clientIntakeEvaluations,
  clientIntakeSubmissions,
} from "../drizzle/schema";
import { getDb } from "./db";
import { TRPCError } from "@trpc/server";
export function buildIntakeMetrics(
  data: {
    total: number;
    lastIntakeAtMs: number | null;
    completed: number;
    pending: number;
    failed: number;
    lastReview: { reviewerSlug: string; completedAtMs: number } | null;
  },
  queryLatencyMs: number,
) {
  return {
    sourcesIngested: data.total,
    lastSuccessfulIntakeAtMs: data.lastIntakeAtMs,
    reviewsCompleted: data.completed,
    reviewsPending: data.pending,
    reviewsFailed: data.failed,
    lastSuccessfulAgentReview: data.lastReview,
    memoriesAdded: null,
    memoriesAwaitingReview: null,
    retrievalLatencyMs: null,
    metricsQueryLatencyMs: queryLatencyMs,
    boundary:
      "Intake artifacts are not agent memories. Pending review is not approval. Retrieval latency is not instrumented; query latency measures only this metrics request.",
  };
}
export async function getOwnedIntakeMetrics(ownerId: number) {
  const start = performance.now(),
    db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Metrics store unavailable.",
    });
  const [submissions, counts, lastReviews] = await Promise.all([
    db
      .select({
        total: sql<number>`count(*)`,
        lastIntake: sql<
          number | null
        >`max(${clientIntakeSubmissions.createdAtMs})`,
      })
      .from(clientIntakeSubmissions)
      .where(eq(clientIntakeSubmissions.ownerId, ownerId)),
    db
      .select({
        state: clientIntakeEvaluations.state,
        count: sql<number>`count(*)`,
      })
      .from(clientIntakeEvaluations)
      .where(eq(clientIntakeEvaluations.ownerId, ownerId))
      .groupBy(clientIntakeEvaluations.state),
    db
      .select({
        reviewerSlug: clientIntakeEvaluations.reviewerSlug,
        completedAtMs: clientIntakeEvaluations.completedAtMs,
      })
      .from(clientIntakeEvaluations)
      .where(
        and(
          eq(clientIntakeEvaluations.ownerId, ownerId),
          eq(clientIntakeEvaluations.state, "completed"),
        ),
      )
      .orderBy(desc(clientIntakeEvaluations.completedAtMs))
      .limit(1),
  ]);
  const completed = Number(
    counts.find((c) => c.state === "completed")?.count ?? 0,
  );
  const failed = Number(counts.find((c) => c.state === "failed")?.count ?? 0);
  // Count still-proposed assigned handoffs separately rather than assuming every upload generated memories.
  const { agentCollaborationHandoffs } = await import("../drizzle/schema");
  const pending = (
    await db
      .select({ count: sql<number>`count(*)` })
      .from(agentCollaborationHandoffs)
      .where(
        and(
          eq(agentCollaborationHandoffs.ownerId, ownerId),
          sql`${agentCollaborationHandoffs.sourceRef} LIKE 'client-intake:%'`,
          sql`${agentCollaborationHandoffs.status} IN ('proposed', 'accepted')`,
        ),
      )
  )[0];
  return buildIntakeMetrics(
    {
      total: Number(submissions[0]?.total ?? 0),
      lastIntakeAtMs:
        submissions[0]?.lastIntake == null
          ? null
          : Number(submissions[0].lastIntake),
      completed,
      failed,
      pending: Number(pending?.count ?? 0),
      lastReview:
        lastReviews[0]?.completedAtMs != null
          ? {
              reviewerSlug: lastReviews[0].reviewerSlug,
              completedAtMs: Number(lastReviews[0].completedAtMs),
            }
          : null,
    },
    Math.round(performance.now() - start),
  );
}
