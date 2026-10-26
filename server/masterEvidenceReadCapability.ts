import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { masterEvidenceRegister } from "../drizzle/schema";
import { getDb } from "./db";

export const MER_DOMAINS = ["lattice", "materials", "cryptographic", "medical", "inspection", "secure_documents"] as const;
export type MerDomain = (typeof MER_DOMAINS)[number];

export const MER_APPROVED_FIELDS = [
  "record_id",
  "original_record_id",
  "timestamp",
  "evidence_classification",
  "proof_hash",
  "linked_artifact_id",
  "source_family",
  "product_track",
  "record_status",
] as const;
export type MerApprovedField = (typeof MER_APPROVED_FIELDS)[number];

export type MerReadInput = {
  recordId: number;
  historicalOriginalRecordId?: string;
  historicalClaimType?: "current_record" | "historical_import";
  sourceOccurredOn?: string;
  requestedFields?: MerApprovedField[];
};

export type MerReadResult = {
  ok: true;
  source: "master_evidence_register";
  requestId: string;
  authorization: "owner_scoped_domain_read_only";
  domain: MerDomain;
  record: Record<string, unknown>;
} | {
  ok: false;
  source: "master_evidence_register";
  requestId: string;
  error: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST";
  message: string;
  referral?: { recommendedAgentSlug: string; reason: string };
};

/**
 * Explicit scopes are intentionally narrower than the full recovered roster.
 * Cross-domain agents must refer the request instead of reading another track.
 */
export const AGENT_MER_DOMAIN_SCOPES: Readonly<Record<string, readonly MerDomain[]>> = {
  sigma: ["cryptographic", "medical"],
  archimedes: ["cryptographic"],
  "lattice-engineer": ["lattice", "materials"],
  "lattice-engineering-agent": ["lattice", "materials"],
  "fea-simulation-engineer": ["lattice", "materials"],
  "metrology-qa-engineer": ["lattice", "materials", "inspection"],
  "additive-manufacturing-engineer": ["lattice", "materials"],
  "computational-am-scientist": ["lattice", "materials"],
  "molecular-engineer": ["materials"],
  "refractory-metallurgy-lead": ["materials"],
  "quantum-materials-integrator": ["materials", "cryptographic"],
  "stealth-materials": ["materials"],
  "electromagnetics-rf-engineer": ["cryptographic", "inspection"],
  "legal-ops-director": ["cryptographic", "secure_documents"],
  "research-retrieval-agent": ["secure_documents"],
  "drone-uas-specialist": ["inspection"],
  "structural-welding-engineer": ["inspection", "materials"],
  "visual-metrology-oversight-lead": ["inspection"],
  "robotics-automation-engineer": ["inspection"],
};

const REFERRAL_BY_DOMAIN: Record<MerDomain, string> = {
  lattice: "lattice-engineer",
  materials: "molecular-engineer",
  cryptographic: "archimedes",
  medical: "sigma",
  inspection: "metrology-qa-engineer",
  secure_documents: "research-retrieval-agent",
};

function validDate(value: string | undefined) {
  if (!value) return true;
  return /^20\d{2}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`));
}

function projectRecord(row: typeof masterEvidenceRegister.$inferSelect, requestedFields: MerApprovedField[]) {
  const values: Record<MerApprovedField, unknown> = {
    record_id: row.id,
    original_record_id: row.sourceOriginalRecordId,
    timestamp: row.sourceOccurredAt?.toISOString() ?? row.createdAt?.toISOString() ?? null,
    evidence_classification: row.evidenceLabel,
    proof_hash: row.sha256Hash ?? row.entryHash,
    linked_artifact_id: row.artifactVaultDocumentId,
    source_family: row.sourceFamily,
    product_track: row.productTrack,
    record_status: row.recordStatus,
  };
  return Object.fromEntries(requestedFields.map(field => [field, values[field]]));
}

export function merDomainForAgent(agentSlug: string): MerDomain[] {
  return [...(AGENT_MER_DOMAIN_SCOPES[agentSlug] ?? [])];
}

export function validateMerReadInput(input: MerReadInput) {
  if (!Number.isSafeInteger(input.recordId) || input.recordId <= 0) return "recordId must be a positive integer.";
  if (input.historicalOriginalRecordId !== undefined && (input.historicalOriginalRecordId.length < 1 || input.historicalOriginalRecordId.length > 128)) return "historicalOriginalRecordId must be 1–128 characters.";
  if (!validDate(input.sourceOccurredOn)) return "sourceOccurredOn must be a valid UTC date in YYYY-MM-DD format.";
  if (input.requestedFields && (input.requestedFields.length < 1 || input.requestedFields.length > MER_APPROVED_FIELDS.length || input.requestedFields.some(field => !MER_APPROVED_FIELDS.includes(field)))) return "requestedFields contains a field outside the approved metadata projection.";
  return null;
}

export async function readMasterEvidenceForAgent(userId: number, agentSlug: string, input: MerReadInput): Promise<MerReadResult> {
  const requestId = randomUUID();
  const validationError = validateMerReadInput(input);
  if (validationError) return { ok: false, source: "master_evidence_register", requestId, error: "BAD_REQUEST", message: validationError };
  const domains = merDomainForAgent(agentSlug);
  if (!domains.length) return { ok: false, source: "master_evidence_register", requestId, error: "FORBIDDEN", message: "This agent has no direct MER domain scope; use an internal referral to a domain owner." };

  const db = await getDb();
  if (!db) return { ok: false, source: "master_evidence_register", requestId, error: "NOT_FOUND", message: "The Master Evidence Register is unavailable." };
  const row = (await db.select().from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.id, input.recordId), eq(masterEvidenceRegister.ownerId, userId))).limit(1))[0];
  if (!row) return { ok: false, source: "master_evidence_register", requestId, error: "NOT_FOUND", message: "No owner-scoped MER record exists for this exact record ID." };
  if (!domains.includes(row.productTrack)) {
    const recommendedAgentSlug = REFERRAL_BY_DOMAIN[row.productTrack];
    return {
      ok: false,
      source: "master_evidence_register",
      requestId,
      error: "FORBIDDEN",
      message: `Cross-domain MER read denied. This record belongs to the ${row.productTrack} track; refer it to the domain owner instead of reading across the boundary.`,
      referral: { recommendedAgentSlug, reason: `Record ${row.id} is classified as ${row.productTrack}; ${agentSlug} is scoped to ${domains.join(", ")}.` },
    };
  }
  if (input.historicalClaimType === "historical_import" && !row.sourceOriginalRecordId) return { ok: false, source: "master_evidence_register", requestId, error: "NOT_FOUND", message: "The requested historical-import claim has no preserved original record identifier." };
  if (input.historicalOriginalRecordId && row.sourceOriginalRecordId !== input.historicalOriginalRecordId) return { ok: false, source: "master_evidence_register", requestId, error: "NOT_FOUND", message: "The exact historical original-record parameter does not match this MER record." };
  if (input.sourceOccurredOn && row.sourceOccurredAt?.toISOString().slice(0, 10) !== input.sourceOccurredOn) return { ok: false, source: "master_evidence_register", requestId, error: "NOT_FOUND", message: "The exact source date parameter does not match this MER record." };

  const fields = input.requestedFields ?? [...MER_APPROVED_FIELDS];
  return { ok: true, source: "master_evidence_register", requestId, authorization: "owner_scoped_domain_read_only", domain: row.productTrack, record: projectRecord(row, fields) };
}
