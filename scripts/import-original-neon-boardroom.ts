import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { agents, boardroomMessages, boardroomSessions, meetingTranscripts, users } from "../drizzle/schema";
import { ENV } from "../server/_core/env";
import { getDb } from "../server/db";

const sourceDir = process.env.ORIGINAL_NEON_CONTENT_DIR ?? "/home/ubuntu/axi-original-neon-preservation/content-export";
const sourceRef = "neon://weathered-snow-97238238/br-soft-sky-aip9iiob/neondb/public";
const expected = {
  boardroom_sessions: { sha256: "95c82c5a4d6d9c847179f4545f48696569a362d1da63a9a2263299c3b4f5bab8", rows: 89 },
  boardroom_messages: { sha256: "58b8cad76781653adceee2986bbf0d5201a1bcea35932277142a552a6c19ef2e", rows: 11507 },
  meeting_transcripts: { sha256: "10edf4f11d37dc04f3893ef428b9c1a469cea2ed0fb1dbd1258b38ed94920766", rows: 25 },
} as const;

function decodeCopyField(value: string): string | null {
  if (value === "\\N") return null;
  let decoded = "";
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index]!;
    if (character !== "\\") {
      decoded += character;
      continue;
    }
    const next = value[++index];
    if (next === undefined) break;
    const escapes: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v", "\\": "\\" };
    if (escapes[next] !== undefined) decoded += escapes[next];
    else if (next === "x") {
      const hex = value.slice(index + 1, index + 3).match(/^[0-9a-fA-F]{1,2}/)?.[0] ?? "";
      if (hex) {
        decoded += String.fromCharCode(Number.parseInt(hex, 16));
        index += hex.length;
      }
    } else if (/[0-7]/.test(next)) {
      const octal = `${next}${value.slice(index + 1, index + 3)}`.match(/^[0-7]{1,3}/)?.[0] ?? next;
      decoded += String.fromCharCode(Number.parseInt(octal, 8));
      index += octal.length - 1;
    } else decoded += next;
  }
  return decoded;
}

