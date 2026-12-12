import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-hive-worker-rocky-injection.patch";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-hive-worker-rocky-injection.patch",
    mimeType: "text/plain",
    classification: "internal",
    archiveReason: "Owner-authorized archival of the non-applied Hive worker Rocky source-packet injection patch draft",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-hive-worker-rocky-injection.patch",
    missionId: 450001,
    sprintId: 2250001,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      patchStatus: "draft-not-applied",
      sourceReceipt: "vault:4650001",
      evidenceBoundary: "Implementation draft only; no live cycle, technical validation, qualification, FEA, physical testing, patent conclusion, or release authorization.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
