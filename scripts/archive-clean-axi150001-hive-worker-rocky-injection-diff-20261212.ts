import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-hive-worker-rocky-injection-clean.patch";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-hive-worker-rocky-injection-clean.patch",
    mimeType: "text/plain",
    classification: "internal",
    archiveReason: "Owner-authorized archival of the clean git-apply-valid Hive worker Rocky source-packet injection diff",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-hive-worker-rocky-injection-clean.patch",
    missionId: 450001,
    sprintId: 2250001,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      patchStatus: "clean-diff-not-applied",
      sourceReceipt: "vault:4650001",
      validation: "git apply --check passed; temporary applied-copy focused Hive suite 19/19 passed",
      evidenceBoundary: "Implementation diff only; no live cycle, technical validation, qualification, FEA, physical testing, patent conclusion, or release authorization.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