function parseCopyTable<T extends string>(table: keyof typeof expected, columns: readonly T[]) {
  const filePath = path.join(sourceDir, `${table}.sql`);
  const source = fs.readFileSync(filePath, "utf8");
  const sha256 = createHash("sha256").update(source).digest("hex");
  if (sha256 !== expected[table].sha256) throw new Error(`${table} checksum mismatch.`);
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex(line => line.startsWith(`COPY public.${table} `));
  if (start < 0) throw new Error(`${table} COPY header not found.`);
  const records: Array<Record<T, string | null>> = [];
  for (const line of lines.slice(start + 1)) {
    if (line === "\\.") break;
    if (!line) continue;
    const fields = line.split("\t").map(decodeCopyField);
    if (fields.length !== columns.length) throw new Error(`${table} field count ${fields.length} did not match ${columns.length}.`);
    records.push(Object.fromEntries(columns.map((column, index) => [column, fields[index] ?? null])) as Record<T, string | null>);
  }
  if (records.length !== expected[table].rows) throw new Error(`${table} expected ${expected[table].rows} rows, found ${records.length}.`);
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

function parseJson(value: string | null) {
  if (!value) return null;
  return JSON.parse(value) as unknown;
}

async function main() {
  const sessionsSource = parseCopyTable("boardroom_sessions", ["id", "userId", "title", "isActive", "createdAt", "updatedAt", "summary"] as const);
  const messagesSource = parseCopyTable("boardroom_messages", ["id", "sessionId", "agentId", "userId", "role", "content", "embedding", "createdAt"] as const);
  const transcriptsSource = parseCopyTable("meeting_transcripts", ["id", "sessionId", "userId", "title", "messageCount", "agentsSummoned", "transcriptHash", "previousTranscriptHash", "storageUrl", "storageKey", "duration", "archivedAt"] as const);
  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");
  const owner = (await db.select({ id: users.id }).from(users).where(eq(users.openId, ENV.ownerOpenId)).limit(1))[0]
    ?? (await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1))[0];
  if (!owner) throw new Error("Owner account unavailable.");

  const restoredAgents = await db.select({ id: agents.id, originalAgentId: agents.originalAgentId }).from(agents);
  const agentMap = new Map(restoredAgents.filter(agent => agent.originalAgentId !== null).map(agent => [agent.originalAgentId!, agent.id]));
  if (agentMap.size !== 42) throw new Error(`Expected 42 restored original agents, found ${agentMap.size}.`);

  const existingSessions = await db.select({ id: boardroomSessions.id, originalSessionId: boardroomSessions.originalSessionId }).from(boardroomSessions);
  const sessionMap = new Map(existingSessions.filter(session => session.originalSessionId !== null).map(session => [session.originalSessionId!, session.id]));
  let sessionsInserted = 0;
  let sessionsUpdated = 0;
  for (const record of sessionsSource.records) {
    const originalSessionId = requiredInt(record.id, "session id");
    const originalCreatedAt = requiredDate(record.createdAt, `session ${originalSessionId} createdAt`);
    const originalUpdatedAt = requiredDate(record.updatedAt, `session ${originalSessionId} updatedAt`);
    const values = {
      originalSessionId,
      userId: owner.id,
      title: record.title ?? "Strategy Session",
      isActive: false,
      originalIsActive: record.isActive === "t",
      summary: record.summary,
      sourceRef: `${sourceRef}.boardroom_sessions#id=${originalSessionId}`,
      createdAt: originalCreatedAt,
      updatedAt: originalUpdatedAt,
      originalCreatedAt,
      originalUpdatedAt,
    };
    const existingId = sessionMap.get(originalSessionId);
    if (existingId) {
      await db.update(boardroomSessions).set(values).where(eq(boardroomSessions.id, existingId));
      sessionsUpdated += 1;
    } else {
      const result = await db.insert(boardroomSessions).values(values);
      sessionMap.set(originalSessionId, Number(result[0].insertId));
      sessionsInserted += 1;
    }
  }

  const existingMessageIds = new Set((await db.select({ originalMessageId: boardroomMessages.originalMessageId }).from(boardroomMessages))
    .flatMap(message => message.originalMessageId === null ? [] : [message.originalMessageId]));
  const messageBatch: Array<typeof boardroomMessages.$inferInsert> = [];
  let messagesInserted = 0;
  for (const record of messagesSource.records) {
    const originalMessageId = requiredInt(record.id, "message id");
    if (existingMessageIds.has(originalMessageId)) continue;
    const originalSessionId = requiredInt(record.sessionId, `message ${originalMessageId} session id`);
    const sessionId = sessionMap.get(originalSessionId);
    if (!sessionId) throw new Error(`Missing local session mapping for historical session ${originalSessionId}.`);
    const originalAgentId = record.agentId === null ? null : requiredInt(record.agentId, `message ${originalMessageId} agent id`);
    const agentId = originalAgentId === null ? null : agentMap.get(originalAgentId) ?? null;
    if (originalAgentId !== null && agentId === null) throw new Error(`Missing local agent mapping for historical agent ${originalAgentId}.`);
    if (!record.role || !["user", "assistant", "system"].includes(record.role)) throw new Error(`Invalid role for historical message ${originalMessageId}.`);
    if (record.content === null) throw new Error(`Missing content for historical message ${originalMessageId}.`);
    const originalCreatedAt = requiredDate(record.createdAt, `message ${originalMessageId} createdAt`);
    messageBatch.push({
      originalMessageId,
      originalSessionId,
      originalAgentId,
      sessionId,
      agentId,
      userId: record.userId === null ? null : owner.id,
      role: record.role as "user" | "assistant" | "system",
      content: record.content,
      sourceRef: `${sourceRef}.boardroom_messages#id=${originalMessageId}`,
      createdAt: originalCreatedAt,
      originalCreatedAt,
    });
    if (messageBatch.length >= 100) {
      await db.insert(boardroomMessages).values(messageBatch.splice(0));
      messagesInserted += 100;
    }
  }
  if (messageBatch.length) {
    messagesInserted += messageBatch.length;
    await db.insert(boardroomMessages).values(messageBatch);
  }

  const existingTranscriptIds = new Set((await db.select({ originalTranscriptId: meetingTranscripts.originalTranscriptId }).from(meetingTranscripts))
    .flatMap(transcript => transcript.originalTranscriptId === null ? [] : [transcript.originalTranscriptId]));
  let transcriptsInserted = 0;
  for (const record of transcriptsSource.records) {
    const originalTranscriptId = requiredInt(record.id, "transcript id");
    if (existingTranscriptIds.has(originalTranscriptId)) continue;
    const originalSessionId = requiredInt(record.sessionId, `transcript ${originalTranscriptId} session id`);
    const sessionId = sessionMap.get(originalSessionId);
    if (!sessionId) throw new Error(`Missing local session mapping for transcript session ${originalSessionId}.`);
    const archivedAt = requiredDate(record.archivedAt, `transcript ${originalTranscriptId} archivedAt`);
    if (!record.title || !record.transcriptHash) throw new Error(`Incomplete transcript ${originalTranscriptId}.`);
    await db.insert(meetingTranscripts).values({
      originalTranscriptId,
      originalSessionId,
      sessionId,
      userId: owner.id,
      title: record.title,
      messageCount: requiredInt(record.messageCount, `transcript ${originalTranscriptId} message count`),
      agentsSummoned: parseJson(record.agentsSummoned),
      transcriptHash: record.transcriptHash,
      previousTranscriptHash: record.previousTranscriptHash,
      storageUrl: record.storageUrl,
      storageKey: record.storageKey,
      duration: record.duration === null ? null : requiredInt(record.duration, `transcript ${originalTranscriptId} duration`),
      sourceRef: `${sourceRef}.meeting_transcripts#id=${originalTranscriptId}`,
      createdAt: archivedAt,
      originalArchivedAt: archivedAt,
    });
    transcriptsInserted += 1;
  }

  const importedSessions = await db.select({ id: boardroomSessions.id, originalSessionId: boardroomSessions.originalSessionId }).from(boardroomSessions);
  const importedMessages = await db.select({ originalMessageId: boardroomMessages.originalMessageId }).from(boardroomMessages);
  const importedTranscripts = await db.select({ originalTranscriptId: meetingTranscripts.originalTranscriptId }).from(meetingTranscripts);
  const receipt = {
    source: sourceRef,
    sourceSha256: {
      boardroomSessions: sessionsSource.sha256,
      boardroomMessages: messagesSource.sha256,
      meetingTranscripts: transcriptsSource.sha256,
    },
    sourceCounts: { sessions: sessionsSource.records.length, messages: messagesSource.records.length, transcripts: transcriptsSource.records.length },
    runChanges: { sessionsInserted, sessionsUpdated, messagesInserted, transcriptsInserted },
    verifiedImportedCounts: {
      sessions: importedSessions.filter(row => row.originalSessionId !== null).length,
      messages: importedMessages.filter(row => row.originalMessageId !== null).length,
      transcripts: importedTranscripts.filter(row => row.originalTranscriptId !== null).length,
    },
    ownerMapping: { historicalUserId: 1, currentOwnerUserId: owner.id },
    activeStatePolicy: "Historical originalIsActive is preserved; imported sessions are inactive continuity and do not replace the current live room.",
    preImportSnapshots: ["boardroom_sessions_pre_original_import_20260902", "boardroom_messages_pre_original_import_20260902", "meeting_transcripts_pre_original_import_20260902"],
  };
  const receiptPath = path.resolve(import.meta.dirname, "../docs/original-restoration/ORIGINAL_BOARDROOM_NEON_IMPORT_RECEIPT_2026-09-03.json");
  fs.writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { mode: 0o600 });
  process.stdout.write(`${JSON.stringify(receipt, null, 2)}\n`);
}

main().then(() => process.exit(0)).catch(error => {
  console.error(error instanceof Error ? error.message : "Original Boardroom import failed.");
  process.exit(1);
});
