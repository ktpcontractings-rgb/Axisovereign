import { createHash, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { phoneArtifactRequests, phoneDevices } from "../drizzle/schema";
import { appendForensicEvent, appendLedgerEntry, createVaultDocument, getDb, latestForensicHash } from "./db";
import { storagePut } from "./storage";

export const MAX_PHONE_ARTIFACT_BYTES = 5 * 1024 * 1024;
const TTL_MS = 60_000;
const POLL_MS = 850;
const RESTRICTED_NAME = /dynamic[\s_-]*root|private|credential|\.([jt]sx?|py|env|pem|key)$/i;

export function validPhoneRelativePath(input: unknown) {
  if (typeof input !== "string" || input.length < 1 || input.length > 512 || input.startsWith("/") || input.includes("\\") || input.includes("\0") || input.split("/").some(segment => !segment || segment === "." || segment === "..") || /^Android\/(?:data|obb)(?:\/|$)/i.test(input))
    throw new Error("Invalid phone file path.");
  return input;
}

function dbRequired(db: Awaited<ReturnType<typeof getDb>>) {
  if (!db) throw new Error("Phone relay unavailable.");
  return db;
}

/** There is no bulk sync. A specific owner-selected indexed path is requested while one phone is online. */
export async function importPhoneArtifact(ownerId: number, deviceId: number, relativePath: string) {
  const path = validPhoneRelativePath(relativePath);
  const db = dbRequired(await getDb());
  const now = new Date();
  const phone = (await db.select().from(phoneDevices).where(and(eq(phoneDevices.id, deviceId), eq(phoneDevices.ownerId, ownerId), isNull(phoneDevices.revokedAt))).limit(1))[0];
  if (!phone?.lastSeenAt || Date.now() - phone.lastSeenAt.getTime() >= 20_000) return { status: "offline" as const, vaultDocumentId: null };
  await db.delete(phoneArtifactRequests).where(lt(phoneArtifactRequests.expiresAt, now));
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + TTL_MS);
  await db.insert(phoneArtifactRequests).values({ id, ownerId, deviceId, relativePath: path, expiresAt });
  try {
    const deadline = Date.now() + 32_000;
    while (Date.now() < deadline) {
      const row = (await db.select().from(phoneArtifactRequests)
        .where(and(eq(phoneArtifactRequests.id, id), eq(phoneArtifactRequests.ownerId, ownerId))).limit(1))[0];
      if (row?.status === "answered" && row.vaultDocumentId) return { status: "imported" as const, vaultDocumentId: row.vaultDocumentId };
      if (row?.status === "failed") return { status: "unavailable" as const, vaultDocumentId: null };
      await new Promise(resolve => setTimeout(resolve, POLL_MS));
    }
    return { status: "timeout" as const, vaultDocumentId: null };
  } finally { await db.delete(phoneArtifactRequests).where(and(eq(phoneArtifactRequests.id, id), eq(phoneArtifactRequests.ownerId, ownerId))); }
}

export async function pollPhoneArtifact(deviceId: number) {
  const db = dbRequired(await getDb());
  const now = new Date();
  const request = (await db.select().from(phoneArtifactRequests)
    .where(and(eq(phoneArtifactRequests.deviceId, deviceId), eq(phoneArtifactRequests.status, "pending"), gt(phoneArtifactRequests.expiresAt, now)))
    .orderBy(phoneArtifactRequests.createdAt).limit(1))[0];
  if (!request) return null;
  const claimed = await db.update(phoneArtifactRequests).set({ status: "dispatched" })
    .where(and(eq(phoneArtifactRequests.id, request.id), eq(phoneArtifactRequests.deviceId, deviceId), eq(phoneArtifactRequests.status, "pending"), gt(phoneArtifactRequests.expiresAt, now)));
  return claimed[0]?.affectedRows ? { id: request.id, relativePath: request.relativePath, maxBytes: MAX_PHONE_ARTIFACT_BYTES } : null;
}

/** A paired device can answer only its own outstanding, one-use file request, not upload arbitrary files. */
export async function receivePhoneArtifact(deviceId: number, requestId: string, bytes: Buffer) {
  if (!/^[a-f0-9-]{36}$/i.test(requestId) || bytes.length < 1 || bytes.length > MAX_PHONE_ARTIFACT_BYTES) throw new Error("Invalid bounded phone artifact.");
  const db = dbRequired(await getDb());
  const now = new Date();
  const claimed = await db.update(phoneArtifactRequests).set({ status: "receiving" })
    .where(and(eq(phoneArtifactRequests.id, requestId), eq(phoneArtifactRequests.deviceId, deviceId), eq(phoneArtifactRequests.status, "dispatched"), gt(phoneArtifactRequests.expiresAt, now)));
  if (!claimed[0]?.affectedRows) throw new Error("Unknown, expired, or already answered phone request.");
  const request = (await db.select().from(phoneArtifactRequests).where(and(eq(phoneArtifactRequests.id, requestId), eq(phoneArtifactRequests.deviceId, deviceId))).limit(1))[0];
  const phone = request && (await db.select().from(phoneDevices).where(and(eq(phoneDevices.id, deviceId), eq(phoneDevices.ownerId, request.ownerId), isNull(phoneDevices.revokedAt))).limit(1))[0];
  if (!request || !phone) throw new Error("Paired phone unavailable.");
  try {
    const path = validPhoneRelativePath(request.relativePath);
    const name = path.split("/").pop()!.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
    const sha = createHash("sha256").update(bytes).digest("hex");
    const key = `axi-sovereign/phone-imports/${request.ownerId}/${requestId}/${name}`;
    const stored = await storagePut(key, bytes, "application/octet-stream");
    const documentId = await createVaultDocument({ fileName: name, fileType: "application/octet-stream", fileSizeBytes: bytes.length,
      sha256Hash: sha, storageKey: stored.key, storageUrl: stored.url, objectAvailability: "managed",
      classification: RESTRICTED_NAME.test(name) ? "restricted" : "confidential", status: "pending",
      uploadedBy: request.ownerId, sourceRef: `paired-phone:${deviceId}/request:${requestId}`,
      metadata: { source: "paired-phone-on-demand", deviceId, relativePath: path, byteIntegrity: "computed-at-intake-not-independent-origin-proof", receivedAt: new Date().toISOString() } });
    const previousHash = await latestForensicHash();
    const eventHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:PHONE_FILE_INGESTED:${documentId}:${sha}`).digest("hex");
    await appendForensicEvent({ action: "PHONE_FILE_INGESTED", entityType: "vault_document", entityId: documentId,
      hash: eventHash, previousHash, performedBy: request.ownerId, details: { deviceId, byteSize: bytes.length, sha256: sha, origin: "paired-phone-claim" } });
    await appendLedgerEntry({ eventType: "vault_ingested", description: `Phone file ${name} imported on demand from paired device ${deviceId}.`, proofHash: sha, relatedDocumentId: documentId, createdBy: request.ownerId });
    await db.update(phoneArtifactRequests).set({ status: "answered", vaultDocumentId: documentId })
      .where(and(eq(phoneArtifactRequests.id, requestId), eq(phoneArtifactRequests.deviceId, deviceId), eq(phoneArtifactRequests.status, "receiving")));
    return { accepted: true, vaultDocumentId: documentId };
  } catch (error) {
    await db.update(phoneArtifactRequests).set({ status: "failed" }).where(and(eq(phoneArtifactRequests.id, requestId), eq(phoneArtifactRequests.status, "receiving")));
    throw error;
  }
}
