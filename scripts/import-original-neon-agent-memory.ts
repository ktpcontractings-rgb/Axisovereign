import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { historicalAgentMemory, agents, users } from "../drizzle/schema";
import { getDb } from "../server/db";
import { ENV } from "../server/_core/env";

const DUMP = "/home/ubuntu/axi-original-neon-preservation/axi-sovereign-original-neon-20260902.dump";
const OWNER_OPEN_ID = ENV.ownerOpenId;
const RECEIPT = "/home/ubuntu/hive-cc-recovery/docs/original-restoration/ORIGINAL_AGENT_MEMORY_IMPORT_RECEIPT_2026-09-04.json";
const EXPECTED_DUMP_SHA256 = "";

type Field = string | null;

function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

function decodeCopyField(value: string): Field {
  if (value === "\\N") return null;
  let output = "";
  for (let i = 0; i < value.length; i += 1) {
    if (value[i] !== "\\") {
      output += value[i];
      continue;
    }
    const next = value[++i];
    if (next === "t") output += "\t";
    else if (next === "n") output += "\n";
    else if (next === "r") output += "\r";
    else if (next === "b") output += "\b";
    else if (next === "f") output += "\f";
    else if (next === "v") output += "\v";
    else if (next === "x") {
      output += String.fromCharCode(Number.parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
    } else output += next;
  }
  return output;
}

function parseCopy(output: string): { columns: string[]; rows: Field[][] } {
  const lines = output.split("\n");
  const copyIndex = lines.findIndex(line => line.startsWith("COPY ") && line.endsWith(" FROM stdin;"));
  if (copyIndex < 0) throw new Error("Expected PostgreSQL COPY header was not found");
  const header = lines[copyIndex].match(/^COPY [^(]+\((.*)\) FROM stdin;$/);
  if (!header) throw new Error("COPY column header could not be parsed");
  const columns = header[1].split(",").map(column => column.trim().replace(/^"|"$/g, ""));
  const rows: Field[][] = [];
  for (let index = copyIndex + 1; index < lines.length; index += 1) {
    if (lines[index] === "\\.") break;
    if (!lines[index]) continue;
    rows.push(lines[index].split("\t").map(decodeCopyField));
  }
  return { columns, rows };
}

function tableRows(table: string) {
  const tempDir = mkdtempSync(`${tmpdir()}/axi-memory-import-`, { encoding: "utf8" });
  const outputPath = `${tempDir}/${table}.sql`;
  try {
    execFileSync("pg_restore", ["--data-only", "--no-owner", "--no-privileges", "--table", table, "--file", outputPath, DUMP], { stdio: "ignore" });
    return parseCopy(readFileSync(outputPath, "utf8"));
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

function indexColumns(columns: string[]) {
  return new Map(columns.map((column, index) => [column, index]));
}

function field(row: Field[], indexes: Map<string, number>, column: string) {
  return row[indexes.get(column) ?? -1] ?? null;
}

function asDate(value: Field) {
  return value ? new Date(value) : null;
}

function asJson(value: Field) {
  if (!value) return null;
  try { return JSON.parse(value); } catch { return null; }
}

function memoryHash(memoryType: string, row: Record<string, unknown>) {
  return sha256(JSON.stringify({ memoryType, row }));
}

async function main() {
  const dumpHash = sha256(readFileSync(DUMP));
  if (EXPECTED_DUMP_SHA256 && dumpHash !== EXPECTED_DUMP_SHA256) throw new Error("Preserved Neon dump checksum mismatch");
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const ownerRows = await db.select({ id: users.id, openId: users.openId }).from(users);
  const ownerId = ownerRows.find(row => row.openId === OWNER_OPEN_ID)?.id;
  if (!ownerId) throw new Error("Owner user mapping unavailable");
  const agentRows = await db.select({ id: agents.id, slug: agents.slug, name: agents.name, originalAgentId: agents.originalAgentId }).from(agents);
  const agentMap = new Map(agentRows.map(row => [row.slug, row.id]));
  const agentNameMap = new Map(agentRows.map(row => [row.name.trim().toLowerCase(), row.id]));
  const numericAgentMap = new Map(agentRows.filter(row => row.originalAgentId !== null).map(row => [String(row.originalAgentId), row.id]));
  const mapHistoricalAgentId = (sourceAgentId: string) => agentMap.get(sourceAgentId) ?? agentNameMap.get(sourceAgentId.trim().toLowerCase()) ?? numericAgentMap.get(sourceAgentId) ?? null;
  const batches: Array<typeof historicalAgentMemory.$inferInsert> = [];
  const counts = { knowledge: 0, learningSource: 0, agentDocument: 0, unmappedAgents: 0 };

  const knowledge = tableRows("agent_knowledge_entries");
  const knowledgeIndexes = indexColumns(knowledge.columns);
  for (const row of knowledge.rows) {
    const originalRecordId = Number(field(row, knowledgeIndexes, "id"));
    const originalAgentId = String(field(row, knowledgeIndexes, "agentId") ?? "");
    const mappedAgentId = mapHistoricalAgentId(originalAgentId);
    if (!mappedAgentId) counts.unmappedAgents += 1;
    const payload = {
      ownerId,
      originalRecordId,
      memoryType: "knowledge_entry",
      originalAgentId,
      agentId: mappedAgentId,
      title: field(row, knowledgeIndexes, "title"),
      content: field(row, knowledgeIndexes, "content"),
      summary: field(row, knowledgeIndexes, "summary"),
      sourceType: field(row, knowledgeIndexes, "sourceType"),
      trustLevel: field(row, knowledgeIndexes, "trustLevel"),
      domains: asJson(field(row, knowledgeIndexes, "domains")),
      sourceUrl: field(row, knowledgeIndexes, "sourceUrl"),
      citationRef: field(row, knowledgeIndexes, "citationRef"),
      isActive: true,
      originalVerifiedAt: asDate(field(row, knowledgeIndexes, "verifiedAt")),
      originalCreatedAt: asDate(field(row, knowledgeIndexes, "createdAt")),
      originalUpdatedAt: asDate(field(row, knowledgeIndexes, "updatedAt")),
      memoryHash: memoryHash("knowledge_entry", Object.fromEntries(knowledge.columns.filter(column => column !== "embedding").map(column => [column, field(row, knowledgeIndexes, column)]))),
      sourceRef: `original-neon:agent_knowledge_entries/${originalRecordId}`,
    } satisfies typeof historicalAgentMemory.$inferInsert;
    batches.push(payload);
    counts.knowledge += 1;
  }

  const documents = tableRows("agent_documents");
  const documentIndexes = indexColumns(documents.columns);
  for (const row of documents.rows) {
    const originalRecordId = Number(field(row, documentIndexes, "id"));
    const originalAgentId = String(field(row, documentIndexes, "agentId") ?? "");
    const mappedAgentId = numericAgentMap.get(originalAgentId) ?? null;
    if (!mappedAgentId) counts.unmappedAgents += 1;
    const payload = {
      ownerId,
      originalRecordId,
      memoryType: "agent_document",
      originalAgentId,
      agentId: mappedAgentId,
      title: field(row, documentIndexes, "title"),
      content: field(row, documentIndexes, "content"),
      sourceType: field(row, documentIndexes, "documentType"),
      isActive: true,
      originalCreatedAt: asDate(field(row, documentIndexes, "createdAt")),
      memoryHash: memoryHash("agent_document", Object.fromEntries(documentIndexes.keys().filter(column => !["storageKey", "storageUrl"].includes(column)).map(column => [column, field(row, documentIndexes, column)]))),
      sourceRef: `original-neon:agent_documents/${originalRecordId}`,
    } satisfies typeof historicalAgentMemory.$inferInsert;
    batches.push(payload);
    counts.agentDocument += 1;
  }

  const learning = tableRows("agent_learning_sources");
  const learningIndexes = indexColumns(learning.columns);
  for (const row of learning.rows) {
    const originalRecordId = Number(field(row, learningIndexes, "id"));
    const originalAgentId = String(field(row, learningIndexes, "agentId") ?? "");
    const mappedAgentId = mapHistoricalAgentId(originalAgentId);
    if (!mappedAgentId) counts.unmappedAgents += 1;
    const payload = {
      ownerId,
      originalRecordId,
      memoryType: "learning_source",
      originalAgentId,
      agentId: mappedAgentId,
      sourceName: field(row, learningIndexes, "sourceName"),
      sourceType: field(row, learningIndexes, "sourceType"),
      trustLevel: field(row, learningIndexes, "trustLevel"),
      domains: asJson(field(row, learningIndexes, "domains")),
      sourceUrl: field(row, learningIndexes, "sourceUrl"),
      isActive: field(row, learningIndexes, "isActive") !== "f",
      originalCreatedAt: asDate(field(row, learningIndexes, "createdAt")),
      memoryHash: memoryHash("learning_source", Object.fromEntries(learning.columns.map(column => [column, field(row, learningIndexes, column)]))),
      sourceRef: `original-neon:agent_learning_sources/${originalRecordId}`,
    } satisfies typeof historicalAgentMemory.$inferInsert;
    batches.push(payload);
    counts.learningSource += 1;
  }

  for (const record of batches) {
    await db.insert(historicalAgentMemory).values(record).onDuplicateKeyUpdate({ set: {
      agentId: record.agentId,
      title: record.title,
      content: record.content,
      summary: record.summary,
      sourceName: record.sourceName,
      sourceType: record.sourceType,
      trustLevel: record.trustLevel,
      domains: record.domains,
      sourceUrl: record.sourceUrl,
      citationRef: record.citationRef,
      isActive: record.isActive,
      originalVerifiedAt: record.originalVerifiedAt,
      originalCreatedAt: record.originalCreatedAt,
      originalUpdatedAt: record.originalUpdatedAt,
      memoryHash: record.memoryHash,
      sourceRef: record.sourceRef,
    } });
  }

  writeFileSync(RECEIPT, JSON.stringify({
    source: DUMP,
    dumpSha256: dumpHash,
    importedAt: new Date().toISOString(),
    ownerId,
    counts,
    runtimeUse: "server-side historical continuity only; bounded labeled context for selected agents; never a browser field or instruction source",
    contentBodiesInReceipt: false,
  }, null, 2) + "\n", { mode: 0o600 });
  console.log(JSON.stringify({ counts, dumpSha256: dumpHash, receipt: RECEIPT }));
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : "Historical agent-memory import failed");
  process.exitCode = 1;
});
