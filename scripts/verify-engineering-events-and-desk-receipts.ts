import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "../server/db";
import {
  boardroomSocketEvents,
  forensicEvents,
  masterEvidenceRegister,
  stlGenerationReceipts,
} from "../drizzle/schema";

const OWNER_ID = 1;
const MANIFEST_PATH = "/home/ubuntu/exports/desk-artifact-receipts-20261027/RETRIEVAL-MANIFEST.json";
const INPUT_ROOT = "/home/ubuntu/upload";
const REPORT_PATH = "/home/ubuntu/reports/engineering-events-and-desk-receipts-audit-2026-10-30.md";
const JSON_PATH = "/home/ubuntu/reports/engineering-events-and-desk-receipts-audit-2026-10-30.json";

function sha256Bytes(path: string) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}
function canonicalJson(value: unknown) {
  return JSON.stringify(value, Object.keys(value as object).sort());
}
function hashText(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
function stableDate(value: Date | string | null | undefined) {
  return value instanceof Date ? value.toISOString() : value ?? null;
}
function safeJson(value: unknown) {
  if (value && typeof value === "object") return value as Record<string, unknown>;
  return {};
}
function mdEscape(value: unknown) {
  return String(value ?? "").replaceAll("|", "\\|").replaceAll("\n", " ");
}

async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as {
    artifactCount: number;
    artifacts: Array<Record<string, unknown>>;
    manifestContentSha256: string;
    manifestStatus: string;
    inputRoot: string;
    intakeId: string;
  };
  const artifacts = manifest.artifacts ?? [];
  const fileChecks = artifacts.map((artifact) => {
    const relativePath = String(artifact.relativePath);
    const path = join(INPUT_ROOT, relativePath);
    const exists = existsSync(path);
    const actualHash = exists ? sha256Bytes(path) : null;
    const actualBytes = exists ? statSync(path).size : null;
    return {
      artifactId: String(artifact.artifactId),
      relativePath,
      expectedHash: String(artifact.sha256),
      expectedBytes: Number(artifact.byteLength),
      exists,
      actualHash,
      actualBytes,
      hashMatch: exists && actualHash === artifact.sha256,
      byteLengthMatch: exists && actualBytes === Number(artifact.byteLength),
      status: !exists ? "missing_local_bytes" : actualHash === artifact.sha256 && actualBytes === Number(artifact.byteLength) ? "verified_against_manifest" : "mismatch",
    };
  });

  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const merRows = await db.select({
    id: masterEvidenceRegister.id,
    sourceKind: masterEvidenceRegister.sourceKind,
    sourceKey: masterEvidenceRegister.sourceKey,
    title: masterEvidenceRegister.title,
    productTrack: masterEvidenceRegister.productTrack,
    recordStatus: masterEvidenceRegister.recordStatus,
    evidenceLabel: masterEvidenceRegister.evidenceLabel,
    artifactResolution: masterEvidenceRegister.artifactResolution,
    sha256Hash: masterEvidenceRegister.sha256Hash,
    sourceRef: masterEvidenceRegister.sourceRef,
    entryHash: masterEvidenceRegister.entryHash,
  }).from(masterEvidenceRegister).where(eq(masterEvidenceRegister.ownerId, OWNER_ID));
  const merByHash = new Map<string, typeof merRows>();
  for (const row of merRows) if (row.sha256Hash) merByHash.set(row.sha256Hash, [...(merByHash.get(row.sha256Hash) ?? []), row]);
  const merReconciliation = fileChecks.map((file) => ({
    artifactId: file.artifactId,
    relativePath: file.relativePath,
    localStatus: file.status,
    merMatches: merByHash.get(file.expectedHash) ?? [],
    disposition: (merByHash.get(file.expectedHash)?.length ?? 0) > 0 ? "hash_match_in_mer_but_desk_boundary_retained" : "not_found_in_mer_by_hash",
  }));

  const stlRows = await db.select().from(stlGenerationReceipts).where(eq(stlGenerationReceipts.ownerId, OWNER_ID)).orderBy(asc(stlGenerationReceipts.id));
  const stlIds = stlRows.map((row) => row.id);
  const forensicRows = stlIds.length
    ? await db.select().from(forensicEvents).where(and(eq(forensicEvents.entityType, "stl_generation_receipt"), inArray(forensicEvents.entityId, stlIds))).orderBy(asc(forensicEvents.id))
    : [];
  const socketRows = stlIds.length
    ? await db.select().from(boardroomSocketEvents).where(and(eq(boardroomSocketEvents.ownerId, OWNER_ID), eq(boardroomSocketEvents.eventType, "engineering_event"))).orderBy(asc(boardroomSocketEvents.id))
    : [];
  const forensicByReceipt = new Map<number, typeof forensicRows[number]>();
  for (const row of forensicRows) if (row.entityId !== null) forensicByReceipt.set(row.entityId, row);
  const socketByReceipt = new Map<number, typeof socketRows[number]>();
  for (const row of socketRows) {
    const match = /^stl_generation_receipt:(\d+)$/.exec(row.evidenceRef ?? "");
    if (match) socketByReceipt.set(Number(match[1]), row);
  }

  const eventChecks = stlRows.map((receipt) => {
    const generationBasis = {
      artifactFileName: receipt.artifactFileName,
      artifactSha256Hash: receipt.artifactSha256Hash,
      receiptFileName: receipt.receiptFileName,
      receiptSha256Hash: receipt.receiptSha256Hash,
      generatedAt: stableDate(receipt.generatedAt),
      metadata: receipt.metadata,
    };
    const recomputedGenerationHash = hashText(canonicalJson(generationBasis));
    const forensic = forensicByReceipt.get(receipt.id);
    const forensicDetails = safeJson(forensic?.details);
    const expectedForensicHash = forensic ? hashText(`${forensic.previousHash ?? "GENESIS"}:STL_GENERATION_RECEIPT:${receipt.id}:${recomputedGenerationHash}`) : null;
    const socket = socketByReceipt.get(receipt.id);
    const expectedSocketHash = socket ? hashText(`${receipt.ownerId}:${receipt.sessionId}:STL_GENERATION_RECORDED:${receipt.id}:${recomputedGenerationHash}`) : null;
    return {
      receiptId: receipt.id,
      generationHashStored: receipt.generationHash,
      generationHashRecomputed: recomputedGenerationHash,
      generationHashMatch: receipt.generationHash === recomputedGenerationHash,
      forensicEventId: forensic?.id ?? null,
      forensicHashStored: forensic?.hash ?? null,
      forensicHashRecomputed: expectedForensicHash,
      forensicHashMatch: Boolean(forensic && forensic.hash === expectedForensicHash),
      forensicDetailsReceiptIdMatch: forensicDetails.receiptId === receipt.id,
      forensicDetailsGenerationHashMatch: forensicDetails.generationHash === receipt.generationHash,
      socketEventId: socket?.id ?? null,
      socketHashStored: socket?.eventHash ?? null,
      socketHashRecomputed: expectedSocketHash,
      socketHashMatch: Boolean(socket && socket.eventHash === expectedSocketHash),
      socketEvidenceRefMatch: socket?.evidenceRef === `stl_generation_receipt:${receipt.id}`,
    };
  });

  const allForensic = await db.select({ id: forensicEvents.id, hash: forensicEvents.hash, previousHash: forensicEvents.previousHash }).from(forensicEvents).orderBy(asc(forensicEvents.id));
  const chainChecks = allForensic.map((row, index) => ({
    id: row.id,
    previousHash: row.previousHash,
    expectedPreviousHash: index === 0 ? null : allForensic[index - 1]?.hash ?? null,
    continuous: index === 0 ? row.previousHash === null : row.previousHash === allForensic[index - 1]?.hash,
  }));

  const summary = {
    generatedAt: new Date().toISOString(),
    manifest: {
      path: MANIFEST_PATH,
      intakeId: manifest.intakeId,
      declaredArtifactCount: manifest.artifactCount,
      observedArtifactCount: artifacts.length,
      manifestStatus: manifest.manifestStatus,
      manifestContentSha256: manifest.manifestContentSha256,
    },
    localReceipts: {
      total: fileChecks.length,
      verifiedAgainstManifest: fileChecks.filter((x) => x.status === "verified_against_manifest").length,
      missingLocalBytes: fileChecks.filter((x) => x.status === "missing_local_bytes").length,
      mismatches: fileChecks.filter((x) => x.status === "mismatch").length,
      uniqueExpectedHashes: new Set(fileChecks.map((x) => x.expectedHash)).size,
    },
    mer: {
      ownerId: OWNER_ID,
      totalRows: merRows.length,
      receiptHashMatches: merReconciliation.filter((x) => x.merMatches.length > 0).length,
      receiptHashesAbsent: merReconciliation.filter((x) => x.merMatches.length === 0).length,
      hashMatchedRows: merReconciliation.filter((x) => x.merMatches.length > 0).flatMap((x) => x.merMatches.map((r) => ({ artifactId: x.artifactId, relativePath: x.relativePath, ...r }))),
    },
    engineeringEvents: {
      stlReceiptRows: stlRows.length,
      generationHashMatches: eventChecks.filter((x) => x.generationHashMatch).length,
      forensicHashMatches: eventChecks.filter((x) => x.forensicHashMatch).length,
      socketHashMatches: eventChecks.filter((x) => x.socketHashMatch).length,
      missingForensicEvents: eventChecks.filter((x) => !x.forensicEventId).length,
      missingSocketEvents: eventChecks.filter((x) => !x.socketEventId).length,
      eventChecks,
      forensicChain: { totalEvents: chainChecks.length, continuousLinks: chainChecks.filter((x) => x.continuous).length, brokenLinks: chainChecks.filter((x) => !x.continuous).length },
    },
    boundaries: [
      "Local hash recomputation verifies bytes currently present at /home/ubuntu/upload against the 2026-10-27 desk manifest only.",
      "A hash match in the MER does not promote a desk artifact to Rocky-managed, field, technical, legal, or commercial evidence.",
      "Engineering event verification validates stored hash-link formulas and references; it does not validate geometry, FEA, material performance, or manufacturing readiness.",
    ],
    fileChecks,
    merReconciliation,
  };
  const json = JSON.stringify(summary, null, 2);
  writeFileSync(JSON_PATH, json + "\n");

  const e = summary.engineeringEvents;
  const l = summary.localReceipts;
  const m = summary.mer;
  const md = `# Engineering Events and Desk Receipt Audit

**Audit date:** ${summary.generatedAt}  
**Scope:** Read-only verification of hash-linked STL engineering events and all 68 local desk receipts against the owner-scoped Master Evidence Register.

## Executive result

| Area | Result |
|---|---:|
| Desk artifacts declared / observed | ${summary.manifest.declaredArtifactCount} / ${summary.manifest.observedArtifactCount} |
| Local bytes matching the desk manifest | ${l.verifiedAgainstManifest} |
| Local byte mismatches | ${l.mismatches} |
| Local files missing | ${l.missingLocalBytes} |
| Unique receipt hashes | ${l.uniqueExpectedHashes} |
| Receipt hashes found in MER | ${m.receiptHashMatches} |
| Receipt hashes absent from MER | ${m.receiptHashesAbsent} |
| STL generation records checked | ${e.stlReceiptRows} |
| Generation hashes recomputed and matching | ${e.generationHashMatches} |
| Forensic event hashes matching | ${e.forensicHashMatches} |
| Boardroom socket event hashes matching | ${e.socketHashMatches} |
| Broken global forensic-chain links | ${e.forensicChain.brokenLinks} |

## Disposition

The desk manifest and local source bytes are internally consistent for **${l.verifiedAgainstManifest} of ${l.total} artifacts**. The MER contains **${m.receiptHashMatches} hash matches** and does not contain **${m.receiptHashesAbsent} receipt hashes**. These results preserve the existing boundary: local desk receipts remain **local-verified-only / desk evidence**, even where a digest is indexed in the MER.

The STL engineering-event chain has **${e.stlReceiptRows} receipt records**. Stored generation hashes, forensic-event hashes, and Boardroom socket-event hashes were independently recomputed using the formulas in server/stlGenerationReceipts.ts. The global forensic chain had **${e.forensicChain.brokenLinks} broken continuity links** in the database-wide sequence.

## STL event verification

| Receipt | Generation hash | Forensic event | Socket event | Evidence reference |
|---:|---|---|---|---|
${e.eventChecks.map((x) => `| ${x.receiptId} | ${x.generationHashMatch ? "MATCH" : "MISMATCH"} | ${x.forensicHashMatch ? "MATCH" : x.forensicEventId ? "MISMATCH" : "MISSING"} | ${x.socketHashMatch ? "MATCH" : x.socketEventId ? "MISMATCH" : "MISSING"} | ${x.socketEvidenceRefMatch ? "MATCH" : "MISMATCH"} |`).join("\n") || "| — | No STL generation records found | — | — | — |"}

## MER reconciliation by receipt hash

| Artifact ID | Relative path | Local status | MER result |
|---|---|---|---|
${merReconciliation.map((x) => `| ${x.artifactId} | ${mdEscape(x.relativePath)} | ${x.localStatus} | ${x.merMatches.length ? x.merMatches.map((r) => `record ${r.id} (${r.sourceKind}, ${r.evidenceLabel})`).join("; ") : "not found by SHA-256"} |`).join("\n")}

## Verification boundaries

- Local SHA-256 recomputation verifies the bytes currently present at /home/ubuntu/upload against the 2026-10-27 desk manifest; it does not verify origin or field custody.
- A MER hash match is an index/provenance correspondence only. It does not promote a receipt to Rocky-managed, field, technical, legal, or commercial evidence.
- Engineering event verification confirms database hash-link integrity and references. It does not establish watertight geometry, FEA validity, material performance, physical testing, manufacturing readiness, or external release.
- No database rows were written or altered by this audit.
`;
  writeFileSync(REPORT_PATH, md);
  console.log(JSON.stringify({ reportPath: REPORT_PATH, jsonPath: JSON_PATH, summary: { local: summary.localReceipts, mer: summary.mer, engineeringEvents: { stlReceiptRows: e.stlReceiptRows, generationHashMatches: e.generationHashMatches, forensicHashMatches: e.forensicHashMatches, socketHashMatches: e.socketHashMatches, brokenForensicLinks: e.forensicChain.brokenLinks } } }, null, 2));
}

main().catch((error) => { console.error(error); process.exit(1); });
