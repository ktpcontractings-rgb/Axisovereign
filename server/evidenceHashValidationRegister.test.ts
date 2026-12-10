import { beforeEach, describe, expect, it, vi } from "vitest";

const { registerEvidenceHashReceipt, recoveryRows, listEvidenceHashReceiptRecoveryRows } = vi.hoisted(() => {
  const rows: Array<{ sourceKey: string; sourceRef: string | null }> = [];
  return {
    registerEvidenceHashReceipt: vi.fn(async (ownerId: number, receipt: unknown, registerVersion: string) => ({
      registerRecord: { ownerId, receipt, registerVersion, sourceKind: "evidence_hash_receipt" },
      idempotent: false,
      forensicEventId: 17,
    })),
    recoveryRows: rows,
    listEvidenceHashReceiptRecoveryRows: vi.fn(async () => rows),
  };
});

vi.mock("./db", () => ({
  MASTER_EVIDENCE_REGISTER_VERSION: "MER-test-v1",
  listEvidenceHashReceiptRecoveryRows,
  registerEvidenceHashReceipt,
}));

import { EvidenceHashValidationService } from "./evidenceHashValidation";
import { encodeEvidenceReceiptRecoveryRef } from "./evidenceReceiptRecovery";

const bytes = (value: string) => new TextEncoder().encode(value);

describe("Evidence Core to Master Evidence Register adapter", () => {
  beforeEach(() => {
    registerEvidenceHashReceipt.mockClear();
    listEvidenceHashReceiptRecoveryRows.mockClear();
    recoveryRows.length = 0;
  });

  it("passes the owner-scoped receipt to the existing register writer", async () => {
    const service = new EvidenceHashValidationService();
    const created = service.ingest({ ownerId: "42", sourceKey: "lattice:baseline:v1", bytes: bytes("baseline") });

    const persisted = await service.persistToMasterEvidenceRegister(42, created.receipt.id);

    expect(registerEvidenceHashReceipt).toHaveBeenCalledWith(42, expect.objectContaining({
      id: created.receipt.id,
      ownerId: "42",
      sha256: created.receipt.sha256,
    }), "MER-test-v1");
    expect(persisted.registerRecord).toMatchObject({ ownerId: 42, sourceKind: "evidence_hash_receipt" });
  });

  it("fails closed when a receipt is not owned by the requested register owner", async () => {
    const service = new EvidenceHashValidationService();
    const created = service.ingest({ ownerId: "42", sourceKey: "inspection:run-1", bytes: bytes("inspection") });

    await expect(service.persistToMasterEvidenceRegister(43, created.receipt.id)).rejects.toThrow("owner scope");
    expect(registerEvidenceHashReceipt).not.toHaveBeenCalled();
  });

  it("propagates a same-owner correction relationship to the register writer", async () => {
    const service = new EvidenceHashValidationService();
    const original = service.ingest({ ownerId: "42", sourceKey: "secure-doc:revision", bytes: bytes("one") });
    const corrected = service.supersede({ ownerId: "42", sourceKey: "secure-doc:revision", bytes: bytes("two"), supersedesReceiptId: original.receipt.id, reason: "Controlled correction" });

    await service.persistToMasterEvidenceRegister(42, corrected.receipt.id);

    expect(registerEvidenceHashReceipt).toHaveBeenCalledWith(42, expect.objectContaining({
      supersedesReceiptId: original.receipt.id,
      status: "active",
    }), "MER-test-v1");
  });

  it("rehydrates a persisted receipt so a post-restart retry remains idempotent", async () => {
    const original = new EvidenceHashValidationService();
    const created = original.ingest({ ownerId: "42", sourceKey: "lattice:baseline:v1", bytes: bytes("baseline") });
    recoveryRows.push({ sourceKey: `evidence_hash_receipt:${created.receipt.id}`, sourceRef: encodeEvidenceReceiptRecoveryRef(created.receipt) });

    const restarted = new EvidenceHashValidationService();
    await expect(restarted.restoreFromMasterEvidenceRegister(42)).resolves.toMatchObject({ restored: 1, inspected: 1 });
    const retry = restarted.ingest({ ownerId: "42", sourceKey: "lattice:baseline:v1", bytes: bytes("baseline") });

    expect(retry.idempotent).toBe(true);
    expect(retry.receipt.id).toBe(created.receipt.id);
  });

  it("does not rehydrate a persisted receipt into another owner scope", async () => {
    const original = new EvidenceHashValidationService();
    const created = original.ingest({ ownerId: "42", sourceKey: "inspection:run-1", bytes: bytes("inspection") });
    recoveryRows.push({ sourceKey: `evidence_hash_receipt:${created.receipt.id}`, sourceRef: encodeEvidenceReceiptRecoveryRef(created.receipt) });

    const otherOwner = new EvidenceHashValidationService();
    await expect(otherOwner.restoreFromMasterEvidenceRegister(43)).resolves.toMatchObject({ restored: 0, skipped: 1 });
    expect(otherOwner.ingest({ ownerId: "43", sourceKey: "inspection:run-1", bytes: bytes("inspection") }).idempotent).toBe(false);
  });

  it("skips a persisted recovery reference whose receipt hash was tampered with", async () => {
    const original = new EvidenceHashValidationService();
    const created = original.ingest({ ownerId: "42", sourceKey: "secure-doc:tamper-check", bytes: bytes("document") });
    const validReference = encodeEvidenceReceiptRecoveryRef(created.receipt);
    const tamperedReference = `${validReference.slice(0, -1)}${validReference.endsWith("A") ? "B" : "A"}`;
    recoveryRows.push({ sourceKey: `evidence_hash_receipt:${created.receipt.id}`, sourceRef: tamperedReference });

    const restarted = new EvidenceHashValidationService();
    await expect(restarted.restoreFromMasterEvidenceRegister(42)).resolves.toMatchObject({ restored: 0, skipped: 1 });
    expect(restarted.ingest({ ownerId: "42", sourceKey: "secure-doc:tamper-check", bytes: bytes("document") }).idempotent).toBe(false);
  });
});
