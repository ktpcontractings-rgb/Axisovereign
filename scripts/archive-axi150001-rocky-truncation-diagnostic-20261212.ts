import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-rocky-truncation-diagnostic-20261212.md";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-rocky-truncation-diagnostic-20261212.md",
    mimeType: "text/markdown",
    classification: "internal",
    archiveReason: "Owner-authorized archival of the Rocky artifact retrieval truncation diagnostic and bounded repair report",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-rocky-truncation-diagnostic-20261212.md",
    missionId: 420001,
    sprintId: 2130001,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      diagnostic: "rocky-artifact-truncation",
      evidenceBoundary: "Retrieval-contract diagnosis and code/test reliability repair only; no engineering validation, qualification, release, patent, clinical, or physical-performance conclusion.",
      supersedesNothing: true,
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
