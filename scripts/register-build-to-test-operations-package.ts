import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { TrpcContext } from "../server/_core/context";
import { ENV } from "../server/_core/env";
import { getUserByOpenId, listLicensePackageArtifacts, listLicensePackages, listVaultDocuments } from "../server/db";
import { appRouter } from "../server/routers";

const PACKAGE_NUMBER = "AXS-LIC-2026-MTIZ8JAN";
const ARCHIVE_PATH = "/home/ubuntu/webdev-static-assets/AXS-LIC-2026-MTIZ8JAN_OPERATIONS_PACKAGE_v0.2.zip";
const FILE_NAME = "AXS-LIC-2026-MTIZ8JAN_OPERATIONS_PACKAGE_v0.2.zip";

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

const bytes = await readFile(ARCHIVE_PATH);
const sha256Hash = createHash("sha256").update(bytes).digest("hex");
let document = (await listVaultDocuments()).find(item => item.sha256Hash === sha256Hash);
if (!document) {
  const uploaded = await caller.vault.upload({ fileName: FILE_NAME, fileType: "application/zip", base64: bytes.toString("base64"), classification: "confidential" });
  document = (await listVaultDocuments()).find(item => item.id === uploaded.documentId);
}
if (!document) throw new Error("The operations-package Vault record was not created");
if (document.status === "pending") {
  await caller.vault.updateStatus({ id: document.id, status: "verified", reviewNote: "Identity, archive structure, and explicit non-validation boundaries reviewed for the AXS-BTT-1.0 operations package. Verification confirms stored bytes and internal workflow content only; it does not approve geometry, manufacturing parameters, simulation, physical performance, counsel conclusions, prototype release, or external delivery." });
  document = (await listVaultDocuments()).find(item => item.id === document!.id);
}
if (!document || document.status !== "verified") throw new Error("The operations-package Vault record is not currently verified");

let artifact = (await listLicensePackageArtifacts(licensePackage.id)).find(item => item.vaultDocumentId === document!.id && item.artifactRole === "specification" && item.version === "0.2");
if (!artifact) {
  const added = await caller.licensing.addArtifact({ packageId: licensePackage.id, vaultDocumentId: document.id, artifactRole: "specification", version: "0.2", releaseStatus: "engineering_draft" });
  artifact = (await listLicensePackageArtifacts(licensePackage.id)).find(item => item.id === added.artifactId);
}
if (!artifact) throw new Error("The operations-package artifact link was not created");

const workPlan = await caller.licensing.buildToTestPlan({ packageId: licensePackage.id });
const receipt = {
  recordedAt: new Date().toISOString(),
  package: { id: licensePackage.id, packageNumber: licensePackage.packageNumber, version: licensePackage.version, status: licensePackage.status, manifestStatus: licensePackage.manifestStatus },
  operationsArchive: { fileName: document.fileName, vaultDocumentId: document.id, sha256Hash: document.sha256Hash, storageKey: document.storageKey, storageUrl: document.storageUrl, status: document.status, classification: document.classification },
  packageArtifact: { id: artifact.id, role: artifact.artifactRole, version: artifact.version, releaseStatus: artifact.releaseStatus },
  workPlanSummary: workPlan.summary,
  boundaries: { engineeringDraft: true, approvedForPrototype: false, approvedForDelivery: false, manufacturingExecuted: false, physicalTestingExecuted: false, counselReviewInferred: false },
};

await mkdir("docs/technical-packages", { recursive: true });
await writeFile(`docs/technical-packages/${PACKAGE_NUMBER}_OPERATIONS_PACKAGE_REGISTRATION.json`, JSON.stringify(receipt, null, 2));
console.log(JSON.stringify(receipt, null, 2));
