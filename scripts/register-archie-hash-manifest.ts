import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { getDb, getUserByOpenId, latestForensicHash, appendForensicEvent, appendLedgerEntry, MASTER_EVIDENCE_REGISTER_VERSION } from "../server/db";
import { ENV } from "../server/_core/env";
import { masterEvidenceRegister } from "../drizzle/schema";
import { and, eq } from "drizzle-orm";

type ManifestRecord = {
  path: string;
  fileName: string;
  bytes: number;
  sha256: string;
  productLine: "lattice" | "materials" | "cryptographic" | "medical" | "inspection" | "secure_documents";
  sourceFamily: string;
  evidenceLabel: "byte_integrity_verified_claim_unvalidated";
  mandatoryBoundary: string;
  executed: boolean;
  technicalValidation: boolean;
  externalReleaseAuthorized: boolean;
};

type Manifest = {
  manifestType: string;
  agent: string;
  classification: string;
  mandatoryEvidenceLabel: string;
  records: ManifestRecord[];
};

function entryHash(entry: Record<string, unknown>) {
  return createHash("sha256").update(JSON.stringify(entry)).digest("hex");
}

function stableSourceId(sha256: string) {
  return Number.parseInt(sha256.slice(0, 8), 16) % 2_000_000_000;
}

async function main() {
  const manifestPath = process.argv[2];
  if (!manifestPath) throw new Error("Usage: tsx scripts/register-archie-hash-manifest.ts <manifest.json>");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Manifest;
  if (manifest.manifestType !== "ARCHIE_LEGACY_ENGINEERING_SHA256_MANIFEST" || manifest.agent !== "archie") {
    throw new Error("Manifest is not an Archimedes/Archie legacy engineering hash manifest.");
  }
  if (manifest.classification !== "internal-only") throw new Error("Only internal-only manifests may be registered by this script.");
  if (!manifest.records.length) throw new Error("Manifest contains no records.");

  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner) throw new Error("Owner account not found.");
  const db = await getDb();
  if (!db) throw new Error("Database unavailable.");

  let inserted = 0;
  let updated = 0;
  const registerIds: number[] = [];
  for (const record of manifest.records) {
    if (!/^[a-f0-9]{64}$/.test(record.sha256)) throw new Error(`Invalid SHA-256 for ${record.fileName}`);
    const sourceKey = `archie_local_hash:${record.sha256}`;
    const base = {
      ownerId: owner.id,
      registerVersion: MASTER_EVIDENCE_REGISTER_VERSION,
      sourceKind: "local_file_hash",
      sourceId: stableSourceId(record.sha256),
      sourceKey,
      sourceOriginalRecordId: record.sha256,
      sourceOccurredAt: undefined,
      artifactResolution: "unresolved_source" as const,
      title: record.fileName,
      sourceFamily: "archie_local_hash",
      productLine: record.productLine,
      productTrack: record.productLine,
      recordStatus: "pending_review" as const,
      evidenceLabel: record.evidenceLabel,
      artifactVaultDocumentId: undefined,
      sha256Hash: record.sha256,
      sourceRef: record.path,
      classification: "internal",
      notes: `${record.mandatoryBoundary} Local source was hashed in the bounded Archimedes workspace; it was not copied into managed Vault storage, executed, simulated, manufactured, certified, or released.`,
      createdBy: owner.id,
    };
    const hash = entryHash(base);
    const existing = (await db.select({ id: masterEvidenceRegister.id }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, owner.id), eq(masterEvidenceRegister.registerVersion, MASTER_EVIDENCE_REGISTER_VERSION), eq(masterEvidenceRegister.sourceKey, sourceKey))).limit(1))[0];
    if (existing) {
      await db.update(masterEvidenceRegister).set({ ...base, entryHash: hash }).where(eq(masterEvidenceRegister.id, existing.id));
      registerIds.push(existing.id);
      updated++;
    } else {
      const result = await db.insert(masterEvidenceRegister).values({ ...base, entryHash: hash });
      const id = Number(result[0].insertId);
      registerIds.push(id);
      inserted++;
    }
  }

  const manifestHash = createHash("sha256").update(JSON.stringify(manifest)).digest("hex");
  const previousHash = await latestForensicHash();
  const eventHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:ARCHIE_LOCAL_HASH_MANIFEST_REGISTERED:${manifestHash}`).digest("hex");
  await appendForensicEvent({
    action: "ARCHIE_LOCAL_HASH_MANIFEST_REGISTERED",
    entityType: "master_evidence_register",
    entityId: registerIds[0],
    hash: eventHash,
    previousHash,
    performedBy: owner.id,
    details: { agent: "archie", manifestHash, recordCount: manifest.records.length, registerIds, productLines: [...new Set(manifest.records.map(record => record.productLine))], managedBytesCopied: false, technicalClaimsValidated: false, externalReleaseAuthorized: false },
  });
  await appendLedgerEntry({
    eventType: "custom",
    description: `Archie registered ${manifest.records.length} bounded local engineering SHA-256 records in the Master Evidence Register. Byte integrity is recorded; technical claims remain unvalidated pending FEA correlation and physical test data.`,
    proofHash: manifestHash,
    relatedDocumentId: null,
    createdBy: owner.id,
  });

  console.log(JSON.stringify({ manifestHash, recordCount: manifest.records.length, inserted, updated, registerIds, evidenceLabel: manifest.mandatoryEvidenceLabel, technicalClaimsValidated: false, externalReleaseAuthorized: false }, null, 2));
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
