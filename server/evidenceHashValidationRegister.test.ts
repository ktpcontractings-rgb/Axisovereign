import { beforeEach, describe, expect, it, vi } from "vitest";

const { registerEvidenceHashReceipt } = vi.hoisted(() => ({
  registerEvidenceHashReceipt: vi.fn(async (ownerId: number, receipt: unknown, registerVersion: string) => ({
    registerRecord: { ownerId, receipt, registerVersion, sourceKind: "evidence_hash_receipt" },
    idempotent: false,
    forensicEventId: 17,
  })),
}));

vi.mock("./db", () => ({
  MASTER_EVIDENCE_REGISTER_VERSION: "MER-test-v1",
  registerEvidenceHashReceipt,
}));

import { EvidenceHashValidationService } from "./evidenceHashValidation";

const bytes = (value: string) => new TextEncoder().encode(value);

describe("Evidence Core to Master Evidence Register adapter", () => {
  beforeEach(() => registerEvidenceHashReceipt.mockClear());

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
});
