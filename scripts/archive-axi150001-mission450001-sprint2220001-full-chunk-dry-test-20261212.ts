import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-mission450001-sprint2220001-full-chunk-dry-test-20261212.md";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-mission450001-sprint2220001-full-chunk-dry-test-20261212.md",
    mimeType: "text/markdown",
    classification: "internal",
    archiveReason: "Owner-authorized archival of non-mutating full-chunk specialist-ingestion dry test for Mission 450001 Sprint 2220001",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-mission450001-sprint2220001-full-chunk-dry-test-20261212.md",
    missionId: 450001,
    sprintId: 2220001,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      testType: "non-mutating-specialist-ingestion-simulation",
      sourceReceipt: "vault:4650001",
      expectedChunks: 21,
      liveReviewTriggered: false,
      evidenceBoundary: "Packet completeness simulation only; no specialist review, technical validation, qualification, or release conclusion.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
