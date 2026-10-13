import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import {
  agentCollaborationHandoffs,
  clientIntakeAutomation,
  clientIntakeReviewJobs,
  clientIntakeSubmissions,
  forensicEvents,
} from "../drizzle/schema";
import { getDb } from "./db";
import { storageGet, storagePut } from "./storage";
import {
  INTAKE_REVIEW_BOUNDARY,
  type IntakeSubmit,
} from "../shared/clientIntake";
import {
  canonicalJson,
  intakeHash,
  IntakeValidationError,
  prepareClientIntake,
} from "./clientIntakeValidation";

type Row = typeof clientIntakeSubmissions.$inferSelect;
const limits = new Map<number, { count: number; resetAt: number }>();
export function consumeIntakeQuota(ownerId: number, now = Date.now()) {
  for (const [id, limit] of limits) if (limit.resetAt <= now) limits.delete(id);
  if (limits.size >= 10000 && !limits.has(ownerId))
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Intake is busy. Retry shortly.",
    });
  const item = limits.get(ownerId) ?? { count: 0, resetAt: now + 60000 };
  if (item.count >= 6)
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "At most six intake attempts per minute. Retry shortly.",
    });
  item.count++;
  limits.set(ownerId, item);
}
function receiptBody(row: Row) {
  return {
    id: row.id,
    ownerId: row.ownerId,
    requestKey: row.requestKey,
    fingerprint: row.fingerprint,
    clientReference: row.clientReference,
    tier: row.tier,
    domain: row.domain,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    artifactSha256: row.artifactSha256,
    manifestSha256: row.manifestSha256,
    manifest: row.manifest,
    inventory: row.inventory,
    warnings: row.warnings,
    reviewerSlugs: row.reviewerSlugs,
    manifestState: row.manifestState,
    status: row.status,
    createdAtMs: row.createdAtMs,
  };
}
export function projectIntakeSummary(row: Row) {
  if (intakeHash(canonicalJson(receiptBody(row))) !== row.receiptHash)
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Intake receipt integrity check failed.",
    });
  return {
    id: row.id,
    clientReference: row.clientReference,
    tier: row.tier,
    domain: row.domain,
    fileName: row.fileName,
    fileSizeBytes: row.fileSizeBytes,
    artifactSha256: row.artifactSha256,
    status: row.status,
    manifestState: row.manifestState,
    warnings: row.warnings as string[],
    reviewerSlugs: row.reviewerSlugs as string[],
    createdAtMs: row.createdAtMs,
  };
}
export function projectIntakeDetail(row: Row) {
  return {
    ...projectIntakeSummary(row),
    receiptHash: row.receiptHash,
    manifestSha256: row.manifestSha256,
    receipt: {
      payload: receiptBody(row),
      sha256: row.receiptHash,
      canonicalization: "recursive-lexical-key-order-json/1",
    },
    manifest: row.manifest,
    inventory: row.inventory as Array<{
      name: string;
      bytes: number;
      sha256: string;
    }>,
    intakeLimits: {
      maxBytes: 5242880,
      maxZipEntries: 100,
      maxExpandedBytes: 5242880,
    },
    reviewBoundary: INTAKE_REVIEW_BOUNDARY,
  };
}
async function database() {
  const db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Intake database unavailable.",
    });
  return db;
}
export async function getOwnedIntake(ownerId: number, id: string) {
  const db = await database();
  const row = (
    await db
      .select()
      .from(clientIntakeSubmissions)
      .where(
        and(
          eq(clientIntakeSubmissions.ownerId, ownerId),
          eq(clientIntakeSubmissions.id, id),
        ),
      )
      .limit(1)
  )[0];
  if (!row)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Submission not found.",
    });
  return row;
}
export async function listOwnedIntakes(
  ownerId: number,
  limit: number,
  offset: number,
) {
  const db = await database();
  const rows = await db
    .select()
    .from(clientIntakeSubmissions)
    .where(eq(clientIntakeSubmissions.ownerId, ownerId))
    .orderBy(
      desc(clientIntakeSubmissions.createdAtMs),
      desc(clientIntakeSubmissions.id),
    )
    .limit(limit + 1)
    .offset(offset);
  return {
    items: rows.slice(0, limit).map(projectIntakeSummary),
    hasMore: rows.length > limit,
  };
}
export async function submitClientIntake(ownerId: number, input: IntakeSubmit) {
  consumeIntakeQuota(ownerId);
  const db = await database();
  let prepared;
  try {
    prepared = prepareClientIntake(input);
  } catch (error) {
    if (!(error instanceof IntakeValidationError)) throw error;
    await db
      .insert(forensicEvents)
      .values({
        action: "client_intake_validation_denied",
        entityType: "client_intake",
        performedBy: ownerId,
        hash: intakeHash(
          canonicalJson({
            ownerId,
            requestKey: input.requestKey,
            decision: "denied",
          }),
        ),
        details: {
          requestKey: input.requestKey,
          decision: "denied",
          contentStored: false,
        },
      });
    throw new TRPCError({ code: "BAD_REQUEST", message: error.message });
  }
  const existing = async () =>
    (
      await db
        .select()
        .from(clientIntakeSubmissions)
        .where(
          and(
            eq(clientIntakeSubmissions.ownerId, ownerId),
            eq(clientIntakeSubmissions.requestKey, input.requestKey),
          ),
        )
        .limit(1)
    )[0];
  const old = await existing();
  if (old) {
    if (old.fingerprint !== prepared.fingerprint)
      throw new TRPCError({
        code: "CONFLICT",
        message:
          "This retry key belongs to different content. Start a new submission.",
      });
    return { ...projectIntakeDetail(old), reused: true };
  }
  const id = randomUUID(),
    createdAtMs = Date.now();
  let objects;
  try {
    objects = await Promise.all([
      storagePut(
        `client-intake/${ownerId}/${id}/${prepared.artifactSha256}/artifact`,
        prepared.bytes,
        "application/octet-stream",
      ),
      storagePut(
        `client-intake/${ownerId}/${id}/${prepared.manifestSha256}/manifest.json`,
        prepared.manifestBytes,
        "application/octet-stream",
      ),
    ]);
  } catch {
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message:
        "Storage upload failed. No submission was accepted; retry with the same key.",
    });
  }
  const row: Row = {
    id,
    ownerId,
    requestKey: input.requestKey,
    fingerprint: prepared.fingerprint,
    clientReference: input.clientReference,
    tier: input.tier,
    domain: input.domain,
    fileName: input.fileName,
    fileSizeBytes: prepared.bytes.length,
    artifactSha256: prepared.artifactSha256,
    artifactStorageKey: objects[0].key,
    manifestStorageKey: objects[1].key,
    manifestSha256: prepared.manifestSha256,
    manifest: prepared.manifest,
    inventory: prepared.inventory,
    warnings: prepared.warnings,
    reviewerSlugs: prepared.reviewerSlugs,
    manifestState: prepared.manifestState,
    status: "pending_review",
    receiptHash: "",
    createdAtMs,
  };
  row.receiptHash = intakeHash(canonicalJson(receiptBody(row)));
  try {
    await db.transaction(async (tx) => {
      await tx.insert(clientIntakeSubmissions).values(row);
      const previousHash = (
        await tx
          .select({ hash: forensicEvents.hash })
          .from(forensicEvents)
          .orderBy(desc(forensicEvents.id))
          .limit(1)
      )[0]?.hash;
      const details = {
        submissionId: id,
        ownerId,
        artifactSha256: row.artifactSha256,
        manifestSha256: row.manifestSha256,
        receiptHash: row.receiptHash,
        createdAtMs,
        status: "pending_review",
        submittedCodeExecuted: false,
        reviewAcknowledged: false,
      };
      await tx
        .insert(forensicEvents)
        .values({
          action: "CLIENT_INTAKE_SUBMISSION",
          entityType: "client_intake",
          performedBy: ownerId,
          previousHash,
          hash: intakeHash(
            canonicalJson({ previousHash: previousHash ?? null, details }),
          ),
          details,
        });
      await tx.insert(clientIntakeAutomation).values({ ownerId, enabled: true, shiftStartedAtMs: createdAtMs }).onDuplicateKeyUpdate({ set: { ownerId } });
      for (const recipient of prepared.reviewerSlugs) {
        await tx.insert(clientIntakeReviewJobs).values({ id: randomUUID(), ownerId, submissionId: id, reviewerSlug: recipient, ordinal: prepared.reviewerSlugs.indexOf(recipient), state: 'queued', attempts: 0, nextAttemptAtMs: createdAtMs, createdAtMs });
        const objective = `Review client intake ${id} for ${row.domain}; received evidence only, not qualification.`;
        const packet = canonicalJson({
          eventType: "CLIENT_INTAKE_SUBMISSION",
          submissionId: id,
          ownerId,
          clientReference: row.clientReference,
          targetTier: row.tier,
          artifactSha256: row.artifactSha256,
          manifestSha256: row.manifestSha256,
          receiptHash: row.receiptHash,
          recipientSlug: recipient,
          state: "READY_FOR_EVALUATION",
          evaluationStarted: false,
          reviewBoundary: INTAKE_REVIEW_BOUNDARY,
          requestedAction:
            "Retrieve this owner-scoped intake through its authenticated interface; inspect evidence without executing submitted code. Record an actual review separately.",
        });
        await tx
          .insert(agentCollaborationHandoffs)
          .values({
            ownerId,
            fromAgentSlug: "sigma",
            toAgentSlug: recipient,
            collaborationType: "handoff",
            objective,
            packet,
            status: "proposed",
            handoffHash: intakeHash(packet),
            sourceRef: `client-intake:${id}`,
          });
      }
    });
  } catch {
    const concurrent = await existing();
    if (concurrent && concurrent.fingerprint === prepared.fingerprint)
      return { ...projectIntakeDetail(concurrent), reused: true };
    if (concurrent)
      throw new TRPCError({
        code: "CONFLICT",
        message: "Retry key already used for another submission.",
      });
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Submission record was not committed. Retry with the same key.",
    });
  }
  return { ...projectIntakeDetail(row), reused: false };
}
export async function listIntakeReviewQueue(ownerId: number, id: string) {
  const row = await getOwnedIntake(ownerId, id);
  projectIntakeSummary(row);
  const db = await database();
  const handoffs = await db
    .select({
      id: agentCollaborationHandoffs.id,
      recipientSlug: agentCollaborationHandoffs.toAgentSlug,
      status: agentCollaborationHandoffs.status,
      createdAt: agentCollaborationHandoffs.createdAt,
    })
    .from(agentCollaborationHandoffs)
    .where(
      and(
        eq(agentCollaborationHandoffs.ownerId, ownerId),
        eq(agentCollaborationHandoffs.sourceRef, `client-intake:${id}`),
      ),
    );
  const jobs = await db.select({ reviewerSlug: clientIntakeReviewJobs.reviewerSlug, state: clientIntakeReviewJobs.state, lastErrorCode: clientIntakeReviewJobs.lastErrorCode, attempts: clientIntakeReviewJobs.attempts }).from(clientIntakeReviewJobs).where(and(eq(clientIntakeReviewJobs.ownerId, ownerId), eq(clientIntakeReviewJobs.submissionId, id)));
  return {
    eventType: "CLIENT_INTAKE_SUBMISSION" as const,
    submissionId: id,
    handoffs,
    jobs,
    automaticEvaluationStarted: jobs.some(j => j.attempts > 0),
  };
}
export async function downloadOwnedIntake(
  ownerId: number,
  id: string,
  kind: "artifact" | "manifest",
) {
  const row = await getOwnedIntake(ownerId, id);
  projectIntakeSummary(row);
  let url: string;
  try {
    url = (
      await storageGet(
        kind === "artifact" ? row.artifactStorageKey : row.manifestStorageKey,
      )
    ).url;
  } catch {
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Stored object unavailable; no link issued.",
    });
  }
  const db = await database();
  await db
    .insert(forensicEvents)
    .values({
      action: "client_intake_download_authorized",
      entityType: "client_intake",
      performedBy: ownerId,
      hash: intakeHash(
        canonicalJson({ id, kind, ownerId, authorizedAtMs: Date.now() }),
      ),
      details: { submissionId: id, kind, decision: "allowed" },
    });
  return {
    url,
    fileName: kind === "artifact" ? row.fileName : "manifest.json",
  };
}
