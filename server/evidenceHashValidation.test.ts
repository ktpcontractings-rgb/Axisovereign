import { describe, expect, it } from "vitest";
import { EvidenceHashValidationService, sha256Bytes, validateEvidenceSha256 } from "./evidenceHashValidation";

const bytes = (value: string) => new TextEncoder().encode(value);

describe("source-only Evidence Core hash validation", () => {
  it("hashes original bytes and returns a human-readable matching report", () => {
    const service = new EvidenceHashValidationService();
    const created = service.ingest({ ownerId: "owner-a", sourceKey: "lattice:baseline:v1", bytes: bytes("controlled bytes"), now: new Date("2026-12-10T00:00:00.000Z") });
    const report = service.verify({ ownerId: "owner-a", receiptId: created.receipt.id, bytes: bytes("controlled bytes"), now: new Date("2026-12-10T00:01:00.000Z") });

    expect(created.idempotent).toBe(false);
    expect(created.receipt.sha256).toBe(sha256Bytes(bytes("controlled bytes")));
    expect(report.result).toBe("match");
    expect(report.humanSummary).toContain("Byte verification matched");
  });

  it("deduplicates an owner retry without creating a second receipt", () => {
    const service = new EvidenceHashValidationService();
    const input = { ownerId: "owner-a", sourceKey: "inspection:run-1", bytes: bytes("same package") };
    const first = service.ingest(input);
    const retry = service.ingest(input);

    expect(retry.idempotent).toBe(true);
    expect(retry.receipt.id).toBe(first.receipt.id);
    expect(service.auditTrail("owner-a")).toHaveLength(2);
  });

  it("denies cross-owner lookup and verification", () => {
    const service = new EvidenceHashValidationService();
    const created = service.ingest({ ownerId: "owner-a", sourceKey: "secure-doc:1", bytes: bytes("private") });

    expect(service.lookup("owner-b", created.receipt.id)).toBeNull();
    expect(() => service.verify({ ownerId: "owner-b", receiptId: created.receipt.id, bytes: bytes("private") })).toThrow("owner scope");
  });

  it("reports a byte mismatch without upgrading the evidence claim", () => {
    const service = new EvidenceHashValidationService();
    const created = service.ingest({ ownerId: "owner-a", sourceKey: "materials:sample-1", bytes: bytes("original") });
    const report = service.verify({ ownerId: "owner-a", receiptId: created.receipt.id, bytes: bytes("changed") });

    expect(report.result).toBe("mismatch");
    expect(report.humanSummary).toContain("Review is required");
    expect(report.humanSummary).toContain("no");
  });

  it("records correction/supersession within the same owner namespace", () => {
    const service = new EvidenceHashValidationService();
    const original = service.ingest({ ownerId: "owner-a", sourceKey: "drone:weld:run-7", bytes: bytes("revision one") });
    const corrected = service.supersede({ ownerId: "owner-a", sourceKey: "drone:weld:run-7", bytes: bytes("revision two"), supersedesReceiptId: original.receipt.id, reason: "Controlled source correction" });

    expect(service.lookup("owner-a", original.receipt.id)?.status).toBe("superseded");
    expect(corrected.receipt.supersedesReceiptId).toBe(original.receipt.id);
    expect(service.auditTrail("owner-a").map(event => event.action)).toContain("RECEIPT_SUPERSEDED");
  });

  it("keeps a same-byte correction distinct from its predecessor", () => {
    const service = new EvidenceHashValidationService();
    const original = service.ingest({ ownerId: "owner-a", sourceKey: "secure-doc:revision", bytes: bytes("same bytes") });
    const corrected = service.supersede({ ownerId: "owner-a", sourceKey: "secure-doc:revision", bytes: bytes("same bytes"), supersedesReceiptId: original.receipt.id, reason: "Metadata correction" });

    expect(corrected.receipt.id).not.toBe(original.receipt.id);
    expect(corrected.receipt.supersedesReceiptId).toBe(original.receipt.id);
  });

  it("maintains an owner-scoped immutable audit chain", () => {
    const service = new EvidenceHashValidationService();
    const created = service.ingest({ ownerId: "owner-a", sourceKey: "cryptographic:manifest-1", bytes: bytes("manifest") });
    service.verify({ ownerId: "owner-a", receiptId: created.receipt.id, bytes: bytes("manifest") });
    service.ingest({ ownerId: "owner-b", sourceKey: "other:1", bytes: bytes("other") });

    expect(service.verifyAuditChain("owner-a")).toBe(true);
    expect(service.auditTrail("owner-a").every(event => event.ownerId === "owner-a")).toBe(true);
  });

  it("accepts only canonical SHA-256 receipt values", () => {
    expect(validateEvidenceSha256("a".repeat(64))).toBe("a".repeat(64));
    expect(() => validateEvidenceSha256("not-a-sha256")).toThrow("64-character");
  });
});
