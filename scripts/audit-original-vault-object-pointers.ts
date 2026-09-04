import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const sourcePath = path.resolve(process.env.ORIGINAL_NEON_CONTENT_DIR ?? "/home/ubuntu/axi-original-neon-preservation/content-export", "vault_documents.sql");
const expectedSha256 = "acd4004b0440263edb651716ec6e85bb393562fb94442d5ff17b183df6d496fc";
const receiptPath = path.resolve(import.meta.dirname, "../docs/original-restoration/ORIGINAL_VAULT_OBJECT_AUDIT_2026-09-03.json");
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

function parsePointers() {
  const source = fs.readFileSync(sourcePath, "utf8");
  const sha256 = createHash("sha256").update(source).digest("hex");
  if (sha256 !== expectedSha256) throw new Error("vault_documents checksum mismatch.");
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith("COPY public.vault_documents "));
  if (start < 0) throw new Error("vault_documents COPY header not found.");
  const pointers: Array<{ storageUrl: string | null; hasStorageKey: boolean }> = [];
  for (const line of lines.slice(start + 1)) {
    if (line === "\\.") break;
    if (!line) continue;
    const fields = line.split("\t").map(decodeCopyField);
    if (fields.length !== columns.length) throw new Error("vault_documents field count mismatch.");
    const row = Object.fromEntries(columns.map((column, index) => [column, fields[index] ?? null])) as Record<(typeof columns)[number], string | null>;
    pointers.push({ storageUrl: row.storageUrl, hasStorageKey: Boolean(row.storageKey) });
  }
  if (pointers.length !== 9) throw new Error(`Expected 9 Vault records, found ${pointers.length}.`);
  return { pointers, sha256 };
}

async function inspectUrl(storageUrl: string) {
  if (storageUrl.startsWith("/")) return { outcome: "relative_pointer", host: "relative" };
  let url: URL;
  try { url = new URL(storageUrl); } catch { return { outcome: "invalid_pointer", host: "invalid" }; }
  if (!["http:", "https:"].includes(url.protocol)) return { outcome: "unsupported_protocol", host: url.protocol };
  try {
    let response = await fetch(url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(10_000) });
    if (response.status === 405) {
      response = await fetch(url, { method: "GET", headers: { Range: "bytes=0-0" }, redirect: "follow", signal: AbortSignal.timeout(10_000) });
      await response.body?.cancel();
    }
    const outcome = response.status >= 200 && response.status < 400
      ? "reachable"
      : [401, 403].includes(response.status)
        ? "authorization_required"
        : [404, 410].includes(response.status)
          ? "missing"
          : `http_${response.status}`;
    return { outcome, host: url.hostname };
  } catch (error) {
    return { outcome: error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network_error", host: url.hostname };
  }
}

async function main() {
  const { pointers, sha256 } = parsePointers();
  const results = await Promise.all(pointers.map(pointer => pointer.storageUrl ? inspectUrl(pointer.storageUrl) : Promise.resolve({ outcome: "no_url", host: "none" })));
  const outcomeCounts = Object.fromEntries([...new Set(results.map(result => result.outcome))].sort().map(outcome => [outcome, results.filter(result => result.outcome === outcome).length]));
  const hostCounts = Object.fromEntries([...new Set(results.map(result => result.host))].sort().map(host => [host, results.filter(result => result.host === host).length]));
  const receipt = {
    auditDate: "2026-09-03",
    source: "protected local COPY export from the preserved historical Neon database",
    sourceSha256: sha256,
    vaultRecords: pointers.length,
    recordsWithStorageUrl: pointers.filter(pointer => Boolean(pointer.storageUrl)).length,
    recordsWithStorageKey: pointers.filter(pointer => pointer.hasStorageKey).length,
    outcomeCounts,
    hostCounts,
    disclosureBoundary: "Aggregate host and status counts only; no filenames, URL paths, storage keys, object bytes, nested metadata, credentials, or signed query parameters are written.",
  };
  fs.writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { mode: 0o600 });
  process.stdout.write(`${JSON.stringify(receipt, null, 2)}\n`);
}

main().catch(error => { console.error(error instanceof Error ? error.message : "Vault object audit failed."); process.exit(1); });
