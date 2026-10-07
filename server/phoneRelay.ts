import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, lt } from "drizzle-orm";
import { phoneDevices, phonePairings, phoneSearchRequests } from "../drizzle/schema";
import { getDb } from "./db";
import { pollPhoneArtifact } from "./phoneArtifactRelay";

const MAX_MATCHES = 20;
const ONLINE_WINDOW_MS = 20_000;
const REQUEST_TTL_MS = 35_000;
const PAIR_TTL_MS = 5 * 60_000;
const QUERY_WINDOW_MS = 60_000;
const MAX_QUERIES_PER_MINUTE = 8;

export type PhoneHit = { name: string; relativePath: string; sizeBytes: number; modifiedAt: number; sha256?: string };
export function phoneHash(value: string) { return createHash("sha256").update(value, "utf8").digest("hex"); }
export function validPhoneKeyword(value: string) {
  const keyword = value?.trim();
  if (!keyword || keyword.length < 2 || keyword.length > 160) throw new Error("Enter 2–160 search characters.");
  return keyword;
}
export function sanitizedPhoneHits(value: unknown): PhoneHit[] {
  if (!Array.isArray(value) || value.length > MAX_MATCHES) throw new Error("Invalid bounded phone results.");
  return value.map(hit => {
    if (!hit || typeof hit !== "object" || typeof hit.name !== "string" || !hit.name || hit.name.length > 180 ||
      typeof hit.relativePath !== "string" || !hit.relativePath || hit.relativePath.length > 512 ||
      !Number.isSafeInteger(hit.sizeBytes) || hit.sizeBytes < 0 || !Number.isSafeInteger(hit.modifiedAt) || hit.modifiedAt < 0 ||
      (hit.sha256 !== undefined && !/^[a-f0-9]{64}$/i.test(hit.sha256))) throw new Error("Invalid phone result metadata.");
    return { name: hit.name, relativePath: hit.relativePath, sizeBytes: hit.sizeBytes, modifiedAt: hit.modifiedAt,
      ...(hit.sha256 ? { sha256: hit.sha256.toLowerCase() } : {}) };
  });
}
async function dbOrThrow() { const db = await getDb(); if (!db) throw new Error("Phone relay unavailable."); return db; }

export async function createPhonePairing(ownerId: number, serverUrl: string) {
  const db = await dbOrThrow();
  const code = randomBytes(16).toString("base64url");
  const expiresAt = new Date(Date.now() + PAIR_TTL_MS);
  await db.insert(phonePairings).values({ ownerId, codeHash: phoneHash(code), expiresAt });
  return { code, expiresAt: expiresAt.toISOString(), serverUrl };
}

/** Public route accepts only a one-use, 128-bit, owner-generated pairing code. */
export async function claimPhonePairing(code: string, name: string) {
  if (!/^[A-Za-z0-9_-]{22}$/.test(code) || !name?.trim() || name.length > 80) throw new Error("Invalid or expired pairing code.");
  const db = await dbOrThrow();
  const now = new Date();
  const pair = (await db.select().from(phonePairings)
    .where(and(eq(phonePairings.codeHash, phoneHash(code)), isNull(phonePairings.usedAt), gt(phonePairings.expiresAt, now))).limit(1))[0];
  if (!pair) throw new Error("Invalid or expired pairing code.");
  const update = await db.update(phonePairings).set({ usedAt: now })
    .where(and(eq(phonePairings.id, pair.id), isNull(phonePairings.usedAt), gt(phonePairings.expiresAt, now)));
  if (!update[0]?.affectedRows) throw new Error("Pairing code already used.");
  const token = randomBytes(32).toString("base64url");
  const [insert] = await db.insert(phoneDevices).values({ ownerId: pair.ownerId, name: name.trim(), tokenHash: phoneHash(token) });
  return { deviceId: Number(insert.insertId), token };
}

export async function authenticatedPhone(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const db = await dbOrThrow();
  return (await db.select().from(phoneDevices)
    .where(and(eq(phoneDevices.tokenHash, phoneHash(token)), isNull(phoneDevices.revokedAt))).limit(1))[0] ?? null;
}

export async function pollPhone(deviceId: number) {
  const db = await dbOrThrow();
  const now = new Date();
  await db.update(phoneDevices).set({ lastSeenAt: now }).where(and(eq(phoneDevices.id, deviceId), isNull(phoneDevices.revokedAt)));
  const artifact = await pollPhoneArtifact(deviceId);
  if (artifact) return { job: { kind: "artifact" as const, ...artifact } };
  const pending = (await db.select().from(phoneSearchRequests)
    .where(and(eq(phoneSearchRequests.deviceId, deviceId), eq(phoneSearchRequests.status, "pending"), gt(phoneSearchRequests.expiresAt, now)))
    .orderBy(phoneSearchRequests.createdAt).limit(1))[0];
  if (!pending) return { job: null };
  const update = await db.update(phoneSearchRequests).set({ status: "dispatched" })
    .where(and(eq(phoneSearchRequests.id, pending.id), eq(phoneSearchRequests.status, "pending"), gt(phoneSearchRequests.expiresAt, now)));
  return { job: update[0]?.affectedRows ? { kind: "search" as const, id: pending.id, keyword: pending.keyword, maxResults: MAX_MATCHES } : null };
}

