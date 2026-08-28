import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { provenanceClassificationError, provenanceDocumentEligibilityError } from "./provenanceGuards";

const nonAdminContext = {
  user: { id: 9, openId: "non-admin-provenance-test", name: "Non-admin", email: null, loginMethod: "manus", role: "user" as const, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
  req: {} as TrpcContext["req"], res: {} as TrpcContext["res"],
};

describe("external provenance receipt safeguards", () => {
  it("keeps all provenance reads and writes administrator-only", async () => {
    const caller = appRouter.createCaller(nonAdminContext);
    await expect(caller.provenance.receipts()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.provenance.recordReceipt({ receiptType: "simulation", resultClassification: "simulation", sourceVaultDocumentId: 1, parameterManifest: {}, toolName: "External solver", toolVendor: "Vendor", toolVersion: "1.0", executionEnvironment: "Independent workstation", executorOrganization: "Independent lab", executorReference: "Run receipt", logReference: "External log reference", status: "declared" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("separates simulation, physical-test, and machine-review classifications from unsupported claims", () => {
    expect(provenanceClassificationError({ receiptType: "simulation", resultClassification: "physical_test" })).toContain("Simulation receipts");
    expect(provenanceClassificationError({ receiptType: "physical_test", resultClassification: "simulation" })).toContain("Physical-test receipts");
    expect(provenanceClassificationError({ receiptType: "machine_review", resultClassification: "not_applicable" })).toContain("machine review");
    expect(provenanceClassificationError({ receiptType: "cad", resultClassification: "simulation" })).toContain("cannot be represented");
    expect(provenanceClassificationError({ receiptType: "simulation", resultClassification: "simulation" })).toBeNull();
    expect(provenanceDocumentEligibilityError({ sourceStatus: "pending" })).toContain("verified Vault document");
    expect(provenanceDocumentEligibilityError({ sourceStatus: "verified", resultStatus: "pending" })).toContain("linked only after");
    expect(provenanceDocumentEligibilityError({ sourceStatus: "verified", resultStatus: "verified" })).toBeNull();
  });
});
