import { createHash } from "node:crypto";
import { listEvidenceHashReceiptRecoveryRows, registerEvidenceHashReceipt, MASTER_EVIDENCE_REGISTER_VERSION } from "./db";
import { decodeEvidenceReceiptRecoveryRef } from "./evidenceReceiptRecovery";

export type EvidenceReceiptStatus = "active" | "superseded";
export type EvidenceVerification = "match" | "mismatch";

export type EvidenceReceipt = {
  id: string;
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

export type EvidenceAuditEvent = {
  sequence: number;
  ownerId: string;
  action: "RECEIPT_RECORDED" | "RECEIPT_VERIFIED" | "RECEIPT_SUPERSEDED";
  receiptId: string;
  sha256: string;
  previousEventHash: string | null;
  eventHash: string;
  occurredAt: string;
  details: Record<string, unknown>;
};

export type EvidenceVerificationReport = {
  receiptId: string;
  sourceKey: string;
  ownerId: string;
  expectedSha256: string;
  computedSha256: string;
  result: EvidenceVerification;
  byteLength: number;
  receiptStatus: EvidenceReceiptStatus;
  auditEventHash: string;
  humanSummary: string;
};

type ReceiptInput = {
  ownerId: string;
  sourceKey: string;
  bytes: Uint8Array;
  metadata?: Record<string, unknown>;
  now?: Date;
  _forceNew?: boolean;
};

type VerifyInput = {
  ownerId: string;
  receiptId: string;
  bytes: Uint8Array;
  now?: Date;
};

const HEX_SHA256 = /^[a-f0-9]{64}$/;
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`)
    .join(",")}}`;
}

export function sha256Bytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function hashEvent(event: Omit<EvidenceAuditEvent, "eventHash">): string {
  return createHash("sha256").update(canonicalJson(event)).digest("hex");
}

function hashReceipt(receipt: Omit<EvidenceReceipt, "receiptHash">): string {
  return createHash("sha256").update(canonicalJson(receipt)).digest("hex");
}

function assertOwner(ownerId: string) {
  if (!ownerId.trim()) throw new Error("Evidence owner scope is required.");
}

function assertSha256(value: string) {
  if (!HEX_SHA256.test(value)) throw new Error("Evidence SHA-256 must be a 64-character lowercase hexadecimal digest.");
}

/**
 * Source-only Evidence Core contract. The in-memory repository is deliberate:
 * production persistence and migration remain separate gates. Callers can use
 * this contract to exercise the exact byte, ownership, retry, and audit rules.
 */
export class EvidenceHashValidationService {
  private readonly receipts = new Map<string, EvidenceReceipt>();
  private readonly events: EvidenceAuditEvent[] = [];
  private nextId = 1;

  ingest(input: ReceiptInput): { receipt: EvidenceReceipt; idempotent: boolean; auditEvent: EvidenceAuditEvent } {
    assertOwner(input.ownerId);
    if (!input.sourceKey.trim()) throw new Error("Evidence source key is required.");
    const sha256 = sha256Bytes(input.bytes);
    const existing = input._forceNew ? undefined : [...this.receipts.values()].find(row => row.ownerId === input.ownerId && row.sourceKey === input.sourceKey && row.sha256 === sha256 && row.status === "active");
    if (existing) {
      const event = this.recordEvent("RECEIPT_VERIFIED", existing, input.now ?? new Date(), { idempotentRetry: true });
      return { receipt: existing, idempotent: true, auditEvent: event };
    }
    const createdAt = (input.now ?? new Date()).toISOString();
    const receiptWithoutHash: Omit<EvidenceReceipt, "receiptHash"> = {
      id: `ehr_${this.nextId++}`,
      ownerId: input.ownerId,
      sourceKey: input.sourceKey,
      sha256,
      byteLength: input.bytes.byteLength,
      metadata: input.metadata ?? {},
      status: "active",
      supersedesReceiptId: null,
      createdAt,
    };
    const receipt = { ...receiptWithoutHash, receiptHash: hashReceipt(receiptWithoutHash) };
    this.receipts.set(receipt.id, receipt);
    const auditEvent = this.recordEvent("RECEIPT_RECORDED", receipt, input.now ?? new Date(), { idempotentRetry: false });
    return { receipt, idempotent: false, auditEvent };
  }

  lookup(ownerId: string, receiptId: string): EvidenceReceipt | null {
    assertOwner(ownerId);
    const receipt = this.getOwnedReceipt(ownerId, receiptId);
    return receipt ? { ...receipt, metadata: { ...receipt.metadata } } : null;
  }

