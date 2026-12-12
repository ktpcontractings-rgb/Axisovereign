import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import { getOwnedVaultDocument } from "../server/db";
import { storageGet } from "../server/storage";

type ManifestRow = {
  relativePath: string;
  localSha256: string;
  localBytes: number;
  vaultDocumentId: number | null;
  managedObjectVerified: boolean;
};

type Manifest = {
  ownerId: number;
  declaredFileCount: number;
  rows: ManifestRow[];
};

const manifestPath = "/home/ubuntu/exports/axi-vault-retroactive-reconciliation-20261211.json";
const outputPath = "/home/ubuntu/exports/axi-vault-integrity-verification-20261211.json";
const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8")) as Manifest;
if (manifest.declaredFileCount !== 186 || manifest.rows.length !== 186) throw new Error("Verification refused: reconciliation manifest is not exactly 186 rows.");

function sha256(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

type Result = {
  relativePath: string;
  vaultDocumentId: number | null;
  expectedSha256: string;
  expectedBytes: number;
  observedSha256: string | null;
  observedBytes: number | null;
  recordOwnerMatches: boolean;
  managedObjectAuthorized: boolean;
  hashMatches: boolean;
  byteCountMatches: boolean;
  status: "verified" | "mismatch" | "failed";
  error?: string;
};

const results: Result[] = [];
for (let index = 0; index < manifest.rows.length; index += 1) {
  const row = manifest.rows[index]!;
  process.stdout.write(`[${index + 1}/${manifest.rows.length}] ${row.relativePath}\n`);
  const result: Result = {
    relativePath: row.relativePath,
    vaultDocumentId: row.vaultDocumentId,
    expectedSha256: row.localSha256,
    expectedBytes: row.localBytes,
    observedSha256: null,
    observedBytes: null,
    recordOwnerMatches: false,
    managedObjectAuthorized: false,
    hashMatches: false,
    byteCountMatches: false,
    status: "failed",
  };
  try {
    if (!row.vaultDocumentId) throw new Error("Manifest row has no Vault document ID.");
    const document = await getOwnedVaultDocument(row.vaultDocumentId, manifest.ownerId);
    if (!document) throw new Error("Owner-scoped Vault record not found.");
    result.recordOwnerMatches = document.uploadedBy === manifest.ownerId;
    if (!result.recordOwnerMatches) throw new Error("Vault record owner mismatch.");
    if (document.objectAvailability !== "managed" || !document.storageKey) throw new Error(`Vault object is not managed (${document.objectAvailability}).`);
    const authorized = await storageGet(document.storageKey);
    result.managedObjectAuthorized = true;
    const response = await fetch(authorized.url);
    if (!response.ok) throw new Error(`Managed object fetch failed (${response.status}).`);
    const bytes = Buffer.from(await response.arrayBuffer());
    result.observedBytes = bytes.length;
    result.observedSha256 = sha256(bytes);
    result.hashMatches = result.observedSha256 === row.localSha256 && result.observedSha256 === document.sha256Hash;
    result.byteCountMatches = result.observedBytes === row.localBytes && result.observedBytes === document.fileSizeBytes;
    result.status = result.hashMatches && result.byteCountMatches ? "verified" : "mismatch";
    if (result.status === "mismatch") throw new Error("Managed bytes differ from manifest or Vault record.");
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
  }
  results.push(result);
}

const report = {
  contract: "axi-vault-integrity-verification/1",
  generatedAt: new Date().toISOString(),
  ownerId: manifest.ownerId,
  manifestPath,
  declaredFileCount: manifest.declaredFileCount,
  verifiedCount: results.filter(result => result.status === "verified").length,
  mismatchCount: results.filter(result => result.status === "mismatch").length,
  failedCount: results.filter(result => result.status === "failed").length,
  recordOwnerMismatchCount: results.filter(result => !result.recordOwnerMatches).length,
  managedObjectAuthorizationFailureCount: results.filter(result => !result.managedObjectAuthorized).length,
  evidenceBoundary: "This check verifies current owner-scoped managed-object availability, byte count, and SHA-256 identity against the prior reconciliation manifest. It does not validate document claims or promote any document to engineering, legal, safety, qualification, or release evidence.",
  results,
};
await fs.writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ verifiedCount: report.verifiedCount, mismatchCount: report.mismatchCount, failedCount: report.failedCount, recordOwnerMismatchCount: report.recordOwnerMismatchCount, managedObjectAuthorizationFailureCount: report.managedObjectAuthorizationFailureCount, outputPath }, null, 2));
if (report.verifiedCount !== 186 || report.mismatchCount !== 0 || report.failedCount !== 0 || report.recordOwnerMismatchCount !== 0 || report.managedObjectAuthorizationFailureCount !== 0) process.exitCode = 2;
