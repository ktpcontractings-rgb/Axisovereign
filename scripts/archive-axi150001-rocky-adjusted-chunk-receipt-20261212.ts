import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-rocky-adjusted-chunk-receipt-20261212.md";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-rocky-adjusted-chunk-receipt-20261212.md",
    mimeType: "text/markdown",
    classification: "internal",
    archiveReason: "Owner-authorized archival of complete adjusted-buffer Rocky chunk retrieval receipts for Vault documents 4350001 and 4350002",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-rocky-adjusted-chunk-receipt-20261212.md",
    missionId: 450001,
    sprintId: 2160002,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      retrievalRepair: "adjusted-text-chunk-buffer",
      chunkSize: 900,
      sourceVaultDocuments: [4350001, 4350002],
      evidenceBoundary: "Complete owner-scoped byte/hash/chunk receipt only; source text remains untrusted and does not establish engineering validation, qualification, physical performance, patent readiness, or release.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
