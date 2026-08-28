import crypto from "node:crypto";
import { RECOVERED_AGENT_PROFILES } from "../shared/axi";
import { PORTABILITY_MANIFEST } from "../shared/portabilityManifest";

type RecordFamilies = Record<string, Array<Record<string, unknown>>>;

function stable(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  return `{${Object.keys(value as Record<string, unknown>).sort().map(key => `${JSON.stringify(key)}:${stable((value as Record<string, unknown>)[key])}`).join(",")}}`;
}

function digest(value: unknown) {
  return crypto.createHash("sha256").update(stable(value)).digest("hex");
}

function safeAnchors(family: string, row: Record<string, unknown>) {
  if (family === "vault_documents") return { storageKey: row.storageKey ?? null, sha256Hash: row.sha256Hash ?? null, status: row.status ?? null, fileSize: row.fileSize ?? null, mimeType: row.mimeType ?? null };
  if (family === "forensic_events") return { eventHash: row.hash ?? null, previousHash: row.previousHash ?? null, action: row.action ?? null, entityType: row.entityType ?? null, entityId: row.entityId ?? null };
  if (family === "truth_ledger_entries") return { proofHash: row.proofHash ?? null, eventType: row.eventType ?? null, relatedDocumentId: row.relatedDocumentId ?? null };
  if (family === "meeting_transcripts") return { contentHash: row.contentHash ?? null, previousHash: row.previousHash ?? null, chainHash: row.chainHash ?? null, messageCount: row.messageCount ?? null };
  if (family === "external_tool_receipts") return { receiptHash: row.receiptHash ?? null, sourceSha256Hash: row.sourceSha256Hash ?? null, resultSha256Hash: row.resultSha256Hash ?? null, inputManifestHash: digest(row.inputManifest ?? null), parameterManifestHash: digest(row.parameterManifest ?? null), status: row.status ?? null };
  if (family === "agents") return { slug: row.slug ?? null, status: row.status ?? null };
  return { status: row.status ?? null };
}

export function buildPortabilityExportBundle(recordFamilies: RecordFamilies) {
  const familyManifests = PORTABILITY_MANIFEST.activeTables.map(family => {
    const rows = recordFamilies[family] ?? [];
    return { family, count: rows.length, records: rows.map(row => ({ id: row.id ?? null, recordDigest: digest(row), ...safeAnchors(family, row) })) };
  });
  const agentConfiguration = RECOVERED_AGENT_PROFILES.map(profile => ({ slug: profile.slug, name: profile.name, title: profile.title, division: profile.division, specialty: profile.specialty, configurationDigest: digest(profile), active: true }));
  const payload = { schemaVersion: PORTABILITY_MANIFEST.schemaVersion, manifestDigest: digest(PORTABILITY_MANIFEST), familyManifests, agentConfiguration, secretValuesIncluded: false as const, objectBytesIncluded: false as const, screenshotOrTranscriptLeadsActivated: false as const, dataMoved: false as const };
  return { ...payload, exportDigest: digest(payload) };
}
