import JSZip from "jszip";
import { createHash } from "node:crypto";
import { and, asc, eq, gte, lte, like, ne, or } from "drizzle-orm";
import { vaultArchiveEntries, vaultDocuments } from "../drizzle/schema";
import { getDb } from "./db";
import { storageGet } from "./storage";

const MAX_ARCHIVE_BYTES = 25 * 1024 * 1024;
const MAX_INDEXED_ENTRIES = 20_000;
const MAX_MESSAGE_CHARS = 20_000;

export type VaultArchiveSearchInput = {
  ownerId: number;
  vaultDocumentId?: number;
  keyword?: string;
  from?: Date;
  to?: Date;
  limit?: number;
};

function archiveChannelName(path: string) {
  const parts = path.split("/").filter(Boolean);
  const file = parts.at(-1) ?? path;
  return parts.length > 1 ? parts.at(-2) ?? file.replace(/\.json$/i, "") : file.replace(/\.json$/i, "");
}

function parseSlackDate(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value * 1000);
  if (typeof value === "string" && /^\d+(?:\.\d+)?$/.test(value)) return new Date(Number(value) * 1000);
  return undefined;
}

function parseMessageDate(value: unknown) {
  const slackDate = parseSlackDate(value);
  if (slackDate) return slackDate;
  if (typeof value === "string") {
    const date = new Date(value);
    if (!Number.isNaN(date.valueOf())) return date;
  }
  return undefined;
}

function cleanText(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, MAX_MESSAGE_CHARS);
}

