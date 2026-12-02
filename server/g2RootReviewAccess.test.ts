import { describe, expect, it } from "vitest";
import { G2_ROOT_REVIEW_ACCESS, isG2RootReviewGrantAuthorized } from "./g2RootReviewAccess";
import { executeApprovedTool, isRootToolAuthorized } from "./agentTools";

const context = { agentSlug: "metrology-qa-engineer", userId: 1, ownerId: 1, sessionId: 390001, ownedSession: true, ownerIsAdmin: true };
describe("Chairman-authorized internal G2 Root review grant", () => {
  it("permits only Kael and Okafor in the owner's review session", () => {
    expect(isG2RootReviewGrantAuthorized(context)).toBe(true);
    expect(isG2RootReviewGrantAuthorized({ ...context, agentSlug: "lattice-engineer" })).toBe(true);
    expect(isG2RootReviewGrantAuthorized({ ...context, agentSlug: "cyrus" })).toBe(false);
  });
  it("denies another owner, absent owner and non-admin", () => {
    expect(isG2RootReviewGrantAuthorized({ ...context, userId: 2 })).toBe(false);
    expect(isG2RootReviewGrantAuthorized({ ...context, ownerId: null })).toBe(false);
    expect(isG2RootReviewGrantAuthorized({ ...context, ownerIsAdmin: false })).toBe(false);
  });
  it("denies missing, different and unowned sessions", () => {
    expect(isG2RootReviewGrantAuthorized({ ...context, sessionId: undefined })).toBe(false);
    expect(isG2RootReviewGrantAuthorized({ ...context, sessionId: 2 })).toBe(false);
    expect(isG2RootReviewGrantAuthorized({ ...context, ownedSession: false })).toBe(false);
  });
  it("does not expand the global legacy allowlist", () => {
    expect(isRootToolAuthorized("lattice-engineer")).toBe(true);
    expect(isRootToolAuthorized("metrology-qa-engineer")).toBe(false);
  });
  it("does not grant source export, MER changes, solver or manufacturing authorization", () => {
    expect(G2_ROOT_REVIEW_ACCESS.sourceExportAllowed).toBe(false);
    expect(G2_ROOT_REVIEW_ACCESS.externalImplementationTransmissionAllowed).toBe(false);
    expect(G2_ROOT_REVIEW_ACCESS.masterEvidenceRegisterWritesAllowed).toBe(false);
    expect(G2_ROOT_REVIEW_ACCESS.solverAuthorizationGranted).toBe(false);
    expect(G2_ROOT_REVIEW_ACCESS.manufacturingReleaseGranted).toBe(false);
  });
  it("dispatcher denies Okafor outside the authorized session without running Root", async () => {
    const call = { id: "denial", type: "function" as const, function: { name: "apply_dynamic_root", arguments: "{}" } };
    expect((await executeApprovedTool("metrology-qa-engineer", 1, call, 2)).ok).toBe(false);
    expect((await executeApprovedTool("cyrus", 1, call, 390001)).ok).toBe(false);
  });
});
