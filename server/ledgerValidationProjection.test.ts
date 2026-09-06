import { describe, expect, it } from "vitest";
import { buildLedgerValidationProjection } from "./db";

describe("structured historical ledger validation projection", () => {
  const current = [
    { id: 12, eventType: "verification", description: "Current verification record", proofHash: "a".repeat(64), relatedDocumentId: 77, createdAt: new Date("2026-09-02T08:13:41.000Z") },
    { id: 11, eventType: "custom", description: "Current custom record", proofHash: "b".repeat(64), relatedDocumentId: null, createdAt: new Date("2026-09-01T08:13:41.000Z") },
  ];
  const historical = [
    { id: 1, originalLedgerId: 502, eventType: "forensic_verification", sha256Proof: "a".repeat(64), agentId: 1, createdAt: new Date("2026-08-22T02:19:22.000Z") },
    { id: 2, originalLedgerId: 501, eventType: "quantum_validation", sha256Proof: "c".repeat(64), agentId: 2, createdAt: new Date("2026-08-22T02:17:42.000Z") },
  ];

  it("falls back to recent records for generic validation wording", () => {
    const matchingHistorical = [{ id: 4, originalLedgerId: 504, eventType: "verification", sha256Proof: "a".repeat(64), agentId: 4, createdAt: new Date("2026-09-02T08:13:41.000Z") }];
    const result = buildLedgerValidationProjection(current, [...historical, ...matchingHistorical], "Read-only historical validation test", 12);
    expect(result.hasSpecificSearchSignal).toBe(false);
    expect(result.currentLines).toHaveLength(2);
    expect(result.historicalLines).toHaveLength(3);
    expect(result.currentLines[0]).toContain("recordId=12");
    expect(result.currentLines[0]).toContain("proofHash=" + "a".repeat(64));
    expect(result.currentLines[0]).toContain("integrityStatus=stored_hash_present_not_recomputed");
    expect(result.currentLines[0]).toContain("reconciliationStatus=matching_proof_reference");
  });

  it("keeps explicit event searches filtered", () => {
    const result = buildLedgerValidationProjection(current, historical, "quantum_validation", 12);
    expect(result.hasSpecificSearchSignal).toBe(true);
    expect(result.currentLines).toHaveLength(0);
    expect(result.historicalLines).toHaveLength(1);
    expect(result.historicalLines[0]).toContain("originalRecordId=501");
    expect(result.historicalLines[0]).toContain("evidenceStatus=historical_import");
    expect(result.historicalLines[0]).toContain("reconciliationStatus=no_comparable_record");
  });

  it("marks same-event same-time proof disagreement as a conflict", () => {
    const conflictingHistorical = [{ id: 3, originalLedgerId: 503, eventType: "verification", sha256Proof: "d".repeat(64), agentId: 3, createdAt: new Date("2026-09-02T08:13:41.000Z") }];
    const result = buildLedgerValidationProjection(current, conflictingHistorical, "validation", 12);
    expect(result.currentLines[0]).toContain("reconciliationStatus=conflicting_reference");
    expect(result.historicalLines[0]).toContain("reconciliationStatus=conflicting_reference");
  });

  it("returns no records for an explicit unmatched proof query", () => {
    const result = buildLedgerValidationProjection(current, historical, "proof " + "f".repeat(64), 12);
    expect(result.hasSpecificSearchSignal).toBe(true);
    expect(result.currentLines).toHaveLength(0);
    expect(result.historicalLines).toHaveLength(0);
  });

  it("does not expose protected fields in the projection", () => {
    const result = buildLedgerValidationProjection(current, historical, "validation", 12);
    const output = [...result.currentLines, ...result.historicalLines].join("\n");
    expect(output).not.toContain("metadata");
    expect(output).not.toContain("sourceRef");
    expect(output).not.toContain("storageUrl");
    expect(output).not.toContain("Dynamic Root");
  });
});
