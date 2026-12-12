import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-sprint-2010001-recoverable-field-matrix-20261212.md";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-sprint-2010001-recoverable-field-matrix-20261212.md",
    mimeType: "text/markdown",
    classification: "internal",
    archiveReason: "Owner-authorized archival of the recoverable field-by-field review matrix for sprint 2010001",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-sprint-2010001-recoverable-field-matrix-20261212.md",
    missionId: 390001,
    sprintId: 2010001,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      reviewMatrix: true,
      evidenceBoundary: "Recoverable planning-review matrix only; incomplete persisted specialist packets remain open and no technical validation, qualification, safety, legal sufficiency, or release authorization is established.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
