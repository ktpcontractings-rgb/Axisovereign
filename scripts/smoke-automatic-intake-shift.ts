import { mkdir, writeFile } from "node:fs/promises";
import { and, eq } from "drizzle-orm";
import {
  researchSprints,
  clientIntakeEvaluations,
  clientIntakeReviewJobs,
} from "../drizzle/schema";
import { getDb } from "../server/db";
import { submitClientIntake } from "../server/clientIntakeService";
import {
  setIntakeAutomationEnabled,
  runAutomaticIntakeStep,
  getIntakeAutomationStatus,
} from "../server/clientIntakeAutomation";
import { intakeSubmitSchema } from "../shared/clientIntake";
import { intakeHash } from "../server/clientIntakeValidation";
async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const sprint = async () =>
    (
      await db
        .select({ state: researchSprints.reviewState })
        .from(researchSprints)
        .where(
          and(eq(researchSprints.id, 240001), eq(researchSprints.createdBy, 1)),
        )
        .limit(1)
    )[0]?.state;
  const before = await sprint();
  const bytes = Buffer.from(
    JSON.stringify({
      artifact_type: "SYNTHETIC_AUTO_SHIFT_TEST",
      declaration:
        "Unverified fixture; no engineering or performance claim. Test automatic intake reviews only.",
    }) + "\n",
  );
  const submission = await submitClientIntake(
    1,
    intakeSubmitSchema.parse({
      requestKey: "4bc5e4f0-bd4d-4a39-b734-26d08880da84",
      fileName: "synthetic-auto-shift-evidence.json",
      fileContent: bytes.toString("base64"),
      clientReference: "AXI-INTERNAL-AUTOMATIC-SHIFT-TEST",
      domain: "general",
      tier: "forensic",
      manifestText: JSON.stringify({
        schemaVersion: 1,
        runtime: { name: "json", version: "1.0.0", platform: "data-only" },
        dependencies: [],
        source: {
          revision: "synthetic-auto-shift-v1",
          generator: "synthetic-auto-shift-evidence.json",
        },
        expectedArtifactSha256: intakeHash(bytes),
      }),
    }),
  );
  await setIntakeAutomationEnabled(1, true);
  const steps: unknown[] = [];
  for (let i = 0; i < 3; i++) {
    console.log(`Automatic worker step ${i + 1}; no manual evaluation call.`);
    const result = await runAutomaticIntakeStep(1);
    steps.push(result);
    console.log(JSON.stringify(result));
  }
  const reviews = await db
    .select({
      reviewer: clientIntakeEvaluations.reviewerSlug,
      state: clientIntakeEvaluations.state,
      hash: clientIntakeEvaluations.responseSha256,
      result: clientIntakeEvaluations.result,
    })
    .from(clientIntakeEvaluations)
    .where(
      and(
        eq(clientIntakeEvaluations.ownerId, 1),
        eq(clientIntakeEvaluations.submissionId, submission.id),
      ),
    );
  const jobs = await db
    .select({
      reviewer: clientIntakeReviewJobs.reviewerSlug,
      state: clientIntakeReviewJobs.state,
      evaluationId: clientIntakeReviewJobs.evaluationId,
    })
    .from(clientIntakeReviewJobs)
    .where(
      and(
        eq(clientIntakeReviewJobs.ownerId, 1),
        eq(clientIntakeReviewJobs.submissionId, submission.id),
      ),
    );
  const after = await sprint();
  if (after !== before)
    throw Error("Sprint changed during automatic-shift smoke");
  const result = {
    syntheticOnly: true,
    submissionId: submission.id,
    steps,
    reviews,
    jobs,
    automation: await getIntakeAutomationStatus(1),
    sprintBefore: before,
    sprintAfter: after,
    noManualReviewMutation: true,
    noCodeExecution: true,
    externalRelease: false,
    platformScheduleNotYetActivated: true,
  };
  const out = "/home/ubuntu/exports/automatic-intake-shift";
  await mkdir(out, { recursive: true });
  await writeFile(
    `${out}/automatic-shift-smoke.json`,
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log("Saved automatic-shift smoke result.");
  if (reviews.length !== 3 || reviews.some((r) => r.state !== "completed"))
    throw Error(
      "Automatic review smoke incomplete; recorded results retained without approval.",
    );
}
main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
