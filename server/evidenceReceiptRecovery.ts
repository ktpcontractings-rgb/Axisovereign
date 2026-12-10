import { createHash } from "node:crypto";
import type { EvidenceReceipt, EvidenceReceiptStatus } from "./evidenceHashValidation";

const PREFIX = "evidence-receipt-v1:";

type RecoveryEnvelope = {
  version: 1;
  receiptId: string;
  ownerId: string;
  sourceKey: string;
  sha256: string;
  byteLength: number;
  metadata: Record<string, unknown>;
  status: EvidenceReceiptStatus;
  supersedesReceiptId: string | null;
  createdAt: string;
  receiptHash: string;
};

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(",")}}`;
}

export function hashEvidenceReceipt(receipt: Omit<EvidenceReceipt, "receiptHash">): string {
  return createHash("sha256").update(canonicalJson(receipt)).digest("hex");
}

export function encodeEvidenceReceiptRecoveryRef(receipt: EvidenceReceipt): string {
  const envelope: RecoveryEnvelope = {
    version: 1,
    receiptId: receipt.id,
    ownerId: receipt.ownerId,
    sourceKey: receipt.sourceKey,
    sha256: receipt.sha256,
    byteLength: receipt.byteLength,
    metadata: receipt.metadata,
    status: receipt.status,
    supersedesReceiptId: receipt.supersedesReceiptId,
    createdAt: receipt.createdAt,
    receiptHash: receipt.receiptHash,
  };
  const encoded = Buffer.from(JSON.stringify(envelope), "utf8").toString("base64url");
  const reference = `${PREFIX}${encoded}`;
  if (reference.length > 512) throw new Error("Evidence receipt recovery reference exceeds the register sourceRef limit.");
  return reference;
}

export function decodeEvidenceReceiptRecoveryRef(reference: string, expectedOwnerId: string): EvidenceReceipt | null {
  if (!reference.startsWith(PREFIX)) return null;
  try {
    const envelope = JSON.parse(Buffer.from(reference.slice(PREFIX.length), "base64url").toString("utf8")) as RecoveryEnvelope;
    if (
      envelope.version !== 1 ||
      envelope.ownerId !== expectedOwnerId ||
      !envelope.receiptId ||
      !envelope.sourceKey ||
      !/^[a-f0-9]{64}$/.test(envelope.sha256) ||
      !Number.isSafeInteger(envelope.byteLength) ||
      envelope.byteLength < 1 ||
      !envelope.metadata || typeof envelope.metadata !== "object" || Array.isArray(envelope.metadata) ||
      !["active", "superseded"].includes(envelope.status) ||
      !envelope.createdAt ||
      !/^[a-f0-9]{64}$/.test(envelope.receiptHash)
    ) return null;
    const receiptWithoutHash = {
      id: envelope.receiptId,
      ownerId: envelope.ownerId,
      sourceKey: envelope.sourceKey,
      sha256: envelope.sha256,
      byteLength: envelope.byteLength,
      metadata: envelope.metadata,
      status: envelope.status,
      supersedesReceiptId: envelope.supersedesReceiptId,
      createdAt: envelope.createdAt,
    };
    if (hashEvidenceReceipt(receiptWithoutHash) !== envelope.receiptHash) return null;
    return { ...receiptWithoutHash, receiptHash: envelope.receiptHash };
  } catch {
    return null;
  }
}
