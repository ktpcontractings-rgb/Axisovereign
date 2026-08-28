import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { engineeringJobEligibilityError, engineeringOutputReviewEligibilityError, engineeringReceiptAttachmentError, machineSpecificGcodeReviewEligibilityError, simulationModelIdentityError, simulationRecordEligibilityError } from "./engineeringGuards";

const nonAdminContext = { user: { id: 17, openId: "engineering-boundary-user", name: "Boundary user", email: null, loginMethod: "manus", role: "user" as const, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] };

describe("engineering evidence contracts", () => {
  it("keeps engineering jobs and simulations administrator-only", async () => {
    const caller = appRouter.createCaller(nonAdminContext);
    await expect(caller.engineering.jobs()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.engineering.simulations()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.engineering.gcodeReviews()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.engineering.outputReviews()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires verified inputs and a completed simulation-only receipt", () => {
    expect(simulationModelIdentityError({ modelName: "Source model", modelVersion: "1.0", modelRevision: "rev-A" })).toBeNull();
    expect(simulationModelIdentityError({ modelName: "Source model", modelVersion: "", modelRevision: "rev-A" })).toContain("name, version, and revision");
    expect(engineeringJobEligibilityError({ sourceStatus: "pending", inputStatuses: ["verified"] })).toContain("verified Vault document");
    const receipt = { receiptType: "simulation", resultClassification: "simulation", status: "completed", toolName: "Declared Solver", toolVersion: "1.0", inputVaultDocumentIds: [10, 11], resultVaultDocumentId: 12 };
    expect(simulationRecordEligibilityError({ jobType: "physics_simulation", expectedToolName: "Declared Solver", expectedToolVersion: "1.0", receipt, geometryVaultDocumentId: 10, materialVaultDocumentId: 11, outputVaultDocumentId: 12, geometryStatus: "verified", materialStatus: "verified", outputStatus: "verified" })).toBeNull();
    expect(simulationRecordEligibilityError({ jobType: "physics_simulation", expectedToolName: "Declared Solver", expectedToolVersion: "1.0", receipt: { ...receipt, resultClassification: "physical_test" }, geometryVaultDocumentId: 10, materialVaultDocumentId: 11, outputVaultDocumentId: 12, geometryStatus: "verified", materialStatus: "verified", outputStatus: "verified" })).toContain("never physical test");
    expect(simulationRecordEligibilityError({ jobType: "physics_simulation", expectedToolName: "Declared Solver", expectedToolVersion: "1.0", receipt: { ...receipt, inputVaultDocumentIds: [10] }, geometryVaultDocumentId: 10, materialVaultDocumentId: 11, outputVaultDocumentId: 12, geometryStatus: "verified", materialStatus: "verified", outputStatus: "verified" })).toContain("geometry and material");
  });

  it("refuses generic or incomplete G-code approval and keeps production readiness outside the application", () => {
    const eligible = { jobType: "gcode_machine_review", jobSourceVaultDocumentId: 20, artifactRole: "gcode", artifactVaultDocumentId: 20, artifactHash: "a".repeat(64), artifactReleaseStatus: "engineering_draft", gcodeVaultDocumentId: 20, gcodeHash: "a".repeat(64), documentIds: [20, 21, 22, 23, 24, 25], documentStatuses: ["verified", "verified", "verified", "verified", "verified", "verified"], receiptType: "machine_review", receiptClassification: "machine_review", receiptStatus: "completed", receiptInputVaultDocumentIds: [20, 21, 22, 23, 24], receiptResultVaultDocumentId: 25, dryRunVaultDocumentId: 25 };
    expect(machineSpecificGcodeReviewEligibilityError(eligible)).toBeNull();
    expect(machineSpecificGcodeReviewEligibilityError({ ...eligible, artifactReleaseStatus: "approved_for_prototype" })).toContain("Generic G-code cannot be marked approved");
    expect(machineSpecificGcodeReviewEligibilityError({ ...eligible, documentStatuses: ["verified", "verified", "pending", "verified", "verified", "verified"] })).toContain("must be a verified Vault document");
    expect(machineSpecificGcodeReviewEligibilityError({ ...eligible, receiptClassification: "physical_test" })).toContain("classified only as machine review");
  });

  it("links only a matching completed external receipt with the exact frozen input set and verified output reference", () => {
    const eligible = { jobType: "stl_generation", expectedToolName: "Declared CAD tool", expectedToolVersion: "2.4", jobInputVaultDocumentIds: [31, 32], existingReceiptId: null, receiptId: 41, receiptType: "cad", receiptStatus: "completed", receiptToolName: "Declared CAD tool", receiptToolVersion: "2.4", receiptInputVaultDocumentIds: [32, 31], receiptResultVaultDocumentId: 33 };
    expect(engineeringReceiptAttachmentError(eligible)).toBeNull();
    expect(engineeringReceiptAttachmentError({ ...eligible, receiptType: "simulation" })).toContain("does not match");
    expect(engineeringReceiptAttachmentError({ ...eligible, receiptInputVaultDocumentIds: [31] })).toContain("exactly match");
    expect(engineeringReceiptAttachmentError({ ...eligible, receiptResultVaultDocumentId: null })).toContain("returned output artifact");
  });

  it("allows one immutable human review for verified non-simulation external outputs without technical approval", () => {
    const eligible = { jobType: "stl_generation", jobStatus: "receipt_recorded", jobReceiptId: 41, receiptId: 41, receiptStatus: "completed", receiptResultVaultDocumentId: 33, outputStatus: "verified", existingReview: false };
    expect(engineeringOutputReviewEligibilityError(eligible)).toBeNull();
    expect(engineeringOutputReviewEligibilityError({ ...eligible, jobType: "physics_simulation" })).toContain("limited to STL, mesh, slicing, and post-processing");
    expect(engineeringOutputReviewEligibilityError({ ...eligible, outputStatus: "pending" })).toContain("verified Vault document");
    expect(engineeringOutputReviewEligibilityError({ ...eligible, existingReview: true })).toContain("immutable");
  });
});