  verify(input: VerifyInput): EvidenceVerificationReport {
    const receipt = this.lookup(input.ownerId, input.receiptId);
    if (!receipt) throw new Error("Evidence receipt not found in the owner scope.");
    const computedSha256 = sha256Bytes(input.bytes);
    const result: EvidenceVerification = computedSha256 === receipt.sha256 ? "match" : "mismatch";
    const event = this.recordEvent("RECEIPT_VERIFIED", receipt, input.now ?? new Date(), { result, computedSha256 });
    return {
      receiptId: receipt.id,
      sourceKey: receipt.sourceKey,
      ownerId: receipt.ownerId,
      expectedSha256: receipt.sha256,
      computedSha256,
      result,
      byteLength: input.bytes.byteLength,
      receiptStatus: receipt.status,
      auditEventHash: event.eventHash,
      humanSummary: result === "match"
        ? `Byte verification matched receipt ${receipt.id} for ${receipt.sourceKey}. SHA-256 ${computedSha256}; no factual, engineering, legal, or release conclusion is made.`
        : `Byte verification did not match receipt ${receipt.id} for ${receipt.sourceKey}. Expected ${receipt.sha256}; computed ${computedSha256}. Review is required.`,
    };
  }

  supersede(input: ReceiptInput & { supersedesReceiptId: string; reason: string }): { receipt: EvidenceReceipt; auditEvent: EvidenceAuditEvent } {
    const prior = this.getOwnedReceipt(input.ownerId, input.supersedesReceiptId);
    if (!prior) throw new Error("Receipt to supersede was not found in the owner scope.");
    if (!input.reason.trim()) throw new Error("Supersession reason is required.");
    const current = this.ingest({ ...input, _forceNew: true, metadata: { ...(input.metadata ?? {}), supersessionReason: input.reason } });
    prior.status = "superseded";
    const replacement = { ...current.receipt, supersedesReceiptId: prior.id, receiptHash: "" };
    replacement.receiptHash = hashReceipt(replacement);
    this.receipts.set(replacement.id, replacement);
    const auditEvent = this.recordEvent("RECEIPT_SUPERSEDED", replacement, input.now ?? new Date(), { supersedesReceiptId: prior.id, reason: input.reason });
    return { receipt: replacement, auditEvent };
  }

  auditTrail(ownerId: string): EvidenceAuditEvent[] {
    assertOwner(ownerId);
    return this.events.filter(event => event.ownerId === ownerId).map(event => ({ ...event, details: { ...event.details } }));
  }

  async persistToMasterEvidenceRegister(ownerId: number, receiptId: string, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
    const receipt = this.getOwnedReceipt(String(ownerId), receiptId);
    if (!receipt) throw new Error("Evidence receipt not found in the owner scope.");
    return registerEvidenceHashReceipt(ownerId, receipt, registerVersion);
  }

  async restoreFromMasterEvidenceRegister(ownerId: number, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
    const rows = await listEvidenceHashReceiptRecoveryRows(ownerId, registerVersion);
    let restored = 0;
    let skipped = 0;
    for (const row of rows) {
      const receipt = row.sourceRef ? decodeEvidenceReceiptRecoveryRef(row.sourceRef, String(ownerId)) : null;
      if (!receipt || row.sourceKey !== `evidence_hash_receipt:${receipt.id}`) {
        skipped += 1;
        continue;
      }
      const existing = this.receipts.get(receipt.id);
      if (existing && existing.receiptHash !== receipt.receiptHash) throw new Error(`Conflicting persisted evidence receipt ${receipt.id}.`);
      if (!existing) {
        this.receipts.set(receipt.id, receipt);
        const numericId = Number(receipt.id.replace(/^ehr_/, ""));
        if (Number.isSafeInteger(numericId)) this.nextId = Math.max(this.nextId, numericId + 1);
        restored += 1;
      } else skipped += 1;
    }
    return { restored, skipped, inspected: rows.length };
  }

  verifyAuditChain(ownerId: string): boolean {
    const events = this.auditTrail(ownerId);
    let previous: string | null = null;
    return events.every((event, index) => {
      const { eventHash: _eventHash, ...eventWithoutHash } = event;
      const expected = hashEvent(eventWithoutHash);
      const valid = event.sequence === index + 1 && event.previousEventHash === previous && expected === event.eventHash;
      previous = event.eventHash;
      return valid;
    });
  }

  private recordEvent(action: EvidenceAuditEvent["action"], receipt: EvidenceReceipt, now: Date, details: Record<string, unknown>) {
    const previousEventHash = this.events.filter(event => event.ownerId === receipt.ownerId).at(-1)?.eventHash ?? null;
    const withoutHash: Omit<EvidenceAuditEvent, "eventHash"> = {
      sequence: this.events.filter(event => event.ownerId === receipt.ownerId).length + 1,
      ownerId: receipt.ownerId,
      action,
      receiptId: receipt.id,
      sha256: receipt.sha256,
      previousEventHash,
      occurredAt: now.toISOString(),
      details,
    };
    const event = { ...withoutHash, eventHash: hashEvent(withoutHash) };
    this.events.push(event);
    return event;
  }

  private getOwnedReceipt(ownerId: string, receiptId: string) {
    const receipt = this.receipts.get(receiptId);
    return receipt?.ownerId === ownerId ? receipt : null;
  }
}

export function validateEvidenceSha256(value: string): string {
  assertSha256(value);
  return value.toLowerCase();
}
