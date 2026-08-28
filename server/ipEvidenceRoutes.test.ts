import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { ipEvidenceCreationError, ipInitialEvidenceStatus, ipQualifiedReviewError, ipReleaseAuthorizationError } from "./ipEvidenceGuards";

function nonAdminContext(): TrpcContext {
  return { user: { id: 9, openId: "user-9", name: "User", email: null, loginMethod: null, role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] };
}

describe("Axi Sovereign confidential IP evidence controls", () => {
  it("denies the confidential register to non-administrators", async () => {
    const caller = appRouter.createCaller(nonAdminContext());
    await expect(caller.ipEvidence.records()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.ipEvidence.authorizations()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("requires verified Vault linkage for supplied originals", () => {
    expect(ipEvidenceCreationError({ recordType: "supplied_original", vaultDocumentId: 4, vaultStatus: "verified" })).toBeNull();
    expect(ipEvidenceCreationError({ recordType: "supplied_original", vaultDocumentId: 4, vaultStatus: "pending" })).toContain("verified Vault document");
    expect(ipEvidenceCreationError({ recordType: "owner_attestation" })).toBeNull();
    expect(ipInitialEvidenceStatus("supplied_original")).toBe("review_pending");
    expect(ipInitialEvidenceStatus("owner_attestation")).toBe("recorded");
    expect(ipInitialEvidenceStatus("other")).toBe("unresolved");
  });

  it("requires immutable qualified review before limited release authorization", () => {
    expect(ipQualifiedReviewError({ currentStatus: "review_pending", reviewerRole: "Qualified counsel", reviewReference: "review-2026-08", reviewNote: "Scope-limited review record with no legal validity conclusion." })).toBeNull();
    expect(ipQualifiedReviewError({ currentStatus: "qualified_review_recorded", reviewerRole: "Qualified counsel", reviewReference: "review-2026-08", reviewNote: "Scope-limited review record with no legal validity conclusion." })).toContain("immutable");
    expect(ipReleaseAuthorizationError({ evidenceStatus: "review_pending", qualifiedReviewReference: null, audienceDetail: "Internal records team", authorizationReference: "auth-2026-08", permittedStatement: "Only this exact metadata statement is authorized." })).toContain("qualified review");
    expect(ipReleaseAuthorizationError({ evidenceStatus: "qualified_review_recorded", qualifiedReviewReference: "review-2026-08", audienceDetail: "Internal records team", authorizationReference: "auth-2026-08", permittedStatement: "Only this exact metadata statement is authorized." })).toBeNull();
    expect(ipReleaseAuthorizationError({ evidenceStatus: "qualified_review_recorded", qualifiedReviewReference: "review-2026-08", audienceDetail: "", authorizationReference: "auth-2026-08", permittedStatement: "Only this exact metadata statement is authorized." })).toContain("audience");
    expect(ipReleaseAuthorizationError({ evidenceStatus: "qualified_review_recorded", qualifiedReviewReference: "review-2026-08", audienceDetail: "Internal records team", authorizationReference: "", permittedStatement: "Only this exact metadata statement is authorized." })).toContain("authorization reference");
  });
});
