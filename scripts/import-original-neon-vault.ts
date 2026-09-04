import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { users, vaultDocuments } from "../drizzle/schema";
import { ENV } from "../server/_core/env";
import { getDb } from "../server/db";

const sourcePath = path.resolve(process.env.ORIGINAL_NEON_CONTENT_DIR ?? "/home/ubuntu/axi-original-neon-preservation/content-export", "vault_documents.sql");
const sourceRef = "neon://weathered-snow-97238238/br-soft-sky-aip9iiob/neondb/public";
const expectedSha256 = "acd4004b0440263edb651716ec6e85bb393562fb94442d5ff17b183df6d496fc";
const receiptPath = path.resolve(import.meta.dirname, "../docs/original-restoration/ORIGINAL_VAULT_NEON_IMPORT_RECEIPT_2026-09-03.json");
const columns = ["id", "fileName", "fileType", "fileSizeBytes", "sha256Hash", "storageUrl", "storageKey", "metadata", "uploadedBy", "status", "createdAt", "updatedAt"] as const;

function decodeCopyField(value: string): string | null {
  if (value === "\\N") return null;
  let decoded = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]!;
    if (character !== "\\") { decoded += character; continue; }
    const next = value[++index];
    if (next === undefined) break;
    const escapes: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "\\": "\\" };
    decoded += escapes[next] ?? next;
  }
  return decoded;
}

function parseRecords() {
  const source = fs.readFileSync(sourcePath, "utf8");
  const sha256 = createHash("sha256").update(source).digest("hex");
  if (sha256 !== expectedSha256) throw new Error("vault_documents checksum mismatch.");
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith("COPY public.vault_documents "));
  if (start < 0) throw new Error("vault_documents COPY header not found.");
  const records: Array<Record<(typeof columns)[number], string | null>> = [];
  for (const line of lines.slice(start + 1)) {
    if (line === "\\.") break;
    if (!line) continue;
    const fields = line.split("\t").map(decodeCopyField);
    if (fields.length !== columns.length) throw new Error("vault_documents field count mismatch.");
    records.push(Object.fromEntries(columns.map((column, index) => [column, fields[index] ?? null])) as Record<(typeof columns)[number], string | null>);
  }
  if (records.length !== 9) throw new Error(`Expected 9 Vault records, found ${records.length}.`);
  return { records, sha256 };
}

function requiredInt(value: string | null, label: string) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`Invalid ${label}.`);
  return parsed;
}

function requiredDate(value: string | null, label: string) {
  const parsed = value ? new Date(value) : new Date(Number.NaN);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid ${label}.`);
  return parsed;
}

async function main() {
  const { records, sha256 } = parseRecords();
  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");
  const owner = (await db.select({ id: users.id }).from(users).where(eq(users.openId, ENV.ownerOpenId)).limit(1))[0]
    ?? (await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1))[0];
  if (!owner) throw new Error("Owner account unavailable.");
  const existing = await db.select().from(vaultDocuments);
  const byOriginalId = new Map(existing.filter(row => row.originalVaultDocumentId !== null).map(row => [row.originalVaultDocumentId!, row]));
  const byHash = new Map(existing.map(row => [row.sha256Hash, row]));
  let inserted = 0;
  let linkedByHash = 0;
  let refreshed = 0;
  for (const record of records) {
    const originalVaultDocumentId = requiredInt(record.id, "original Vault document id");
    const originalUploadedBy = record.uploadedBy === null ? null : requiredInt(record.uploadedBy, `Vault document ${originalVaultDocumentId} uploader`);
    const fileSizeBytes = requiredInt(record.fileSizeBytes, `Vault document ${originalVaultDocumentId} size`);
    const originalCreatedAt = requiredDate(record.createdAt, `Vault document ${originalVaultDocumentId} createdAt`);
    const originalUpdatedAt = requiredDate(record.updatedAt, `Vault document ${originalVaultDocumentId} updatedAt`);
    if (!record.fileName || !record.fileType || !record.sha256Hash || !record.storageUrl || !record.storageKey || !record.status) throw new Error(`Incomplete Vault document ${originalVaultDocumentId}.`);
    const provenance = {
      originalVaultDocumentId,
      originalUploadedBy,
      originalStatus: record.status,
      sourceRef: `${sourceRef}.vault_documents#id=${originalVaultDocumentId}`,
      originalCreatedAt,
      originalUpdatedAt,
    };
    const prior = byOriginalId.get(originalVaultDocumentId);
    if (prior) {
      await db.update(vaultDocuments).set(provenance).where(eq(vaultDocuments.id, prior.id));
      refreshed += 1;
      continue;
    }
    const sameHash = byHash.get(record.sha256Hash);
    if (sameHash) {
      await db.update(vaultDocuments).set({ ...provenance, metadata: { historyImported: true, historicalMetadataWithheld: true, linkedToExistingManagedObject: sameHash.objectAvailability === "managed" } }).where(eq(vaultDocuments.id, sameHash.id));
      byOriginalId.set(originalVaultDocumentId, sameHash);
      linkedByHash += 1;
      continue;
    }
    const result = await db.insert(vaultDocuments).values({
      ...provenance,
      fileName: record.fileName,
      fileType: record.fileType,
      fileSizeBytes,
      sha256Hash: record.sha256Hash,
      storageUrl: record.storageUrl,
      storageKey: record.storageKey,
      objectAvailability: "authorization_required",
      classification: "restricted",
      status: "pending",
      metadata: { historyImported: true, historicalMetadataWithheld: true, description: "Recovered historical Vault metadata; original object authorization required.", originalFileManager: true },
      uploadedBy: owner.id,
      createdAt: originalCreatedAt,
      updatedAt: originalUpdatedAt,
    });
    byOriginalId.set(originalVaultDocumentId, { id: Number(result[0].insertId) } as (typeof existing)[number]);
    inserted += 1;
  }
  const imported = await db.select({ originalVaultDocumentId: vaultDocuments.originalVaultDocumentId, objectAvailability: vaultDocuments.objectAvailability }).from(vaultDocuments);
  const restored = imported.filter(row => row.originalVaultDocumentId !== null);
  const receipt = {
    source: sourceRef,
    sourceSha256: sha256,
    sourceRows: records.length,
    runChanges: { inserted, linkedByHash, refreshed },
    verifiedImportedRows: restored.length,
    objectAvailability: Object.fromEntries(["managed", "authorization_required", "missing"].map(status => [status, restored.filter(row => row.objectAvailability === status).length])),
    ownerMapping: { historicalUserId: 1, currentOwnerUserId: owner.id },
    preImportSnapshot: "vault_documents_pre_original_import_20260903",
    evidenceBoundary: "Original object pointers and identity hashes are preserved server-side. Nested historical metadata is withheld. Authorization-gated objects remain pending/restricted and are not represented as verified or downloadable.",
  };
  fs.writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { mode: 0o600 });
  process.stdout.write(`${JSON.stringify(receipt, null, 2)}\n`);
}

main()
  .then(() => process.exit(0))
  .catch(error => { console.error(error instanceof Error ? error.message : "Original Vault import failed."); process.exit(1); });
