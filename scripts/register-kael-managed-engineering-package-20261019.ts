import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { and, desc, eq } from "drizzle-orm";
import { boardroomSessions, masterEvidenceRegister, vaultDocuments } from "../drizzle/schema";
import {
  appendForensicEvent,
  appendLedgerEntry,
  getDb,
  getUserByOpenId,
  latestForensicHash,
  MASTER_EVIDENCE_REGISTER_VERSION,
} from "../server/db";
import { ENV } from "../server/_core/env";
import { reviewOwnedVaultArtifact } from "../server/rockyArtifactReview";
import { storagePut } from "../server/storage";

const ROOT = "/home/ubuntu/hive-cc-recovery";
const CONCEPT = "/home/ubuntu/exports/axi-internal-lattice-concept-2026-10-18";
const OUTPUT = "/home/ubuntu/exports/kael-managed-engineering-package-2026-10-19";
const PACKAGE_ID = "AXI-SCAD-BOUNDED-LATTICE-20261019-v3";
const MAX_BYTES = 25 * 1024 * 1024;

const files = [
  { role: "stl_geometry", fileName: "axi_lattice_coupon_v0_1_concept.stl", path: `${CONCEPT}/geometry/axi_lattice_coupon_v0_1_concept.stl`, mime: "model/stl", productLine: "lattice" as const },
  { role: "scad_source", fileName: "axi_lattice_coupon_v0_1.scad", path: `${CONCEPT}/source/axi_lattice_coupon_v0_1.scad`, mime: "text/plain", productLine: "lattice" as const },
  { role: "fea_template", fileName: "FEA_INPUT_TEMPLATE.inp", path: `${CONCEPT}/fea/FEA_INPUT_TEMPLATE.inp`, mime: "text/plain", productLine: "materials" as const },
  { role: "material_card", fileName: "ti-6al-4v-study-card-v1.json", path: `${ROOT}/engineering/ti-6al-4v-study-card-v1.json`, mime: "application/json", productLine: "materials" as const },
  { role: "mesh_acceptance", fileName: "mesh-acceptance-v1.json", path: `${ROOT}/engineering/mesh-acceptance-v1.json`, mime: "application/json", productLine: "materials" as const },
  { role: "compression_boundary_conditions", fileName: "compression-boundary-conditions-v1.json", path: `${ROOT}/engineering/compression-boundary-conditions-v1.json`, mime: "application/json", productLine: "materials" as const },
  { role: "mesh_convergence_plan", fileName: "mesh-convergence-plan-v1.json", path: `${ROOT}/engineering/mesh-convergence-plan-v1.json`, mime: "application/json", productLine: "materials" as const },
];

