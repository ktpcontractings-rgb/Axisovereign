import { getUserByOpenId } from "../server/db";
import { ENV } from "../server/_core/env";
import { runExpandedValidationPackageReview } from "../server/validationPackageReview";

const handoffIds = [3630001, 3630002, 3630003] as const;

async function main() {
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner || owner.role !== "admin") throw new Error("Owner-admin context is required.");
  const results = [];
  for (const handoffId of handoffIds) {
    results.push(await runExpandedValidationPackageReview({ ownerId: owner.id, handoffId }));
  }
  console.log(JSON.stringify({ ownerId: owner.id, handoffIds, results }, null, 2));
}

main().then(() => process.exit(0)).catch(error => { console.error(error instanceof Error ? error.message : String(error)); process.exit(1); });