export async function indexManagedVaultArchive(input: { ownerId: number; vaultDocumentId: number }) {
  const db = await getDb();
  if (!db) return { indexed: 0, skipped: 0, status: "database-unavailable" as const };
  const document = (await db.select().from(vaultDocuments).where(and(eq(vaultDocuments.id, input.vaultDocumentId), eq(vaultDocuments.uploadedBy, input.ownerId))).limit(1))[0];
  if (!document || document.status === "rejected" || document.objectAvailability !== "managed") throw new Error("The requested Vault archive is unavailable or not owned by the current Chairman.");
  if (!/zip|slack|json/i.test(`${document.fileType} ${document.fileName}`)) throw new Error("Only managed ZIP/JSON Slack archive files can be indexed.");
  const stored = await storageGet(document.storageKey);
  const response = await fetch(stored.url);
  if (!response.ok) throw new Error(`The managed Vault archive could not be retrieved (${response.status}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_ARCHIVE_BYTES) throw new Error("The archive is empty or exceeds the bounded indexing limit.");
  if (createHash("sha256").update(bytes).digest("hex") !== document.sha256Hash.toLowerCase()) throw new Error("The archive failed its SHA-256 integrity check and was not indexed.");

  const zip = await JSZip.loadAsync(bytes);
  const users = new Map<string, string>();
  const userFile = Object.values(zip.files).find(file => /(?:^|\/)users\.json$/i.test(file.name));
  if (userFile) {
    try {
      const parsed = JSON.parse(await userFile.async("text"));
      if (Array.isArray(parsed)) for (const user of parsed) if (user && typeof user.id === "string") users.set(user.id, typeof user.real_name === "string" ? user.real_name : typeof user.name === "string" ? user.name : user.id);
    } catch { /* malformed optional users file does not prevent message indexing */ }
  }

  const entries: Array<typeof vaultArchiveEntries.$inferInsert> = [];
  let skipped = 0;
  for (const file of Object.values(zip.files)) {
    if (file.dir || !/\.json$/i.test(file.name) || /(?:^|\/)(?:users|channels|groups|dms|mpims|canvases|integration_logs)\.json$/i.test(file.name)) continue;
    let parsed: unknown;
    try { parsed = JSON.parse(await file.async("text")); } catch { skipped++; continue; }
    const records = Array.isArray(parsed)
      ? parsed.length === 1 && parsed[0] && typeof parsed[0] === "object" && Array.isArray((parsed[0] as { rows?: unknown }).rows)
        ? (parsed[0] as { rows: unknown[] }).rows
        : parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { rows?: unknown }).rows)
        ? (parsed as { rows: unknown[] }).rows
        : [];
    if (!records.length) continue;
    for (const message of records) {
      if (entries.length >= MAX_INDEXED_ENTRIES) break;
      if (!message || typeof message !== "object") { skipped++; continue; }
      const row = message as { text?: unknown; content?: unknown; ts?: unknown; createdAt?: unknown; user?: unknown; userId?: unknown; id?: unknown; client_msg_id?: unknown; subtype?: unknown; sessionId?: unknown; role?: unknown };
      const rawContent = typeof row.text === "string" ? row.text : typeof row.content === "string" ? row.content : "";
      const content = cleanText(rawContent);
      if (!content) { skipped++; continue; }
      const messageTimestamp = parseMessageDate(row.ts ?? row.createdAt);
      const authorName = typeof row.user === "string" ? users.get(row.user) ?? row.user : typeof row.userId === "string" || typeof row.userId === "number" ? String(row.userId) : null;
      const sourceType = typeof row.content === "string" ? "boardroom-export" : "slack-export";
      const contentHash = createHash("sha256").update(`${file.name}\n${String(row.ts ?? row.createdAt ?? row.id ?? "")}\n${content}`).digest("hex");
      entries.push({
        ownerId: input.ownerId,
        vaultDocumentId: input.vaultDocumentId,
        archivePath: file.name,
        sourceType,
        channelName: row.sessionId !== undefined ? `session-${String(row.sessionId).slice(0, 64)}` : archiveChannelName(file.name),
        authorName,
        messageTimestamp: messageTimestamp && !Number.isNaN(messageTimestamp.valueOf()) ? messageTimestamp : null,
        externalMessageId: row.ts !== undefined ? String(row.ts).slice(0, 128) : row.id !== undefined ? String(row.id).slice(0, 128) : null,
        content,
        contentHash,
        metadata: { role: typeof row.role === "string" ? row.role : null, subtype: typeof row.subtype === "string" ? row.subtype : null, clientMessageId: typeof row.client_msg_id === "string" ? row.client_msg_id : null },
      });
    }
    if (entries.length >= MAX_INDEXED_ENTRIES) break;
  }

  await db.delete(vaultArchiveEntries).where(and(eq(vaultArchiveEntries.ownerId, input.ownerId), eq(vaultArchiveEntries.vaultDocumentId, input.vaultDocumentId)));
  for (let offset = 0; offset < entries.length; offset += 250) {
    await db.insert(vaultArchiveEntries).values(entries.slice(offset, offset + 250));
  }
  return { indexed: entries.length, skipped, status: "indexed" as const, sourceDocumentId: input.vaultDocumentId };
}

export async function searchOwnedVaultArchive(input: VaultArchiveSearchInput) {
  const db = await getDb();
  if (!db) return [];
  const keyword = input.keyword?.trim().slice(0, 160);
  const predicates = [eq(vaultArchiveEntries.ownerId, input.ownerId), eq(vaultDocuments.uploadedBy, input.ownerId), ne(vaultDocuments.status, "rejected"), eq(vaultDocuments.objectAvailability, "managed")];
  if (input.vaultDocumentId) predicates.push(eq(vaultArchiveEntries.vaultDocumentId, input.vaultDocumentId));
  if (keyword) {
    const pattern = `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;
    predicates.push(or(like(vaultArchiveEntries.content, pattern), like(vaultArchiveEntries.channelName, pattern), like(vaultArchiveEntries.authorName, pattern))!);
  }
  if (input.from) predicates.push(gte(vaultArchiveEntries.messageTimestamp, input.from));
  if (input.to) predicates.push(lte(vaultArchiveEntries.messageTimestamp, input.to));
  return db.select({
    id: vaultArchiveEntries.id,
    vaultDocumentId: vaultArchiveEntries.vaultDocumentId,
    archivePath: vaultArchiveEntries.archivePath,
    sourceType: vaultArchiveEntries.sourceType,
    channelName: vaultArchiveEntries.channelName,
    authorName: vaultArchiveEntries.authorName,
    messageTimestamp: vaultArchiveEntries.messageTimestamp,
    externalMessageId: vaultArchiveEntries.externalMessageId,
    content: vaultArchiveEntries.content,
    contentHash: vaultArchiveEntries.contentHash,
  }).from(vaultArchiveEntries).innerJoin(vaultDocuments, eq(vaultArchiveEntries.vaultDocumentId, vaultDocuments.id))
    .where(and(...predicates)).orderBy(asc(vaultArchiveEntries.messageTimestamp), asc(vaultArchiveEntries.id)).limit(Math.min(Math.max(input.limit ?? 25, 1), 100));
}
