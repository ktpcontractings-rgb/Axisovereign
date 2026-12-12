import { createHash } from "node:crypto";
import {
  appendForensicEvent,
  appendLedgerEntry,
  createVaultDocument,
  getDb,
  latestForensicHash,
  listOwnedVaultDocuments,
} from "./db";
import { storagePut } from "./storage";

export const MAX_GENERATED_ARCHIVE_BYTES = 25 * 1024 * 1024;

export type VaultArchiveClassification = "internal" | "confidential" | "restricted";

export type VaultArchiveInput = {
  ownerId: number;
  bytes: Buffer | Uint8Array | string;
  fileName: string;
  mimeType: string;
  classification: VaultArchiveClassification;
  archiveReason: string;
  sourcePath?: string;
  missionId?: number;
  sprintId?: number;
  handoffId?: number;
  sourceRef?: string;
  metadata?: Record<string, unknown>;
  maxBytes?: number;
};

export type VaultArchiveReceipt = {
  vaultDocumentId: number;
  sha256Hash: string;
  fileSizeBytes: number;
  storageKey: string;
  storageUrl: string;
  retrievalReference: string;
  status: "archived" | "duplicate";
  duplicateOf?: number;
};

function safeFileName(fileName: string) {
  const trimmed = fileName.trim();
  if (!trimmed || trimmed.length > 512 || trimmed.includes("\0")) throw new Error("A bounded Vault file name is required.");
  const safe = trimmed.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!safe) throw new Error("Vault file name contains no permitted characters.");
  return safe;
}

function boundedText(value: string | undefined, field: string, max: number, required = false) {
  const normalized = value?.trim() ?? "";
  if (required && !normalized) throw new Error(`${field} is required for Vault archival.`);
  if (normalized.length > max) throw new Error(`${field} exceeds its bounded length.`);
  return normalized || undefined;
}

function boundedId(value: number | undefined, field: string) {
  if (value === undefined) return undefined;
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${field} must be a positive integer.`);
  return value;
}

function archiveDetails(input: VaultArchiveInput, fileName: string, sha256Hash: string, fileSizeBytes: number) {
  return {
    ...(input.metadata ?? {}),
    archiveContract: "axi-vault-archive/1",
    archiveReason: boundedText(input.archiveReason, "archiveReason", 1000, true),
    fileName,
    fileSizeBytes,
    sha256Hash,
    sourcePath: boundedText(input.sourcePath, "sourcePath", 1024),
    missionId: boundedId(input.missionId, "missionId"),
    sprintId: boundedId(input.sprintId, "sprintId"),
    handoffId: boundedId(input.handoffId, "handoffId"),
    sourceRef: boundedText(input.sourceRef, "sourceRef", 512),
    evidenceBoundary: "Byte identity and managed retention only; archival does not establish technical validation, qualification, safety, legal sufficiency, or release authorization.",
  } satisfies Record<string, unknown>;
}

/**
 * Archives an explicitly supplied generated artifact in the owner-scoped Vault.
 * This function intentionally does not read arbitrary local paths and does not
 * mark the resulting record verified; callers must provide the bytes and lineage.
 */
export async function archiveToVault(input: VaultArchiveInput): Promise<VaultArchiveReceipt> {
  if (!Number.isSafeInteger(input.ownerId) || input.ownerId <= 0) throw new Error("A valid owner ID is required for Vault archival.");
  const bytes = Buffer.isBuffer(input.bytes) ? input.bytes : Buffer.from(input.bytes);
  const maxBytes = input.maxBytes ?? MAX_GENERATED_ARCHIVE_BYTES;
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > MAX_GENERATED_ARCHIVE_BYTES) throw new Error("Invalid Vault archive size bound.");
  if (bytes.length < 1 || bytes.length > maxBytes) throw new Error(`Vault archive must be between 1 byte and ${maxBytes} bytes.`);
  const fileName = safeFileName(input.fileName);
  const mimeType = boundedText(input.mimeType, "mimeType", 128, true)!;
  const details = archiveDetails(input, fileName, createHash("sha256").update(bytes).digest("hex"), bytes.length);
  const sha256Hash = String(details.sha256Hash);

  // Preflight before uploading so an unavailable database cannot leave an
  // unreferenced managed object behind.
  if (!(await getDb())) throw new Error("Database unavailable; Vault archival refused before storage upload.");
  const existing = (await listOwnedVaultDocuments(input.ownerId)).find(document =>
    document.fileName === fileName && document.sha256Hash === sha256Hash && document.objectAvailability === "managed" && Boolean(document.storageKey),
  );
  if (existing?.storageKey && existing.storageUrl) {
    return {
      vaultDocumentId: existing.id,
      sha256Hash,
      fileSizeBytes: existing.fileSizeBytes,
      storageKey: existing.storageKey,
      storageUrl: existing.storageUrl,
      retrievalReference: `vault:${existing.id}`,
      status: "duplicate",
      duplicateOf: existing.id,
    };
  }

  const storageKey = `axi-sovereign/vault/${input.ownerId}/generated/${sha256Hash}-${fileName}`;
  const stored = await storagePut(storageKey, bytes, mimeType);
  const documentId = await createVaultDocument({
    fileName,
    fileType: mimeType,
    fileSizeBytes: bytes.length,
    sha256Hash,
    storageKey: stored.key,
    storageUrl: stored.url,
    objectAvailability: "managed",
    classification: input.classification,
    status: "pending",
    sourceRef: details.sourceRef as string | undefined,
    metadata: details,
    uploadedBy: input.ownerId,
  });
  const previousHash = await latestForensicHash();
  const eventHash = createHash("sha256")
    .update(`${previousHash ?? "GENESIS"}:VAULT_GENERATED_ARTIFACT_ARCHIVED:${documentId}:${sha256Hash}`)
    .digest("hex");
  await appendForensicEvent({
    action: "VAULT_GENERATED_ARTIFACT_ARCHIVED",
    entityType: "vault_document",
    entityId: documentId,
    hash: eventHash,
    previousHash,
    performedBy: input.ownerId,
    details,
  });
  await appendLedgerEntry({
    eventType: "vault_ingested",
    description: `Generated artifact ${fileName} archived in the owner-scoped Vault. This receipt records managed byte retention only; it is not a validation or release decision.`,
    proofHash: sha256Hash,
    relatedDocumentId: documentId,
    createdBy: input.ownerId,
  });
  return {
    vaultDocumentId: documentId,
    sha256Hash,
    fileSizeBytes: bytes.length,
    storageKey: stored.key,
    storageUrl: stored.url,
    retrievalReference: `vault:${documentId}`,
    status: "archived",
  };
}
