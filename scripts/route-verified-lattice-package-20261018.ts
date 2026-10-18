import { createHash } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  agentCollaborationHandoffs,
  agents,
  boardroomMessages,
  forensicEvents,
  truthLedgerEntries,
} from "../drizzle/schema";
import { ENV } from "../server/_core/env";
import { getDb, getUserByOpenId, latestForensicHash } from "../server/db";

const PACKAGE_ID = "AXI-LATTICE-MATERIALS-EVIDENCE-20261018-v2";
const ARCHIVE_SHA256 = "85aeadca9265c83c8b5f6db449afa37dd6165946d6d8519b782578af938c1ae5";
const MANIFEST_SHA256 = "de61d6f81b771a9ea80eaa7c6098a0741f7b647b682dfa208db816394f8f4b2b";
const REPORT_SHA256 = "ae77dc1b095984b69d3234b3d3986800acba92f9a281a6bbd71ed56f07e22b33";
const REPORT_VAULT_ID = 3840003;
const BUNDLE_VAULT_ID = 3840004;
const SESSION_ID = 390001;
const SOURCE_REF = `verified-lattice-package-artifact-interpretation:${PACKAGE_ID}:${ARCHIVE_SHA256}:lattice-engineer`;

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner) throw new Error("Owner identity unavailable");
  const reviewer = (await db.select({ id: agents.id, slug: agents.slug, name: agents.name, status: agents.status })
    .from(agents)
    .where(and(eq(agents.slug, "lattice-engineer"), eq(agents.status, "active")))
    .limit(1))[0];
  if (!reviewer) throw new Error("Active lattice-engineer reviewer is unavailable");

  const existing = (await db.select({ id: agentCollaborationHandoffs.id, handoffHash: agentCollaborationHandoffs.handoffHash, status: agentCollaborationHandoffs.status })
    .from(agentCollaborationHandoffs)
    .where(and(eq(agentCollaborationHandoffs.ownerId, owner.id), eq(agentCollaborationHandoffs.sourceRef, SOURCE_REF)))
    .limit(1))[0];
  if (existing) {
    console.log(JSON.stringify({ reused: true, ownerId: owner.id, reviewer, handoffId: existing.id, handoffHash: existing.handoffHash, status: existing.status, sourceRef: SOURCE_REF }, null, 2));
    return;
  }

  const packet = JSON.stringify({
    packageId: PACKAGE_ID,
    packageVersion: "2.0.0",
    archiveVaultDocumentId: BUNDLE_VAULT_ID,
    reviewReportVaultDocumentId: REPORT_VAULT_ID,
    archiveSha256: ARCHIVE_SHA256,
    manifestSha256: MANIFEST_SHA256,
    reportSha256: REPORT_SHA256,
    packageArchiveIntegrity: "hash-verified generated internal package archive",
    packageBoundary: "Metadata-only package. The package contains no source bodies, raw Vault objects, private keys, CAD/STL/G-code, source code, credentials, storage keys, or URLs.",
    referencedArtifactState: "The package reports 44 managed-byte references, but this routing action does not retrieve or recompute those underlying artifact bytes.",
    scope: "Bounded lattice/materials interpretation of the two registered package artifacts and their provenance fields.",
    requestedAction: "Identify concrete source, geometry, material/process, and test links that should be resolved next; distinguish current facts, historical statements, package labels, and engineering assumptions.",
    requiredOutputs: [
      "A dated interpretation packet tied to the exact archive, manifest, and report hashes.",
      "A ranked list of the smallest next evidence-resolution actions.",
      "Explicit unresolved geometry, material/process, test, and source gaps.",
      "No topology, structural performance, manufacturing qualification, or commercial-readiness conclusion without primary evidence.",
    ],
    prohibitedActions: [
      "No source-byte retrieval outside separately authorized Rocky tooling.",
      "No code execution, geometry parsing, repair, fabrication, FEA, or physical testing.",
      "No technical approval, release authorization, licensing, external transfer, or Dynamic Root access.",
    ],
    approvalGranted: false,
    externalRelease: false,
  });
  const handoffHash = sha256(packet);
  const previousHash = await latestForensicHash();
  const persisted = await db.transaction(async tx => {
    const handoffId = Number((await tx.insert(agentCollaborationHandoffs).values({
      ownerId: owner.id,
      sessionId: SESSION_ID,
      fromAgentSlug: "sigma",
      toAgentSlug: reviewer.slug,
      collaborationType: "handoff",
      objective: `Bounded interpretation of verified ${PACKAGE_ID}; no qualification or release.`,
      packet,
      handoffHash,
      status: "proposed",
      sourceRef: SOURCE_REF,
    }))[0].insertId);
    const messageId = Number((await tx.insert(boardroomMessages).values({
      sessionId: SESSION_ID,
      userId: owner.id,
      agentId: reviewer.id,
      role: "system",
      sourceRef: SOURCE_REF,
      content: `[Route] ${PACKAGE_ID} has been routed to ${reviewer.name} (@${reviewer.slug}) for bounded lattice/materials interpretation. Archive SHA-256 ${ARCHIVE_SHA256}; manifest SHA-256 ${MANIFEST_SHA256}; report Vault #${REPORT_VAULT_ID}; bundle Vault #${BUNDLE_VAULT_ID}. Package hashes are verified; underlying referenced artifact bytes were not retrieved. Proposed handoff only: no technical approval, release, licensing, or external transfer.`,
    }))[0].insertId);
    const ledgerId = Number((await tx.insert(truthLedgerEntries).values({
      eventType: "custom",
      createdBy: owner.id,
      relatedDocumentId: REPORT_VAULT_ID,
      proofHash: handoffHash,
      description: `Proposed bounded lattice-engineer interpretation routed for ${PACKAGE_ID}; package archive/report hashes preserved; no qualification or release.`,
    }))[0].insertId);
    const details = { handoffId, messageId, ledgerId, packageId: PACKAGE_ID, reviewerSlug: reviewer.slug, archiveVaultDocumentId: BUNDLE_VAULT_ID, reportVaultDocumentId: REPORT_VAULT_ID, archiveSha256: ARCHIVE_SHA256, manifestSha256: MANIFEST_SHA256, reportSha256: REPORT_SHA256, packageHashVerified: true, sourceArtifactBytesRetrieved: false, approvalGranted: false, externalRelease: false };
    const forensicId = Number((await tx.insert(forensicEvents).values({
      action: "VERIFIED_LATTICE_PACKAGE_ROUTED_FOR_BOUNDED_INTERPRETATION",
      entityType: "agent_collaboration_handoff",
      entityId: handoffId,
      performedBy: owner.id,
      previousHash,
      hash: sha256(JSON.stringify({ previousHash: previousHash ?? null, details })),
      details,
    }))[0].insertId);
    return { handoffId, messageId, ledgerId, forensicId };
  });
  console.log(JSON.stringify({ reused: false, ownerId: owner.id, reviewer, packageId: PACKAGE_ID, sourceRef: SOURCE_REF, handoffHash, ...persisted, status: "proposed", packageHashVerified: true, sourceArtifactBytesRetrieved: false, approvalGranted: false, externalRelease: false }, null, 2));
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
