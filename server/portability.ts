import { createHash } from "node:crypto";
import { PORTABILITY_MANIFEST } from "../shared/portabilityManifest";
import { SOURCE_BACKED_AGENT_PROFILES } from "../shared/axi";
const canonical = (value: unknown): string => value === null || typeof value !== "object" ? JSON.stringify(value) : Array.isArray(value) ? `[${value.map(canonical).join(",")}]` : `{${Object.entries(value as Record<string, unknown>).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
const sha = (value: unknown) => createHash("sha256").update(canonical(value)).digest("hex");
const safeMetadata = (record: Record<string, unknown>) => Object.fromEntries(Object.entries(record).filter(([key]) => /^(id|[a-zA-Z]*Id|[a-zA-Z]*Hash|sha256Hash|storageKey|fileName|fileSize|fileSizeBytes|mimeType|fileType|status|createdAt|updatedAt)$/.test(key)));
export function buildPortabilityExportBundle(records: Record<string, unknown[]>) {
  const familyManifests = PORTABILITY_MANIFEST.activeTables.map(family => {
    const entries = (records[family] ?? []).map(record => safeMetadata(record as Record<string, unknown>));
    return { family, recordCount: entries.length, records: entries, digest: sha(entries) };
  });
  const agentConfiguration = SOURCE_BACKED_AGENT_PROFILES.map(profile => ({ slug: profile.slug, name: profile.name, title: profile.title, division: profile.division, sourceEvidence: profile.sourceEvidence, operationalBoundary: profile.operationalBoundary, instructionHash: sha(profile.instruction) }));
  const basis = { manifestVersion: PORTABILITY_MANIFEST.schemaVersion, familyManifests, agentConfiguration, objectBytesIncluded: false, secretValuesIncluded: false, screenshotOrTranscriptLeadsActivated: false };
  return { ...basis, exportDigest: sha(basis) };
}
