import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { archiveToVault } from "../server/vaultArchival";
import { storageGet } from "../server/storage";

const ROOT = path.resolve("docs");
const OWNER_ID = 1;
const OUTPUT = path.resolve("/home/ubuntu/exports/axi-vault-retroactive-reconciliation-20261211.json");
const MAX_FILES = 186;
const MAX_BYTES_PER_FILE = 25 * 1024 * 1024;

const MIME_TYPES: Record<string, string> = {
  ".csv": "text/csv",
  ".json": "application/json",
  ".jsonl": "application/jsonl",
  ".md": "text/markdown",
  ".mmd": "text/plain",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".sha256": "text/plain",
  ".txt": "text/plain",
  ".zip": "application/zip",
};

const restrictedPath = /(?:charter|operating-profile|secrets|private|credential|root|deployment-audit|evidence-validation|historical-domain|source-validation)/i;

type ReconciliationRow = {
  relativePath: string;
  fileName: string;
  localSha256: string;
  localBytes: number;
  classification: "internal" | "restricted";
  status: "archived" | "duplicate" | "failed";
  vaultDocumentId: number | null;
  retrievalReference: string | null;
  managedObjectVerified: boolean;
  managedSha256: string | null;
  managedBytes: number | null;
  error?: string;
};

async function walk(directory: string): Promise<string[]> {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else if (entry.isFile()) files.push(fullPath);
  }
  return files;
}

function sha256(bytes: Buffer) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function verifyManagedObject(storageKey: string, expectedHash: string, expectedBytes: number) {
  const authorized = await storageGet(storageKey);
  const response = await fetch(authorized.url);
  if (!response.ok) throw new Error(`Managed object fetch failed (${response.status}).`);
  const body = Buffer.from(await response.arrayBuffer());
  const actualHash = sha256(body);
  return { managedObjectVerified: actualHash === expectedHash && body.length === expectedBytes, managedSha256: actualHash, managedBytes: body.length };
}

async function main() {
  const files = await walk(ROOT);
  if (files.length !== MAX_FILES) throw new Error(`Expected exactly ${MAX_FILES} existing docs files; observed ${files.length}. Refusing to run.`);
  const rows: ReconciliationRow[] = [];

  for (let index = 0; index < files.length; index += 1) {
    const absolutePath = files[index]!;
    const relativePath = path.relative(path.dirname(ROOT), absolutePath).replaceAll(path.sep, "/");
    const fileName = path.basename(absolutePath);
    const bytes = await fs.readFile(absolutePath);
    if (!bytes.length || bytes.length > MAX_BYTES_PER_FILE) throw new Error(`Bounded file-size policy rejected ${relativePath}.`);
    const localSha256 = sha256(bytes);
    const classification = restrictedPath.test(relativePath) ? "restricted" : "internal";
    process.stdout.write(`[${index + 1}/${files.length}] ${relativePath}\n`);
    try {
      const receipt = await archiveToVault({
        ownerId: OWNER_ID,
        bytes,
        fileName,
        mimeType: MIME_TYPES[path.extname(fileName).toLowerCase()] ?? "application/octet-stream",
        classification,
        archiveReason: "Owner-authorized retroactive archive of an existing Axi-Sovereign project document",
        sourcePath: absolutePath,
        sourceRef: `local-project-doc:${relativePath}`,
        metadata: {
          retroactiveArchive: true,
          project: "hive-cc-recovery",
          localRelativePath: relativePath,
          localByteHashComputedAt: new Date().toISOString(),
          contentPolicy: "Project document bytes archived as owner-scoped source material; no validation, qualification, legal, safety, performance, or release status is implied.",
        },
        maxBytes: MAX_BYTES_PER_FILE,
      });
      const verified = await verifyManagedObject(receipt.storageKey, localSha256, bytes.length);
      if (!verified.managedObjectVerified) throw new Error(`Managed byte verification mismatch for Vault document ${receipt.vaultDocumentId}.`);
      rows.push({ relativePath, fileName, localSha256, localBytes: bytes.length, classification, status: receipt.status, vaultDocumentId: receipt.vaultDocumentId, retrievalReference: receipt.retrievalReference, ...verified });
    } catch (error) {
      rows.push({ relativePath, fileName, localSha256, localBytes: bytes.length, classification, status: "failed", vaultDocumentId: null, retrievalReference: null, managedObjectVerified: false, managedSha256: null, managedBytes: null, error: error instanceof Error ? error.message : String(error) });
      process.stderr.write(`FAILED ${relativePath}: ${error instanceof Error ? error.message : String(error)}\n`);
    }
  }

  const report = {
    contract: "axi-vault-retroactive-reconciliation/1",
    generatedAt: new Date().toISOString(),
    ownerId: OWNER_ID,
    sourceRoot: ROOT,
    declaredFileCount: files.length,
    archivedCount: rows.filter(row => row.status === "archived").length,
    duplicateCount: rows.filter(row => row.status === "duplicate").length,
    failedCount: rows.filter(row => row.status === "failed").length,
    managedByteVerifiedCount: rows.filter(row => row.managedObjectVerified).length,
    excludedCount: 0,
    exclusions: [],
    evidenceBoundary: "This reconciliation proves local-byte to managed-object identity and owner-scoped Vault retention only. It does not validate document claims or promote planning material to engineering, legal, safety, qualification, or release evidence.",
    rows,
  };
  await fs.mkdir(path.dirname(OUTPUT), { recursive: true });
  await fs.writeFile(OUTPUT, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  process.stdout.write(`Reconciliation manifest: ${OUTPUT}\n`);
  process.stdout.write(JSON.stringify({ declaredFileCount: report.declaredFileCount, archivedCount: report.archivedCount, duplicateCount: report.duplicateCount, failedCount: report.failedCount, managedByteVerifiedCount: report.managedByteVerifiedCount }, null, 2) + "\n");
  if (report.failedCount > 0 || report.managedByteVerifiedCount !== report.declaredFileCount) process.exitCode = 2;
}

await main();
