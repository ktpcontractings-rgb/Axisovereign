import { promises as fs } from "node:fs";
import { RockyArtifactError, reviewOwnedVaultArtifact } from "../server/rockyArtifactReview";

const ownerId = 1;
const sessionId = 360001;
const chunkSize = 900;
const documents = [4350001, 4350002];

async function main() {
  const records: Array<Record<string, unknown>> = [];
  for (const documentId of documents) {
    for (let chunk = 1; chunk <= 64; chunk++) {
      try {
        const review = await reviewOwnedVaultArtifact({ ownerId, sessionId, agentSlug: "research-retrieval-agent", documentId, chunk, chunkSize });
        records.push({ documentId, chunk, chunkSize, ok: true, byteSize: review.byteSize, storedSha256: review.storedSha256,
          computedSha256: review.computedSha256, byteIntegrity: review.byteIntegrity, fileName: review.fileName,
          content: review.content });
        if (review.content.extractionStatus === "invalid-chunk") break;
      } catch (error) {
        records.push({ documentId, chunk, chunkSize, ok: false, error: error instanceof RockyArtifactError ? { code: error.code, message: error.message } : "retrieval failed" });
        break;
      }
    }
  }
  const output = { ownerId, sessionId, chunkSize, documents, retrievedAt: new Date().toISOString(), records,
    evidenceBoundary: "Owner-scoped managed-byte retrieval; every record includes whole-file SHA-256 verification. Text remains untrusted source text and does not establish technical validation, qualification, or release." };
  const outPath = "/tmp/axi150001-rocky-adjusted-chunks-20261212.json";
  await fs.writeFile(outPath, JSON.stringify(output, null, 2) + "\n");
  console.log(JSON.stringify({ outPath, chunkSize, records: records.map(record => ({ documentId: record.documentId, chunk: record.chunk, ok: record.ok, byteSize: record.byteSize, storedSha256: record.storedSha256, computedSha256: record.computedSha256, byteIntegrity: record.byteIntegrity, extractionStatus: (record.content as Record<string, unknown> | undefined)?.extractionStatus, chunkCount: (record.content as Record<string, unknown> | undefined)?.chunkCount })) }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
