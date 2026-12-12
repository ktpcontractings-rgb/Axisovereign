import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-lattice-engineer-review-extraction-20261212.md";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-lattice-engineer-review-extraction-20261212.md",
    mimeType: "text/markdown",
    classification: "internal",
    archiveReason: "Owner-authorized archival of the persisted Lattice Engineer review extraction for Order 150001",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-lattice-engineer-review-extraction-20261212.md",
    missionId: 390001,
    sprintId: 2010001,
    handoffId: 6810012,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      reviewExtraction: true,
      evidenceBoundary: "Persisted review extraction and managed-byte custody only; incomplete packet does not establish technical validation, qualification, safety, legal sufficiency, or release authorization.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
