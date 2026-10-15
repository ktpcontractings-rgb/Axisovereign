import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";
import { and, eq, inArray } from "drizzle-orm";
import { historicalImportRecords, users } from "../drizzle/schema";
import { getDb } from "../server/db";
import { ENV } from "../server/_core/env";

const ARCHIVE_PATH = "/home/ubuntu/exports/axi-butterfly-archimedes.zip";
const ARCHIVE_NAME = "axi-butterfly-archimedes.zip";
const BATCH_ID = "axi-butterfly-archimedes-20261014-staging-v1";
const RECEIPT_PATH = path.resolve(import.meta.dirname, "../docs/original-restoration/HISTORICAL_STAGING_IMPORT_RECEIPT_2026-10-14.json");
const REPORT_PATH = "/home/ubuntu/exports/historical-staging-import-2026-10-14.md";
const SENSITIVE_KEY = /(token|secret|password|api[_.-]?key|authorization|credential|private[_.-]?key|access[_.-]?key|storage(key|url))/i;

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
type StagingInsert = typeof historicalImportRecords.$inferInsert;

function sha256(value: string | Buffer) {
  return createHash("sha256").update(value).digest("hex");
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, stable(item)]));
  }
  return value;
}

function sanitize(value: unknown): JsonValue {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : sanitize(item)]));
  }
  if (typeof value === "bigint") return value.toString();
  if (value === undefined) return null;
  return value as JsonValue;
}

