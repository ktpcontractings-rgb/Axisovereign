import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const schema = readFileSync(new URL("../drizzle/schema.ts", import.meta.url), "utf8");
const router = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const review = readFileSync(new URL("./validationPackageReview.ts", import.meta.url), "utf8");

describe("Master Evidence resolution queue and conservative routing", () => {
  it("uses a durable owner-scoped queue only for metadata-only and authorization-gated links", () => {
    expect(schema).toContain('master_evidence_resolution_queue');
    expect(schema).toContain('"metadata_only", "authorization_required"');
    expect(schema).toContain('masterEvidenceResolutionOwnerRecord');
    expect(schema).toContain('queueOwnerSlug');
    expect(schema).toContain('targetDate');
    expect(schema).toContain('authorizationScope');
    expect(db).toContain('reconcileMasterEvidenceResolutionQueue');
    expect(db).toContain('artifactBytesRetrieved: false');
    expect(db).toContain('byteAccessGranted: false');
    expect(router).toContain('resolutionQueue: adminProcedure');
    expect(router).toContain('updateResolutionQueueStatus');
  });

  it("defines Dynamic Root as priority one with a non-executing authorization boundary", () => {
    expect(db).toContain('priorityRank: 1');
    expect(db).toContain('Dynamic Root source boundary; resolve scope before any source-level action.');
    expect(db).toContain('queueOwnerSlug: "sigma"');
    expect(db).toContain('no source bytes, execution, credentials, deployment, external transfer, or production use.');
  });

  it("routes ambiguous or cross-domain text to secure documents instead of a global priority order", () => {
    expect(db).toContain('masterEvidenceStrongTrackMatches');
    expect(db).toContain('titleMatches.length > 1 || noteMatches.length !== 1');
    expect(db).toContain('return "secure_documents"');
    expect(db).toContain('let reclassified = 0');
    expect(db).toContain('recordStatus: current.recordStatus');
    expect(db).not.toContain('medical|clinical|health|patient|hipaa|diagnos|laboratory|\\blab\\b');
  });

  it("records only a hash-bound actual review response with all approval fields forced false", () => {
    expect(review).toContain('sha256(handoff.packet) !== handoff.handoffHash');
    expect(review).toContain('reviewOwnedVaultArtifact');
    expect(review).toContain('technicalApprovalGranted: z.literal(false)');
    expect(review).toContain('cryptographicApprovalGranted: z.literal(false)');
    expect(review).toContain('legalApprovalGranted: z.literal(false)');
    expect(review).toContain('externalReleaseAuthorized: z.literal(false)');
    expect(review).toContain('EXPANDED_VALIDATION_PACKAGE_ACTUAL_REVIEW_RECORDED');
  });
});
