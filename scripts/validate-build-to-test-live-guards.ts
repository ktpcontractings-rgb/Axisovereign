import { mkdir, writeFile } from "node:fs/promises";
import type { TrpcContext } from "../server/_core/context";
import { ENV } from "../server/_core/env";
import { getUserByOpenId, listLicensePackages } from "../server/db";
import { appRouter } from "../server/routers";

const PACKAGE_NUMBER = "AXS-LIC-2026-MTIZ8JAN";

const owner = await getUserByOpenId(ENV.ownerOpenId);
if (!owner || owner.role !== "admin") throw new Error("The project owner administrator account is not available");
const licensePackage = (await listLicensePackages()).find(item => item.packageNumber === PACKAGE_NUMBER);
if (!licensePackage) throw new Error(`Package ${PACKAGE_NUMBER} was not found`);

const ctx: TrpcContext = {
  user: owner,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: {} as TrpcContext["res"],
};
const caller = appRouter.createCaller(ctx);
const plan = await caller.licensing.buildToTestPlan({ packageId: licensePackage.id });

async function expectBlocked(name: string, action: () => Promise<unknown>) {
  try {
    await action();
    throw new Error(`${name} unexpectedly succeeded`);
  } catch (error) {
    const candidate = error as { code?: string; message?: string };
    if (candidate.message === `${name} unexpectedly succeeded`) throw error;
    return { name, blocked: true, code: candidate.code ?? "UNKNOWN", message: candidate.message ?? String(error) };
  }
}

const btt01 = plan.items.find(item => item.workCode === "BTT-01");
const btt02 = plan.items.find(item => item.workCode === "BTT-02");
if (!btt01 || !btt02) throw new Error("Expected BTT-01 and BTT-02 work items were not found");

const checks = await Promise.all([
  expectBlocked("skip predecessor", () => caller.licensing.advanceBuildToTestWorkItem({ workItemId: btt02.id, status: "in_progress", assignedToName: "Validation check only" })),
  expectBlocked("submit absent evidence", () => caller.licensing.advanceBuildToTestWorkItem({ workItemId: btt01.id, status: "evidence_submitted", assignedToName: "Validation check only", executionReference: "VALIDATION-NO-EVIDENCE", evidenceVaultDocumentIds: [] })),
  expectBlocked("freeze incomplete manifest", () => caller.licensing.freezeManifest({ packageId: licensePackage.id, reviewNote: "Validation attempt must remain blocked while required build-to-test work is incomplete." })),
  expectBlocked("create premature prototype", () => caller.licensing.createPrototypeEngagement({ licensePackageId: licensePackage.id, fabricatorOrganization: "Guard validation only", purpose: "Confirm that the application blocks an independent build before work, counsel, artifacts, and manifest gates are complete." })),
  expectBlocked("record premature delivery", () => caller.licensing.recordDelivery({ licensePackageId: licensePackage.id, recipientName: "Guard validation only", recipientOrganization: "Guard validation only", deliveryMethod: "other", receiptReference: "GUARD-VALIDATION", deliveryNote: "Confirm that the application blocks delivery metadata before all required evidence-reviewed work and immutable manifest gates are complete.", deliveredAt: new Date() })),
]);

const after = await caller.licensing.buildToTestPlan({ packageId: licensePackage.id });
const record = {
  checkedAt: new Date().toISOString(),
  packageNumber: PACKAGE_NUMBER,
  packageId: licensePackage.id,
  planVersion: after.summary.planVersion,
  stateUnchanged: after.summary.complete === 0 && after.summary.blocked === 0 && after.items.filter(item => item.status === "ready").map(item => item.workCode).join(",") === "BTT-01",
  summary: after.summary,
  checks,
};

await mkdir("docs/validation", { recursive: true });
await writeFile(`docs/validation/${PACKAGE_NUMBER}_BUILD_TO_TEST_GUARDS.json`, JSON.stringify(record, null, 2));
console.log(JSON.stringify(record, null, 2));
