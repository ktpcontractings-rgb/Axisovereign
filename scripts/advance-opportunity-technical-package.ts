import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { TrpcContext } from "../server/_core/context";
import { ENV } from "../server/_core/env";
import { getUserByOpenId, listLicenseOpportunities, listLicensePackages, listVaultDocuments } from "../server/db";
import { manifestFreezeEligibilityError } from "../server/licensingGuards";
import { appRouter } from "../server/routers";

const OPPORTUNITY_NUMBER = "AXS-OPP-2026-MTIY6O4U";
const PACKAGE_FILE = "docs/technical-packages/AXS-OPP-2026-MTIY6O4U_LPBF_PHYSICAL_VALIDATION_STAGING_v0.1.md";
const PACKAGE_VERSION = "0.1";

const owner = await getUserByOpenId(ENV.ownerOpenId);
if (!owner || owner.role !== "admin") throw new Error("The project owner administrator account is not available");
const ctx: TrpcContext = {
  user: owner,
  req: { protocol: "https", headers: {} } as TrpcContext["req"],
  res: {} as TrpcContext["res"],
};
const caller = appRouter.createCaller(ctx);

const opportunities = await listLicenseOpportunities(owner.id);
const opportunity = opportunities.find(item => item.opportunityNumber === OPPORTUNITY_NUMBER);
if (!opportunity) throw new Error(`Opportunity ${OPPORTUNITY_NUMBER} was not found`);

let opportunityStatus = opportunity.status;
if (opportunityStatus === "idea") {
  await caller.licensing.updateOpportunityStatus({ id: opportunity.id, status: "research" });
  opportunityStatus = "research";
}
if (opportunityStatus === "research") {
  await caller.licensing.updateOpportunityStatus({ id: opportunity.id, status: "candidate" });
  opportunityStatus = "candidate";
}
if (!["candidate", "counsel_review", "package_ready"].includes(opportunityStatus)) throw new Error(`Opportunity is in unsupported state ${opportunityStatus}`);

const packageBytes = await readFile(PACKAGE_FILE);
const packageSha256 = createHash("sha256").update(packageBytes).digest("hex");
const vaultDocuments = await listVaultDocuments();
let vaultDocument = vaultDocuments.find(document => document.sha256Hash === packageSha256);
if (!vaultDocument) {
  const upload = await caller.vault.upload({
    fileName: "AXS-OPP-2026-MTIY6O4U_LPBF_PHYSICAL_VALIDATION_STAGING_v0.1.md",
    fileType: "text/markdown",
    base64: packageBytes.toString("base64"),
    classification: "confidential",
  });
  vaultDocument = (await listVaultDocuments()).find(document => document.id === upload.documentId);
}
if (!vaultDocument) throw new Error("Technical package Vault record was not created");
if (vaultDocument.status === "pending") {
  await caller.vault.updateStatus({
    id: vaultDocument.id,
    status: "verified",
    reviewNote: "Identity and internal-content review completed for the opportunity-linked technical-package draft. Verification confirms the stored document and its explicit non-validation boundaries; it does not grant technical approval, prototype release, legal sufficiency, or external-use authorization.",
  });
}
if (vaultDocument.status === "rejected") throw new Error("The technical package Vault record is rejected and cannot be linked");

let licensePackage = (await listLicensePackages()).find(item => item.sourceOpportunityId === opportunity.id && item.version === PACKAGE_VERSION);
if (!licensePackage) {
  const created = await caller.licensing.createPackage({
    sourceOpportunityId: opportunity.id,
    title: "LPBF Physical Validation Staging — Ti-6Al-4V Lattice Coupons",
    purpose: "research",
    version: PACKAGE_VERSION,
    licenseeName: "Axi Sovereign Engineering Directorate",
    licenseeOrganization: "Axi Sovereign, LLC",
    permittedUse: "Internal evidence-controlled research, qualified engineering review, and preparation of a separately authorized independent prototype or test package. No machine execution, production recipe, external delivery, Dynamic Root disclosure, performance claim, patent representation, Siemens representation, customer commitment, or commercial license is authorized by this draft.",
    agreementStatus: "unreviewed",
  });
  licensePackage = (await listLicensePackages()).find(item => item.id === created.packageId);
}
if (!licensePackage) throw new Error("Opportunity-linked technical package was not created");