const sha = (bytes: Buffer | Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");

async function main() {
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  const db = await getDb();
  if (!owner || owner.role !== "admin" || !db) throw new Error("Owner-admin database required.");
  const session = (await db.select({ id: boardroomSessions.id }).from(boardroomSessions)
    .where(and(eq(boardroomSessions.userId, owner.id), eq(boardroomSessions.isActive, true)))
    .orderBy(desc(boardroomSessions.updatedAt)).limit(1))[0];
  if (!session) throw new Error("Active owner conversation required for Rocky retrieval.");

  const prepared = [] as Array<typeof files[number] & { bytes: Buffer; sha256: string }>;
  for (const file of files) {
    const bytes = await readFile(file.path);
    if (!bytes.length || bytes.length > MAX_BYTES) throw new Error(`${file.fileName} exceeds the bounded 25-MB engineering package limit.`);
    prepared.push({ ...file, bytes, sha256: sha(bytes) });
  }

  const manifest = {
    packageId: PACKAGE_ID,
    version: "1.0.0",
    classification: "internal-only",
    ownerId: owner.id,
    createdAtUtc: new Date().toISOString(),
    purpose: "Kael bounded lattice package review: STL watertightness, SCAD/FEA consistency, and controlled internal-study readiness.",
    mandatoryEvidenceLabel: "Byte-integrity verified; technical claim unvalidated — pending FEA correlation and physical test data.",
    noExternalRelease: true,
    noExecution: true,
    noManufacturingQualification: true,
    files: prepared.map(({ role, fileName, bytes, sha256, productLine, ...rest }) => ({ role, fileName, bytes: bytes.length, sha256, productLine, ...rest })),
  };
  const manifestBytes = Buffer.from(JSON.stringify(manifest, null, 2) + "\n");
  const manifestHash = sha(manifestBytes);
  const allFiles = [...prepared, { role: "package_manifest", fileName: "MANIFEST-KAEL.json", path: "", mime: "application/json", productLine: "lattice" as const, bytes: manifestBytes, sha256: manifestHash }];

  const documents: Array<{ id: number; role: string; fileName: string; sha256: string; bytes: number; rocky: unknown }> = [];
  for (const file of allFiles) {
    const sourceRef = `kael-managed-package:${PACKAGE_ID}:${file.role}`;
    const existing = (await db.select({ id: vaultDocuments.id, sha256Hash: vaultDocuments.sha256Hash, fileName: vaultDocuments.fileName, fileSizeBytes: vaultDocuments.fileSizeBytes })
      .from(vaultDocuments).where(and(eq(vaultDocuments.uploadedBy, owner.id), eq(vaultDocuments.sourceRef, sourceRef))).limit(1))[0];
    let documentId: number;
    if (existing) {
      if (existing.sha256Hash !== file.sha256 || Number(existing.fileSizeBytes) !== file.bytes.length) throw new Error(`Managed package hash conflict for ${file.fileName}.`);
      documentId = existing.id;
    } else {
      const stored = await storagePut(`${owner.id}-kael-engineering/${PACKAGE_ID}/${file.sha256}/${file.fileName}`, file.bytes, file.mime);
      documentId = Number((await db.insert(vaultDocuments).values({
        fileName: file.fileName,
        fileType: file.mime,
        fileSizeBytes: file.bytes.length,
        sha256Hash: file.sha256,
        storageKey: stored.key,
        storageUrl: stored.url,
        objectAvailability: "managed",
        classification: "internal",
        status: "pending",
        sourceRef,
        metadata: { packageId: PACKAGE_ID, version: "1.0.0", role: file.role, noExecution: true, noExternalRelease: true, technicalClaimsValidated: false },
        uploadedBy: owner.id,
      }))[0].insertId);
    }
    const rocky = await reviewOwnedVaultArtifact({ ownerId: owner.id, sessionId: session.id, agentSlug: "research-retrieval-agent", documentId });
    if (rocky.byteIntegrity !== "match" || rocky.computedSha256 !== file.sha256) throw new Error(`Rocky SHA-256 mismatch for ${file.fileName}.`);
    const memberHashes = (file as { memberHashes?: Record<string, string> }).memberHashes;
    if (memberHashes) {
      const members = (rocky.content as { archive?: { members?: Array<{ name: string; computedSha256?: string }> } }).archive?.members ?? [];
      for (const [name, expectedHash] of Object.entries(memberHashes)) {
        const member = members.find(candidate => candidate.name === name);
        if (!member || member.computedSha256 !== expectedHash) throw new Error(`Rocky inner-member SHA-256 mismatch for ${name}.`);
      }
    }
    documents.push({ id: documentId, role: file.role, fileName: file.fileName, sha256: file.sha256, bytes: file.bytes.length, rocky: { byteIntegrity: rocky.byteIntegrity, computedSha256: rocky.computedSha256, extractionStatus: rocky.content.extractionStatus } });

    const sourceKey = `vault_document:${documentId}`;
    const existingRegister = (await db.select({ id: masterEvidenceRegister.id }).from(masterEvidenceRegister)
      .where(and(eq(masterEvidenceRegister.ownerId, owner.id), eq(masterEvidenceRegister.registerVersion, MASTER_EVIDENCE_REGISTER_VERSION), eq(masterEvidenceRegister.sourceKey, sourceKey))).limit(1))[0];
    const registerBase = {
      ownerId: owner.id,
      registerVersion: MASTER_EVIDENCE_REGISTER_VERSION,
      sourceKind: "vault_document",
      sourceId: documentId,
      sourceKey,
      sourceOriginalRecordId: file.sha256,
      artifactResolution: "managed_bytes_available" as const,
      title: `${PACKAGE_ID} / ${file.fileName}`,
      sourceFamily: "kael_bounded_engineering_package",
      productLine: file.productLine,
      productTrack: file.productLine,
      recordStatus: "pending_review" as const,
      evidenceLabel: "byte_integrity_verified_claim_unvalidated" as const,
      artifactVaultDocumentId: documentId,
      sha256Hash: file.sha256,
      sourceRef,
      classification: "internal",
      notes: "Rocky retrieved managed bytes and recomputed SHA-256. Package is for bounded internal review only; no certification, qualification, manufacturing, execution, or external release is implied.",
      createdBy: owner.id,
    };
    const entryHash = sha(JSON.stringify(registerBase));
    if (existingRegister) await db.update(masterEvidenceRegister).set({ ...registerBase, entryHash }).where(eq(masterEvidenceRegister.id, existingRegister.id));
    else await db.insert(masterEvidenceRegister).values({ ...registerBase, entryHash });
  }

  const previousHash = await latestForensicHash();
  const details = { packageId: PACKAGE_ID, manifestHash, ownerId: owner.id, sessionId: session.id, documents, rockyRecomputedAll: true, sourceBytesCopied: true, sourceExecuted: false, technicalClaimsValidated: false, externalReleaseAuthorized: false };
  const forensicHash = sha(`${previousHash ?? "GENESIS"}:KAEL_MANAGED_ENGINEERING_PACKAGE_REGISTERED:${JSON.stringify(details)}`);
  const forensicId = await appendForensicEvent({ action: "KAEL_MANAGED_ENGINEERING_PACKAGE_REGISTERED", entityType: "vault_document", entityId: documents[0].id, hash: forensicHash, previousHash, performedBy: owner.id, details });
  const ledgerId = await appendLedgerEntry({ eventType: "verification", description: `Rocky uploaded and rehashed ${documents.length} files in ${PACKAGE_ID}; bytes match the manifest. Internal review only; no engineering qualification or release.`, proofHash: manifestHash, relatedDocumentId: documents[0].id, createdBy: owner.id });
  const receipt = { registeredAtUtc: new Date().toISOString(), packageId: PACKAGE_ID, manifestHash, ownerId: owner.id, sessionId: session.id, documents, forensicId, ledgerId, sourceBytesCopied: true, rockyRecomputedAll: true, technicalClaimsValidated: false, externalReleaseAuthorized: false };
  await mkdir("/home/ubuntu/exports", { recursive: true });
  await writeFile(`${OUTPUT}-registration-receipt.json`, JSON.stringify(receipt, null, 2) + "\n");
  console.log(JSON.stringify(receipt, null, 2));
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
