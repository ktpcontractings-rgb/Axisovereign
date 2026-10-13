import { mkdir, readFile, writeFile } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import { getDb, getOwnedSession } from "../server/db";
import { researchSprints } from "../drizzle/schema";
import { intakeSubmitSchema } from "../shared/clientIntake";
import {
  submitClientIntake,
  getOwnedIntake,
  listIntakeReviewQueue,
} from "../server/clientIntakeService";
import { evaluateOwnedIntake } from "../server/clientIntakeEvaluation";
import { canonicalJson, intakeHash } from "../server/clientIntakeValidation";
import { getOwnedIntakeMetrics } from "../server/clientIntakeMetrics";
const outputDir = "/home/ubuntu/exports/client-intake-mvp";
async function main() {
  const db = await getDb();
  if (!db || !(await getOwnedSession(300001, 1))?.isActive)
    throw Error("Verified owner consultation unavailable");
  await mkdir(outputDir, { recursive: true });
  const status = async () =>
    (
      await db
        .select({ state: researchSprints.reviewState })
        .from(researchSprints)
        .where(
          and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, 1)),
        )
        .limit(1)
    )[0]?.state;
  const before = await status();
  const artifact = Buffer.from(
    "# SYNTHETIC INTAKE SMOKE FIXTURE ONLY\n# No customer technical data; never executed.\n",
  );
  const input = intakeSubmitSchema.parse({
    requestKey: "1b43a2fe-c55c-4cab-bfb0-b934d5924a19",
    fileName: "axi-intake-synthetic-fixture.py",
    fileContent: artifact.toString("base64"),
    clientReference: "AXI-INTERNAL-SYNTHETIC-SMOKE-20261013",
    tier: "forensic",
    domain: "general",
    manifestText: JSON.stringify({
      schemaVersion: 1,
      runtime: { name: "python", version: "3.11.9", platform: "linux" },
      dependencies: [],
      source: {
        revision: "axi-client-intake-smoke-fixture-v1",
        generator: "axi-intake-synthetic-fixture.py",
      },
      expectedArtifactSha256: intakeHash(artifact),
    }),
  });
  const submission = await submitClientIntake(1, input);
  if (
    intakeHash(canonicalJson(submission.receipt.payload)) !==
    submission.receiptHash
  )
    throw Error("Receipt digest mismatch");
  const retry = await submitClientIntake(1, input);
  if (retry.id !== submission.id || !retry.reused)
    throw Error("Retry did not deduplicate");
  let crossOwnerDenied = false;
  try {
    await getOwnedIntake(999999, submission.id);
  } catch {
    crossOwnerDenied = true;
  }
  if (!crossOwnerDenied) throw Error("Cross-owner read unexpectedly allowed");
  console.log(
    "Synthetic intake persisted and receipt verified:",
    submission.id,
  );
  const review = await evaluateOwnedIntake({
    ownerId: 1,
    id: submission.id,
    sessionId: 300001,
    reviewerSlug: "archimedes",
  });
  console.log(
    "Actual Archimedes review recorded:",
    review.evaluationId,
    review.result.disposition,
  );
  const reviewRetry = await evaluateOwnedIntake({
    ownerId: 1,
    id: submission.id,
    sessionId: 300001,
    reviewerSlug: "archimedes",
  });
  if (!reviewRetry.reused || reviewRetry.evaluationId !== review.evaluationId)
    throw Error("Review retry did not deduplicate");
  const queue = await listIntakeReviewQueue(1, submission.id),
    metrics = await getOwnedIntakeMetrics(1);
  const after = await status();
  if (before !== after) throw Error("Sprint changed concurrently");
  const result = {
    syntheticOnly: true,
    submissionId: submission.id,
    artifactSha256: submission.artifactSha256,
    manifestSha256: submission.manifestSha256,
    receiptHash: submission.receiptHash,
    crossOwnerDenied,
    retryDeduplicated: true,
    review,
    reviewRetryDeduplicated: true,
    queue,
    metrics,
    sprintBefore: before,
    sprintAfter: after,
    submittedCodeExecuted: false,
    externalRelease: false,
  };
  await writeFile(
    `${outputDir}/synthetic-smoke-result.json`,
    JSON.stringify(result, null, 2) + "\n",
  );
  await writeFile(
    `${outputDir}/synthetic-smoke-review.md`,
    `# Synthetic intake end-to-end review\n\nThis is an internal test fixture, not a client submission or engineering qualification.\n\nSubmission: ${submission.id}\nReviewer: Archimedes\nDisposition: **${review.result.disposition}**\nResponse SHA-256: \`${review.responseSha256}\`\n\n${review.result.summary}\n\n## Findings\n${review.result.findings.map((f) => "- " + f).join("\n")}\n\n## Missing evidence\n${review.result.missingEvidence.map((f) => "- " + f).join("\n")}\n\n## Next action\n${review.result.recommendedNextAction}\n\nNo engineering or release approval. Sprint 240001 unchanged (${after}).\n`,
  );
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
