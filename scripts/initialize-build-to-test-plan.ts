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
const initialized = await caller.licensing.initializeBuildToTestPlan({ packageId: licensePackage.id });
const live = await caller.licensing.buildToTestPlan({ packageId: licensePackage.id });

const record = {
  generatedAt: new Date().toISOString(),
  package: {
    id: licensePackage.id,
    packageNumber: licensePackage.packageNumber,
    version: licensePackage.version,
    status: licensePackage.status,
    manifestStatus: licensePackage.manifestStatus,
    agreementStatus: licensePackage.agreementStatus,
  },
  plan: {
    created: initialized.created,
    version: live.summary.planVersion,
    summary: live.summary,
    items: live.items.map(item => ({
      id: item.id,
      workCode: item.workCode,
      sequence: item.sequence,
      stage: item.stage,
      title: item.title,
      responsibleRole: item.responsibleRole,
      predecessorCodes: item.predecessorCodes,
      requiredArtifactTypes: item.requiredArtifactTypes,
      requiredPackageArtifactRoles: item.requiredPackageArtifactRoles,
      completionCriteria: item.completionCriteria,
      releaseImpact: item.releaseImpact,
      status: item.status,
      assignedToName: item.assignedToName,
      evidenceVaultDocumentIds: item.evidenceVaultDocumentIds,
      reviewDisposition: item.reviewDisposition,
      workItemHash: item.workItemHash,
    })),
  },
  boundaries: {
    manufacturingExecutedByApplication: false,
    physicalTestingExecutedByApplication: false,
    counselReviewInferred: false,
    packageReleased: false,
    openFieldsRemainWorkAssignments: true,
  },
};

await mkdir("docs/technical-packages", { recursive: true });
await writeFile(`docs/technical-packages/${PACKAGE_NUMBER}_BUILD_TO_TEST_PLAN.json`, JSON.stringify(record, null, 2));
console.log(JSON.stringify({ packageNumber: PACKAGE_NUMBER, created: initialized.created, summary: live.summary }, null, 2));
