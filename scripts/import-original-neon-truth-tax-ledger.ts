import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { agents, historicalTruthTaxLedger, users } from "../drizzle/schema";
import { ENV } from "../server/_core/env";
import { getDb } from "../server/db";

const sourcePath = path.resolve(process.env.ORIGINAL_NEON_CONTENT_DIR ?? "/home/ubuntu/axi-original-neon-preservation/content-export", "truth_tax_ledger.sql");
const sourceRef = "neon://weathered-snow-97238238/br-soft-sky-aip9iiob/neondb/public";
const expectedSha256 = "77e27df30b10fa4a29dd619a12d76ed3debf0bf4da103b46f550ea3230cd3cfa";
const receiptPath = path.resolve(import.meta.dirname, "../docs/original-restoration/ORIGINAL_TRUTH_TAX_NEON_IMPORT_RECEIPT_2026-09-03.json");
const columns = ["id", "eventType", "agentId", "userId", "amount", "cumulativeTotal", "sha256Proof", "metadata", "createdAt"] as const;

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
  if (sha256 !== expectedSha256) throw new Error("truth_tax_ledger checksum mismatch.");
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith("COPY public.truth_tax_ledger "));
  if (start < 0) throw new Error("truth_tax_ledger COPY header not found.");
  const records: Array<Record<(typeof columns)[number], string | null>> = [];
  for (const line of lines.slice(start + 1)) {
    if (line === "\\.") break;
    if (!line) continue;
    const fields = line.split("\t").map(decodeCopyField);
    if (fields.length !== columns.length) throw new Error("truth_tax_ledger field count mismatch.");
    records.push(Object.fromEntries(columns.map((column, index) => [column, fields[index] ?? null])) as Record<(typeof columns)[number], string | null>);
  }
  if (records.length !== 502) throw new Error(`Expected 502 Truth Tax records, found ${records.length}.`);
  return { records, sha256 };
}

function requiredInt(value: string | null, label: string) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new Error(`Invalid ${label}.`);
  return parsed;
}

function requiredDate(value: string | null, label: string) {
  const parsed = value ? new Date(value) : new Date(Number.NaN);
  if (Number.isNaN(parsed.getTime())) throw new Error(`Invalid ${label}.`);
  return parsed;
}

function parseMetadata(value: string | null) {
  if (!value) return null;
  return JSON.parse(value) as unknown;
}

async function main() {
  const { records, sha256 } = parseRecords();
  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");
  const owner = (await db.select({ id: users.id }).from(users).where(eq(users.openId, ENV.ownerOpenId)).limit(1))[0]
    ?? (await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1))[0];
  if (!owner) throw new Error("Owner account unavailable.");
  const restoredAgents = await db.select({ id: agents.id, originalAgentId: agents.originalAgentId }).from(agents);
  const agentMap = new Map(restoredAgents.filter(agent => agent.originalAgentId !== null).map(agent => [agent.originalAgentId!, agent.id]));
  const existingIds = new Set((await db.select({ originalLedgerId: historicalTruthTaxLedger.originalLedgerId }).from(historicalTruthTaxLedger)).map(row => row.originalLedgerId));
  let inserted = 0;
  const eventTypeCounts: Record<string, number> = {};
  for (const record of records) {
    const originalLedgerId = requiredInt(record.id, "original ledger id");
    if (!record.eventType || !record.sha256Proof) throw new Error(`Incomplete Truth Tax ledger record ${originalLedgerId}.`);
    eventTypeCounts[record.eventType] = (eventTypeCounts[record.eventType] ?? 0) + 1;
    if (existingIds.has(originalLedgerId)) continue;
    const parsedAgentId = record.agentId === null ? null : requiredInt(record.agentId, `ledger ${originalLedgerId} agent`);
    const originalAgentId = parsedAgentId === null || parsedAgentId === 0 ? null : parsedAgentId;
    const agentId = originalAgentId === null ? null : agentMap.get(originalAgentId) ?? null;
    if (originalAgentId !== null && agentId === null) throw new Error(`Missing local agent mapping for historical ledger agent ${originalAgentId}.`);
    await db.insert(historicalTruthTaxLedger).values({
      originalLedgerId,
      originalAgentId,
      agentId,
      originalUserId: record.userId === null ? null : requiredInt(record.userId, `ledger ${originalLedgerId} user`),
      userId: owner.id,
      eventType: record.eventType,
      amount: record.amount,
      cumulativeTotal: record.cumulativeTotal,
      sha256Proof: record.sha256Proof,
      metadata: parseMetadata(record.metadata),
      sourceRef: `${sourceRef}.truth_tax_ledger#id=${originalLedgerId}`,
      createdAt: requiredDate(record.createdAt, `ledger ${originalLedgerId} createdAt`),
    });
    inserted += 1;
  }
  const imported = await db.select({ originalLedgerId: historicalTruthTaxLedger.originalLedgerId }).from(historicalTruthTaxLedger);
  const receipt = {
    source: sourceRef,
    sourceSha256: sha256,
    sourceRows: records.length,
    rowsInserted: inserted,
    verifiedImportedRows: imported.length,
    eventTypeCounts,
    ownerMapping: { historicalUserId: 1, currentOwnerUserId: owner.id },
    interpretationBoundary: "These are historical production verification-ledger records. They are not the owner-described LiDAR infrastructure-monitoring Truth Tax business model, and they do not independently verify technical, financial, commercial, legal, or performance claims.",
    browserBoundary: "Only original record ID, event type, mapped agent name, proof hash, and timestamp are exposed. Amounts, cumulative values, nested metadata, provenance paths, and original user or agent IDs remain server-side.",
  };
  fs.writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { mode: 0o600 });
  process.stdout.write(`${JSON.stringify(receipt, null, 2)}\n`);
}

main().then(() => process.exit(0)).catch(error => { console.error(error instanceof Error ? error.message : "Original Truth Tax ledger import failed."); process.exit(1); });
