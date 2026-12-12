import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  listOwnedVaultDocuments: vi.fn(),
  storagePut: vi.fn(),
  createVaultDocument: vi.fn(),
  latestForensicHash: vi.fn(),
  appendForensicEvent: vi.fn(),
  appendLedgerEntry: vi.fn(),
}));

vi.mock("./db", () => ({
  getDb: mocks.getDb,
  listOwnedVaultDocuments: mocks.listOwnedVaultDocuments,
  createVaultDocument: mocks.createVaultDocument,
  latestForensicHash: mocks.latestForensicHash,
  appendForensicEvent: mocks.appendForensicEvent,
  appendLedgerEntry: mocks.appendLedgerEntry,
}));
vi.mock("./storage", () => ({ storagePut: mocks.storagePut }));

import { archiveToVault } from "./vaultArchival";

const input = {
  ownerId: 17,
  bytes: Buffer.from("owner-scoped generated report\n"),
  fileName: "report 2026-12-11.md",
  mimeType: "text/markdown",
  classification: "internal" as const,
  archiveReason: "bounded Hive report generation",
  sourcePath: "/explicit/output/report.md",
  missionId: 330001,
  sprintId: 1890004,
  handoffId: 6660031,
  sourceRef: "hive-rnd-artifact:330001:1",
  metadata: { lane: "lattice", planningOnly: true },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getDb.mockResolvedValue({});
  mocks.listOwnedVaultDocuments.mockResolvedValue([]);
  mocks.storagePut.mockResolvedValue({ key: "axi-sovereign/vault/17/generated/key-report.md", url: "https://managed.test/report" });
  mocks.createVaultDocument.mockResolvedValue(901);
  mocks.latestForensicHash.mockResolvedValue("previous-hash");
  mocks.appendForensicEvent.mockResolvedValue(902);
  mocks.appendLedgerEntry.mockResolvedValue(903);
});

describe("archiveToVault", () => {
  it("hashes bytes, uses the owner-scoped generated key, and records lineage plus bounded receipts", async () => {
    const result = await archiveToVault(input);

    expect(result).toMatchObject({
      vaultDocumentId: 901,
      fileSizeBytes: input.bytes.length,
      storageUrl: "https://managed.test/report",
      retrievalReference: "vault:901",
      status: "archived",
    });
    expect(result.sha256Hash).toBe("365f53904949f72bed7201b35a3473fe79780111b85f13f289e543d68493654a");
    expect(mocks.storagePut).toHaveBeenCalledWith(
      expect.stringMatching(/^axi-sovereign\/vault\/17\/generated\/[a-f0-9]{64}-report_2026-12-11\.md$/),
      input.bytes,
      "text/markdown",
    );
    expect(mocks.createVaultDocument).toHaveBeenCalledWith(expect.objectContaining({
      uploadedBy: 17,
      fileName: "report_2026-12-11.md",
      sha256Hash: result.sha256Hash,
      objectAvailability: "managed",
      status: "pending",
      sourceRef: input.sourceRef,
      metadata: expect.objectContaining({
        archiveContract: "axi-vault-archive/1",
        archiveReason: input.archiveReason,
        sourcePath: input.sourcePath,
        missionId: input.missionId,
        sprintId: input.sprintId,
        handoffId: input.handoffId,
        lane: "lattice",
        planningOnly: true,
      }),
    }));
    expect(mocks.appendForensicEvent).toHaveBeenCalledWith(expect.objectContaining({
      action: "VAULT_GENERATED_ARTIFACT_ARCHIVED",
      entityId: 901,
      performedBy: 17,
      details: expect.objectContaining({ sha256Hash: result.sha256Hash }),
    }));
    expect(mocks.appendLedgerEntry).toHaveBeenCalledWith(expect.objectContaining({
      eventType: "vault_ingested",
      relatedDocumentId: 901,
      createdBy: 17,
      proofHash: result.sha256Hash,
    }));
  });

  it("returns the existing managed owner-scoped record without uploading duplicate bytes", async () => {
    mocks.listOwnedVaultDocuments.mockResolvedValue([{
      id: 444,
      uploadedBy: 17,
      fileName: "report_2026-12-11.md",
      fileSizeBytes: input.bytes.length,
      sha256Hash: "365f53904949f72bed7201b35a3473fe79780111b85f13f289e543d68493654a",
      objectAvailability: "managed",
      storageKey: "existing/key",
      storageUrl: "https://managed.test/existing",
    }]);

    await expect(archiveToVault(input)).resolves.toMatchObject({
      vaultDocumentId: 444,
      retrievalReference: "vault:444",
      status: "duplicate",
      duplicateOf: 444,
    });
    expect(mocks.storagePut).not.toHaveBeenCalled();
    expect(mocks.createVaultDocument).not.toHaveBeenCalled();
    expect(mocks.appendForensicEvent).not.toHaveBeenCalled();
  });

  it("refuses invalid owner scope and unavailable database before storage upload", async () => {
    await expect(archiveToVault({ ...input, ownerId: 0 })).rejects.toThrow("valid owner ID");
    expect(mocks.storagePut).not.toHaveBeenCalled();

    mocks.getDb.mockResolvedValueOnce(undefined);
    await expect(archiveToVault(input)).rejects.toThrow("Database unavailable");
    expect(mocks.storagePut).not.toHaveBeenCalled();
  });

  it("rejects empty or over-bounded content and does not create metadata-only records", async () => {
    await expect(archiveToVault({ ...input, bytes: Buffer.alloc(0) })).rejects.toThrow("between 1 byte");
    await expect(archiveToVault({ ...input, bytes: Buffer.alloc(25 * 1024 * 1024 + 1) })).rejects.toThrow("between 1 byte");
    expect(mocks.createVaultDocument).not.toHaveBeenCalled();
  });
});
