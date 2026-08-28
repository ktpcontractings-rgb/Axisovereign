import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import * as schema from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { artifactEligibilityError, deliveryRecordEligibilityError, frozenManifestError, manifestFreezeEligibilityError, packageManifestMutationError, packageRestrictionError, prototypePackageEligibilityError } from "./licensingGuards";

function anonymousContext(): TrpcContext {
  return { user: null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] };
}

function memberContext(): TrpcContext {
  return { user: { id: 2, role: "user" } as NonNullable<TrpcContext["user"]>, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] };
}

describe("controlled licensing and independent prototype workflows", () => {
  it("uses dedicated package, artifact, engagement, and evidence tables", () => {
    expect(schema).toHaveProperty("licensePackages");
    expect(schema).toHaveProperty("licensePackageArtifacts");
    expect(schema).toHaveProperty("licensePackageDeliveries");
    expect(schema).toHaveProperty("prototypeEngagements");
    expect(schema).toHaveProperty("prototypeEvidence");
    expect(schema.prototypeEngagements).toHaveProperty("licensedPackageHash");
    expect(schema.prototypeEvidence).toHaveProperty("licensedPackageVersion");
  });

  it("rejects anonymous access to licensee and prototype records", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.licensing.packages()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.createPackage({
      title: "Prototype design package", purpose: "prototype_proof", version: "0.1", licenseeName: "Verifier", licenseeOrganization: "Independent Lab", permittedUse: "Limited proof-of-concept evaluation only.", agreementStatus: "unreviewed",
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects a non-administrator from licensee and prototype records", async () => {
    const caller = appRouter.createCaller(memberContext());
    await expect(caller.licensing.packages()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.vault.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.ledger.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.vault.updateStatus({ id: 1, status: "verified", reviewNote: "Intake checksum reviewed." })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.recordCounselReview({ packageId: 1, agreementReference: "Counsel file reference", reviewNote: "Human reviewer recorded counsel review reference." })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.freezeManifest({ packageId: 1, reviewNote: "Human reviewer checked the intended artifact manifest." })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.recordDelivery({ licensePackageId: 1, recipientName: "Recipient", recipientOrganization: "Independent Lab", deliveryMethod: "external_secure_transfer", receiptReference: "External transfer receipt", deliveryNote: "Human-recorded handoff reference only.", deliveredAt: new Date() })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.restrictPackage({ packageId: 1, status: "suspended", reason: "Human-recorded operational restriction reason." })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("refuses unverified artifacts, generic G-code approval, and non-prototype packages", () => {
    expect(artifactEligibilityError({ documentStatus: "pending", artifactRole: "design", releaseStatus: "reference_only" })).toContain("verified Vault document");
    expect(artifactEligibilityError({ documentStatus: "verified", artifactRole: "gcode", releaseStatus: "approved_for_prototype" })).toContain("machine-specific review");
    expect(prototypePackageEligibilityError({ packagePurpose: "research", agreementStatus: "counsel_reviewed", verifiedPrototypeArtifactCount: 1 })).toContain("prototype-proof license package");
    expect(artifactEligibilityError({ documentStatus: "verified", artifactRole: "design", releaseStatus: "approved_for_prototype" })).toBeNull();
    expect(prototypePackageEligibilityError({ packagePurpose: "prototype_proof", agreementStatus: "unreviewed", verifiedPrototypeArtifactCount: 1 })).toContain("counsel-review reference");
    expect(prototypePackageEligibilityError({ packagePurpose: "prototype_proof", agreementStatus: "counsel_reviewed", verifiedPrototypeArtifactCount: 0 })).toContain("currently verified design");
    expect(prototypePackageEligibilityError({ packagePurpose: "prototype_proof", agreementStatus: "counsel_reviewed", verifiedPrototypeArtifactCount: 1 })).toBeNull();
    expect(packageRestrictionError({ packageStatus: "revoked", expiresAt: null })).toContain("restricted");
    expect(packageRestrictionError({ packageStatus: "draft", expiresAt: new Date(0) })).toContain("expiration");
    expect(deliveryRecordEligibilityError({ agreementStatus: "unreviewed", verifiedDeliverableArtifactCount: 1, packageStatus: "draft", expiresAt: null })).toContain("counsel-review reference");
    expect(deliveryRecordEligibilityError({ agreementStatus: "counsel_reviewed", verifiedDeliverableArtifactCount: 0, packageStatus: "draft", expiresAt: null })).toContain("currently verified");
    expect(deliveryRecordEligibilityError({ agreementStatus: "counsel_reviewed", verifiedDeliverableArtifactCount: 1, packageStatus: "draft", expiresAt: null })).toBeNull();
    expect(manifestFreezeEligibilityError({ agreementStatus: "unreviewed", approvedArtifactCount: 1, packageStatus: "draft", expiresAt: null })).toContain("counsel-review reference");
    expect(manifestFreezeEligibilityError({ agreementStatus: "counsel_reviewed", approvedArtifactCount: 0, packageStatus: "draft", expiresAt: null })).toContain("currently verified");
    expect(manifestFreezeEligibilityError({ agreementStatus: "counsel_reviewed", approvedArtifactCount: 1, packageStatus: "draft", expiresAt: null })).toBeNull();
    expect(frozenManifestError({ manifestStatus: "open", manifestHash: null })).toContain("frozen immutable package manifest");
    expect(frozenManifestError({ manifestStatus: "frozen", manifestHash: "f".repeat(64) })).toBeNull();
    expect(packageManifestMutationError("frozen")).toContain("new superseding package record");
    expect(packageManifestMutationError("open")).toBeNull();
  });
});