export async function postPhoneResults(deviceId: number, requestId: string, hits: unknown) {
  const results = sanitizedPhoneHits(hits);
  const db = await dbOrThrow();
  const updated = await db.update(phoneSearchRequests).set({ status: "answered", response: results })
    .where(and(eq(phoneSearchRequests.id, requestId), eq(phoneSearchRequests.deviceId, deviceId),
      eq(phoneSearchRequests.status, "dispatched"), gt(phoneSearchRequests.expiresAt, new Date())));
  if (!updated[0]?.affectedRows) throw new Error("Unknown or expired request.");
  return { accepted: true };
}

export async function listOwnerPhones(ownerId: number) {
  const db = await dbOrThrow();
  const phones = await db.select({ id: phoneDevices.id, name: phoneDevices.name, lastSeenAt: phoneDevices.lastSeenAt })
    .from(phoneDevices).where(and(eq(phoneDevices.ownerId, ownerId), isNull(phoneDevices.revokedAt))).orderBy(desc(phoneDevices.id)).limit(12);
  return phones.map(phone => ({ ...phone, online: !!phone.lastSeenAt && Date.now() - phone.lastSeenAt.getTime() < ONLINE_WINDOW_MS }));
}

export async function revokePhone(ownerId: number, deviceId: number) {
  const db = await dbOrThrow();
  const updated = await db.update(phoneDevices).set({ revokedAt: new Date() })
    .where(and(eq(phoneDevices.id, deviceId), eq(phoneDevices.ownerId, ownerId), isNull(phoneDevices.revokedAt)));
  return Boolean(updated[0]?.affectedRows);
}

/** Returns only transient per-query file metadata; no index, raw bytes, or storage paths persist as corpus. */
export async function searchOnlinePhones(ownerId: number, phrase: string, deviceId?: number) {
  const keyword = validPhoneKeyword(phrase);
  const db = await dbOrThrow();
  const recent = await db.select({ id: phoneSearchRequests.id }).from(phoneSearchRequests)
    .where(and(eq(phoneSearchRequests.ownerId, ownerId), gt(phoneSearchRequests.createdAt, new Date(Date.now() - QUERY_WINDOW_MS)))).limit(MAX_QUERIES_PER_MINUTE);
  if (recent.length >= MAX_QUERIES_PER_MINUTE) throw new Error("Phone search limit reached. Wait one minute.");
  const phones = (await listOwnerPhones(ownerId)).filter(phone => phone.online && (!deviceId || phone.id === deviceId)).slice(0, 3);
  if (!phones.length) return { status: "offline" as const, matches: [], devicesSearched: 0 };
  const now = new Date();
  await db.delete(phoneSearchRequests).where(lt(phoneSearchRequests.expiresAt, now));
  const requests = phones.map(phone => ({ id: randomUUID(), ownerId, deviceId: phone.id, keyword, expiresAt: new Date(now.getTime() + REQUEST_TTL_MS) }));
  for (const request of requests) await db.insert(phoneSearchRequests).values(request);
  const deadline = Date.now() + 22_000;
  let answered: typeof requests = [];
  while (Date.now() < deadline) {
    const rows = await db.select().from(phoneSearchRequests)
      .where(and(eq(phoneSearchRequests.ownerId, ownerId), gt(phoneSearchRequests.expiresAt, new Date())));
    const responses = rows.filter(row => requests.some(request => request.id === row.id) && row.status === "answered");
    if (responses.length === requests.length) { answered = requests.filter(request => responses.some(row => row.id === request.id)); break; }
    answered = requests.filter(request => responses.some(row => row.id === request.id));
    await new Promise(resolve => setTimeout(resolve, 900));
  }
  const completed = await db.select().from(phoneSearchRequests)
    .where(and(eq(phoneSearchRequests.ownerId, ownerId), gt(phoneSearchRequests.expiresAt, new Date())));
  const matched = completed.filter(row => answered.some(request => request.id === row.id) && row.status === "answered");
  const matches = matched.flatMap(row => (sanitizedPhoneHits(row.response) as PhoneHit[]).map(hit => ({
    ...hit, deviceId: row.deviceId, deviceName: phones.find(phone => phone.id === row.deviceId)?.name ?? "Paired phone",
    evidenceStatus: "phone-local-file-metadata-not-content-validated" as const,
  })));
  for (const request of requests) await db.delete(phoneSearchRequests).where(eq(phoneSearchRequests.id, request.id));
  return { status: matched.length ? "answered" as const : "timeout" as const, devicesSearched: phones.length, matches: matches.slice(0, 60) };
}
