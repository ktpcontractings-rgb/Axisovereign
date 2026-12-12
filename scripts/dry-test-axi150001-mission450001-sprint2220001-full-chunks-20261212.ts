import { promises as fs } from "node:fs";

type Receipt = {
  documentId: number; chunk: number; chunkSize: number; ok: boolean; byteSize?: number;
  storedSha256?: string; computedSha256?: string; byteIntegrity?: string;
  content?: { extractionStatus?: string; chunkCount?: number; excerpt?: string | null };
};

type Input = { ownerId: number; sessionId: number; chunkSize: number; records: Receipt[] };

const EXPECTED = new Map([[4350001, { chunks: 10, byteSize: 8765, sha256: "078fd813511d65a80cb9a298530f5adee5d040fc8023d5dfc648817b55cafe5a" }], [4350002, { chunks: 11, byteSize: 9152, sha256: "aefbd92bbfa315d5f34af5212061a901bd528106ffa5d11d949e5215c3f6a062" }]]);
const specialists = ["lattice-engineer", "dr-patricia-huang", "molecular-engineer"];

function fail(message: string): never { throw new Error(`DRY_TEST_FAIL: ${message}`); }

async function main() {
  const sourcePath = "/tmp/axi150001-rocky-adjusted-chunks-20261212.json";
  const input = JSON.parse(await fs.readFile(sourcePath, "utf8")) as Input;
  if (input.ownerId !== 1 || input.sessionId !== 360001 || input.chunkSize !== 900) fail("receipt owner/session/chunk-size contract mismatch");
  const content = input.records.filter(record => record.ok && record.content?.extractionStatus === "text");
  if (content.length !== 21) fail(`expected 21 content chunks, received ${content.length}`);
  for (const [documentId, expected] of EXPECTED) {
    const rows = content.filter(record => record.documentId === documentId).sort((a, b) => a.chunk - b.chunk);
    if (rows.length !== expected.chunks) fail(`Vault ${documentId} expected ${expected.chunks} chunks, received ${rows.length}`);
    const numbers = rows.map(row => row.chunk);
    if (new Set(numbers).size !== expected.chunks || numbers.some((number, index) => number !== index + 1)) fail(`Vault ${documentId} has a chunk gap or duplicate`);
    if (rows.some(row => row.chunkSize !== 900 || row.byteSize !== expected.byteSize || row.storedSha256 !== expected.sha256 || row.computedSha256 !== expected.sha256 || row.byteIntegrity !== "match" || row.content?.chunkCount !== expected.chunks)) fail(`Vault ${documentId} has an integrity or chunk-count mismatch`);
    if (rows.some(row => typeof row.content?.excerpt !== "string" || !row.content.excerpt.trim())) fail(`Vault ${documentId} has an empty content chunk`);
  }
  const packets = specialists.map(agentSlug => {
    const packet = { missionId: 450001, sprintId: 2220001, agentSlug, sourceReceipt: "vault:4650001", sourceChunks: content.map(({ documentId, chunk, chunkSize, byteSize, storedSha256, computedSha256, byteIntegrity, content }) => ({ documentId, chunk, chunkSize, byteSize, storedSha256, computedSha256, byteIntegrity, text: content?.excerpt })) };
    if (packet.sourceChunks.length !== 21) fail(`${agentSlug} did not receive all 21 chunks`);
    return { agentSlug, chunkCount: packet.sourceChunks.length, documentCounts: { "4350001": packet.sourceChunks.filter(row => row.documentId === 4350001).length, "4350002": packet.sourceChunks.filter(row => row.documentId === 4350002).length }, receipt: packet.sourceReceipt, packetSha256InputBytes: JSON.stringify(packet).length };
  });
  const report = { mode: "dry-test", liveMissionClaimed: false, specialistLLMCalled: false, databaseMutated: false, missionId: 450001, sprintId: 2220001, sourceReceipt: "vault:4650001", expectedContentChunks: 21, verifiedContentChunks: content.length, packets, status: "PASS", boundary: "Simulation validates packet completeness and integrity metadata only; it does not trigger the Lattice Engineer review or establish technical evidence." };
  const outPath = "/tmp/axi150001-mission450001-sprint2220001-full-chunk-dry-test.json";
  await fs.writeFile(outPath, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify({ outPath, ...report }, null, 2));
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