function parseDate(value: unknown) {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

function rowId(value: unknown) {
  return value === null || value === undefined ? null : String(value);
}

function sourceKey(table: string, id: string | null) {
  return `${BATCH_ID}:${table}:${id ?? "__table_metadata__"}`;
}

function makeRecord(input: {
  ownerId: number;
  archiveSha256: string;
  sourceTable: string;
  sourceRowId: string | null;
  evidenceKind: string;
  destinationTable: string | null;
  importStatus: string;
  recordData: JsonValue;
  redactionStatus: string;
  sourceCreatedAt: Date | null;
  sourceRef: string;
}): StagingInsert {
  const dataHash = sha256(JSON.stringify(stable(input.recordData)));
  return {
    batchId: BATCH_ID,
    ownerId: input.ownerId,
    sourceArchive: ARCHIVE_NAME,
    sourceArchiveSha256: input.archiveSha256,
    sourceTable: input.sourceTable,
    sourceRowId: input.sourceRowId,
    sourceKey: sourceKey(input.sourceTable, input.sourceRowId),
    evidenceKind: input.evidenceKind,
    destinationTable: input.destinationTable,
    importStatus: input.importStatus,
    recordHash: dataHash,
    recordData: input.recordData,
    redactionStatus: input.redactionStatus,
    sourceCreatedAt: input.sourceCreatedAt,
    sourceRef: input.sourceRef,
  };
}

async function readJson(zip: JSZip, member: string): Promise<any> {
  const file = zip.file(member);
  if (!file) throw new Error(`Missing archive member: ${member}`);
  return JSON.parse(await file.async("string"));
}

async function main() {
  const archiveBytes = await readFile(ARCHIVE_PATH);
  const archiveSha256 = sha256(archiveBytes);
  const zip = await JSZip.loadAsync(archiveBytes);
  const chain = (await readJson(zip, "axi-butterfly-archimedes/research_chain_of_custody.json"))[0]?.export;
  const forensicRoot = (await readJson(zip, "axi-butterfly-archimedes/forensic_log.json"))[0];
  if (!chain || !Array.isArray(chain.user_files) || !Array.isArray(forensicRoot?.rows)) throw new Error("Expected recovered row-bearing exports were not found.");
  if (chain.user_files.length !== 74) throw new Error(`Expected 74 user_files rows, found ${chain.user_files.length}.`);
  if (forensicRoot.rows.length !== 2001) throw new Error(`Expected 2001 forensic_log rows, found ${forensicRoot.rows.length}.`);

  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");
  const owner = (await db.select({ id: users.id }).from(users).where(eq(users.openId, ENV.ownerOpenId)).limit(1))[0]
    ?? (await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1))[0];
  if (!owner) throw new Error("Owner account unavailable.");

  const records: StagingInsert[] = [];
  for (const row of chain.user_files) {
    const sourceId = rowId(row.id);
    const clean = sanitize({
      id: row.id,
      userId: row.userId,
      fileName: row.fileName,
      fileType: row.fileType,
      fileSizeBytes: row.fileSizeBytes,
      sha256Hash: row.sha256Hash,
      title: row.title,
      category: row.category,
      description: row.description,
      sharedWithTeam: row.sharedWithTeam,
      metadata: row.metadata,
      createdAt: row.createdAt,
    });
    records.push(makeRecord({
      ownerId: owner.id,
      archiveSha256,
      sourceTable: "user_files",
      sourceRowId: sourceId,
      evidenceKind: "historical_row_export",
      destinationTable: "vault_documents",
      importStatus: "staged_not_promoted",
      recordData: clean,
      redactionStatus: "storage_locators_redacted",
      sourceCreatedAt: parseDate(row.createdAt),
      sourceRef: `backup://${ARCHIVE_NAME}/user_files#id=${sourceId}`,
    }));
  }

  for (const row of forensicRoot.rows) {
    const sourceId = rowId(row.id);
    const clean = sanitize({
      id: row.id,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      sha256Hash: row.sha256Hash,
      previousHash: row.previousHash,
      agentId: row.agentId,
      performedBy: row.performedBy,
      details: row.details,
      createdAt: row.createdAt,
    });
    records.push(makeRecord({
      ownerId: owner.id,
      archiveSha256,
      sourceTable: "forensic_log",
      sourceRowId: sourceId,
      evidenceKind: "historical_row_export",
      destinationTable: "forensic_events",
      importStatus: "staged_not_promoted",
      recordData: clean,
      redactionStatus: "sensitive_detail_fields_redacted",
      sourceCreatedAt: parseDate(row.createdAt),
      sourceRef: `backup://${ARCHIVE_NAME}/forensic_log#id=${sourceId}`,
    }));
  }

  const metadataOnly: Array<[string, number, string | null, string]> = [
    ["invited_users", 3, null, "No row-body export was present; backup metadata reports three rows."],
    ["external_api_keys", 1, null, "No row-body export was present; credential material is intentionally not reconstructed or activated."],
    ["external_api_audit_log", 12, null, "No row-body export was present; backup metadata reports twelve rows."],
    ["incomplete_messages", 30, null, "No row-body export was present; backup metadata reports thirty rows."],
  ];
  for (const [sourceTable, rowCount, destinationTable, note] of metadataOnly) {
    records.push(makeRecord({
      ownerId: owner.id,
      archiveSha256,
      sourceTable,
      sourceRowId: null,
      evidenceKind: "backup_row_count_metadata",
      destinationTable,
      importStatus: "staged_metadata_only",
      recordData: sanitize({ sourceTable, estimatedRows: rowCount, rowBodiesAvailable: false, note }),
      redactionStatus: sourceTable === "external_api_keys" ? "credential_material_withheld" : "not_applicable",
      sourceCreatedAt: null,
      sourceRef: `backup://${ARCHIVE_NAME}/table-inventory/${sourceTable}`,
    }));
  }

  const existing = await db.select({ sourceKey: historicalImportRecords.sourceKey }).from(historicalImportRecords).where(inArray(historicalImportRecords.sourceKey, records.map(row => row.sourceKey)));
  const existingKeys = new Set(existing.map(row => row.sourceKey));
  const pending = records.filter(row => !existingKeys.has(row.sourceKey));
  for (let offset = 0; offset < pending.length; offset += 100) {
    await db.insert(historicalImportRecords).values(pending.slice(offset, offset + 100));
  }

  const importedRows = await db.select({ sourceTable: historicalImportRecords.sourceTable, importStatus: historicalImportRecords.importStatus }).from(historicalImportRecords).where(eq(historicalImportRecords.batchId, BATCH_ID));
  const byTable: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  for (const row of importedRows) {
    byTable[row.sourceTable] = (byTable[row.sourceTable] ?? 0) + 1;
    byStatus[row.importStatus] = (byStatus[row.importStatus] ?? 0) + 1;
  }
  const receipt = {
    batchId: BATCH_ID,
    archive: ARCHIVE_NAME,
    archiveSha256,
    ownerId: owner.id,
    sourceRowsStaged: records.length,
    rowsInsertedThisRun: pending.length,
    rowsAlreadyStaged: records.length - pending.length,
    rowsBySourceTable: byTable,
    rowsByImportStatus: byStatus,
    existingImportsPreserved: {
      historicalAgentMemory: "unchanged; agent_documents, agent_knowledge_entries, and agent_learning_sources were already imported",
      historicalTruthTaxLedger: "unchanged; 502 source rows already imported",
    },
    mappings: {
      user_files: { stagingDestination: "historical_import_records", proposedCurrentTable: "vault_documents", promotion: "not performed; storage locators and object bytes are unavailable" },
      forensic_log: { stagingDestination: "historical_import_records", proposedCurrentTable: "forensic_events", promotion: "not performed; schema and ownership require review" },
      invited_users: { stagingDestination: "historical_import_records", promotion: "metadata-only" },
      external_api_keys: { stagingDestination: "historical_import_records", promotion: "metadata-only; credential material withheld" },
      external_api_audit_log: { stagingDestination: "historical_import_records", promotion: "metadata-only" },
      incomplete_messages: { stagingDestination: "historical_import_records", promotion: "metadata-only" },
    },
    boundaries: [
      "Historical evidence is owner-scoped and append-only.",
      "Sensitive keys, tokens, credentials, storage locators, and nested sensitive detail fields were redacted.",
      "No historical record was promoted to active operational, legal, engineering, licensing, or release status.",
      "No object bytes were reconstructed or made downloadable.",
    ],
  };
  await writeFile(RECEIPT_PATH, `${JSON.stringify(receipt, null, 2)}\n`, { mode: 0o600 });
  const report = `# Historical Staging Import — 2026-10-14\n\n- **Batch:** \`${BATCH_ID}\`\n- **Archive:** \`${ARCHIVE_NAME}\`\n- **Archive SHA-256:** \`${archiveSha256}\`\n- **Owner scope:** current owner account ID \`${owner.id}\`\n- **Rows staged:** ${records.length}\n- **Inserted this run:** ${pending.length}\n- **Already staged:** ${records.length - pending.length}\n\n## Staged row counts\n\n| Source table | Rows | Status | Current destination decision |\n|---|---:|---|---|\n| \`user_files\` | ${byTable.user_files ?? 0} | historical row export | Staged only; no Vault promotion because bytes/locators are not authorized |\n| \`forensic_log\` | ${byTable.forensic_log ?? 0} | historical row export | Staged only; no direct forensic-event promotion |\n| \`invited_users\` | ${byTable.invited_users ?? 0} | row-count metadata | Metadata only |\n| \`external_api_keys\` | ${byTable.external_api_keys ?? 0} | row-count metadata | Credential material withheld |\n| \`external_api_audit_log\` | ${byTable.external_api_audit_log ?? 0} | row-count metadata | Metadata only |\n| \`incomplete_messages\` | ${byTable.incomplete_messages ?? 0} | row-count metadata | Metadata only |\n\n## Safety boundary\n\nThis migration created staging records in \`historical_import_records\`. It did not duplicate the existing agent-memory or Truth Tax imports, did not expose raw bytes, did not activate credentials, and did not promote historical records into current operational tables. Sensitive nested fields and storage locators were recursively redacted before insertion.\n\nThe staging table is append-only and source-key idempotent. A later promotion requires a separate owner-scoped review of each destination mapping.\n`;
  await writeFile(REPORT_PATH, report, { mode: 0o600 });
  console.log(JSON.stringify({ receipt: RECEIPT_PATH, report: REPORT_PATH, ...receipt }, null, 2));
}

void main().catch(error => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 1;
});
