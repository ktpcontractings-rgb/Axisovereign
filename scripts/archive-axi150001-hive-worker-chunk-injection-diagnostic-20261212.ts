import { promises as fs } from "node:fs";
import { archiveToVault } from "../server/vaultArchival";

async function main() {
  const sourcePath = "/home/ubuntu/hive-cc-recovery/docs/axi-150001-hive-worker-chunk-injection-diagnostic-20261212.md";
  const bytes = await fs.readFile(sourcePath);
  const receipt = await archiveToVault({
    ownerId: 1,
    bytes,
    fileName: "axi-150001-hive-worker-chunk-injection-diagnostic-20261212.md",
    mimeType: "text/markdown",
    classification: "internal",
    archiveReason: "Owner-authorized archival of the Mission 450001 Sprint 2250001 Hive chunk-payload injection diagnostic",
    sourcePath,
    sourceRef: "local-project-doc:docs/axi-150001-hive-worker-chunk-injection-diagnostic-20261212.md",
    missionId: 450001,
    sprintId: 2250001,
    metadata: {
      project: "hive-cc-recovery",
      order: "150001",
      diagnosticType: "hive-worker-source-payload-injection",
      sourceReceipt: "vault:4650001",
      codeInspectionOnly: true,
      evidenceBoundary: "Configuration diagnosis only; no live review, technical validation, qualification, FEA, physical testing, patent conclusion, or release authorization.",
    },
  });
  console.log(JSON.stringify(receipt, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