const artifacts = await caller.licensing.packageArtifacts({ packageId: licensePackage.id });
let artifact = artifacts.find(item => item.vaultDocumentId === vaultDocument!.id);
if (!artifact) {
  const added = await caller.licensing.addArtifact({
    packageId: licensePackage.id,
    vaultDocumentId: vaultDocument.id,
    artifactRole: "test_protocol",
    version: PACKAGE_VERSION,
    releaseStatus: "engineering_draft",
  });
  artifact = (await caller.licensing.packageArtifacts({ packageId: licensePackage.id })).find(item => item.id === added.artifactId);
}
if (!artifact) throw new Error("Technical package document was not linked as an engineering draft");

const freezeBlocker = manifestFreezeEligibilityError({
  packageStatus: licensePackage.status,
  agreementStatus: licensePackage.agreementStatus,
  approvedArtifactCount: 0,
  expiresAt: licensePackage.expiresAt,
});

const workingManifest = {
  manifestType: "open_working_manifest_not_release_authorization",
  sourceOpportunityId: opportunity.id,
  sourceOpportunityNumber: opportunity.opportunityNumber,
  packageId: licensePackage.id,
  packageNumber: licensePackage.packageNumber,
  packageVersion: licensePackage.version,
  packageMetadataHash: licensePackage.packageHash,
  manifestStatus: licensePackage.manifestStatus,
  agreementStatus: licensePackage.agreementStatus,
  artifacts: [{ id: artifact.id, vaultDocumentId: vaultDocument.id, fileName: vaultDocument.fileName, sha256Hash: packageSha256, role: artifact.artifactRole, releaseStatus: artifact.releaseStatus }],
  approvedPrototypeArtifactCount: 0,
  freezeBlocker,
  technicalApprovalGranted: false,
  prototypeReleaseAuthorized: false,
  externalDeliveryAuthorized: false,
};
const workingManifestHash = createHash("sha256").update(JSON.stringify(workingManifest)).digest("hex");

const result = {
  reviewType: "opportunity_to_technical_package_advancement",
  completedAt: new Date().toISOString(),
  opportunity: { id: opportunity.id, opportunityNumber: opportunity.opportunityNumber, status: opportunityStatus, hash: opportunity.opportunityHash },
  package: { id: licensePackage.id, sourceOpportunityId: licensePackage.sourceOpportunityId, packageNumber: licensePackage.packageNumber, packageHash: licensePackage.packageHash, version: licensePackage.version, status: licensePackage.status, manifestStatus: licensePackage.manifestStatus, agreementStatus: licensePackage.agreementStatus },
  artifact: { id: artifact.id, vaultDocumentId: vaultDocument.id, fileName: vaultDocument.fileName, sha256Hash: packageSha256, storageKey: vaultDocument.storageKey, storageUrl: vaultDocument.storageUrl, role: artifact.artifactRole, releaseStatus: artifact.releaseStatus },
  manifest: { frozen: false, blocker: freezeBlocker, workingManifestHash },
  technicalApprovalGranted: false,
  prototypeReleaseAuthorized: false,
  externalDeliveryAuthorized: false,
  externalCommunicationPerformed: false,
  dynamicRootSubstanceIncluded: false,
};

await mkdir("docs/package-reviews", { recursive: true });
await mkdir("docs/technical-packages", { recursive: true });
await writeFile(`docs/technical-packages/${OPPORTUNITY_NUMBER}_LPBF_PHYSICAL_VALIDATION_STAGING_v0.1_working_manifest.json`, JSON.stringify({ ...workingManifest, workingManifestHash }, null, 2));
await writeFile(`docs/package-reviews/${OPPORTUNITY_NUMBER}_advancement.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
