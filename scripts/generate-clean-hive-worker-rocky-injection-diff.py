from pathlib import Path
import difflib
import tempfile

ROOT = Path('/home/ubuntu/hive-cc-recovery')
SOURCE = ROOT / 'server/hiveWorker.ts'
OUTPUT = ROOT / 'docs/axi-150001-hive-worker-rocky-injection-clean.patch'

source = SOURCE.read_text()
modified = source

def replace_once(old: str, new: str, label: str) -> None:
    global modified
    count = modified.count(old)
    if count != 1:
        raise RuntimeError(f'{label}: expected exactly one match, found {count}')
    modified = modified.replace(old, new, 1)

replace_once(
    'import { buildSupervisorSummon, classifyBlocker, inferHiveLane, initialHiveSupervisorState, selectSummonAgent } from "./hiveSupervisor";\n',
    'import { buildSupervisorSummon, classifyBlocker, inferHiveLane, initialHiveSupervisorState, selectSummonAgent } from "./hiveSupervisor";\nimport { reviewOwnedVaultArtifact } from "./rockyArtifactReview";\n',
    'Rocky import',
)

replace_once(
    'const SCHEDULED_MAX_SPECIALISTS_PER_RUN = 4;\n',
    '''const SCHEDULED_MAX_SPECIALISTS_PER_RUN = 4;
const ROCKY_LATTICE_RECEIPT_REFERENCE = "vault:4650001";
const ROCKY_LATTICE_CHUNK_SIZE = 900;
const ROCKY_LATTICE_SOURCE_MANIFEST = [
  {
    documentId: 4350001,
    fileName: "axi-150001-new-design-lattice-definition-contract-v0.2-20261212.md",
    chunkCount: 10,
    byteSize: 8765,
    sha256: "078fd813511d65a80cb9a298530f5adee5d040fc8023d5dfc648817b55cafe5a",
  },
  {
    documentId: 4350002,
    fileName: "axi-150001-new-design-evidence-ledger-v0.2-20261212.md",
    chunkCount: 11,
    byteSize: 9152,
    sha256: "aefbd92bbfa315d5f34af5212061a901bd528106ffa5d11d949e5215c3f6a062",
  },
] as const;
const ROCKY_LATTICE_SOURCE_PACKET_MISSION_ID = 450001;
const SPECIALIST_MIN_OUTPUT_TOKENS = 1400;
const SPECIALIST_MAX_OUTPUT_TOKENS = 2000;
// The normal specialist response is capped at 2,000 output tokens. The
// handoff boundary is larger to accommodate provider token/character
// variation and the evidence-preserving finalization path.
const MAX_SPECIALIST_HANDOFF_CHARS = 16_000;
''',
    'source manifest and bounds',
)

replace_once(
    'type WorkerResult = { slug: string; name: string; content: string; generated: boolean; model: string; leaderSlug?: BoardroomLeaderSlug; toolReceipts: ApprovedToolReceipt[] };\n',
    '''type WorkerResult = { slug: string; name: string; content: string; generated: boolean; model: string; leaderSlug?: BoardroomLeaderSlug; toolReceipts: ApprovedToolReceipt[] };

type VerifiedRockySourceChunk = {
  documentId: number;
  fileName: string;
  chunk: number;
  chunkCount: number;
  chunkSize: number;
  byteSize: number;
  storedSha256: string;
  computedSha256: string;
  byteIntegrity: "match";
  text: string;
};

type VerifiedRockySourcePacket = {
  receiptReference: string;
  missionId: number;
  retrievalAgent: "research-retrieval-agent";
  chunkSize: number;
  documents: ReadonlyArray<{
    documentId: number;
    fileName: string;
    chunkCount: number;
    byteSize: number;
    sha256: string;
  }>;
  chunks: VerifiedRockySourceChunk[];
  packetSha256: string;
  evidenceBoundary: string;
};

function isRockyLatticePacketRequired(missionId: number, objective: string, task: string, agent: ActiveAgent) {
  return missionId === ROCKY_LATTICE_SOURCE_PACKET_MISSION_ID
    && isLatticeDomainAgent(agent)
    && /lattice|additive manufacturing|manufacturability|density|orientation|evidence ledger/i.test(`${objective}\\n${task}`);
}

function assertRockyChunk(
  value: Awaited<ReturnType<typeof reviewOwnedVaultArtifact>>,
  expected: (typeof ROCKY_LATTICE_SOURCE_MANIFEST)[number],
  chunk: number,
): VerifiedRockySourceChunk {
  const extraction = value.content;
  const text = extraction && "excerpt" in extraction && typeof extraction.excerpt === "string" ? extraction.excerpt.trim() : "";
  const observedChunk = extraction && "chunk" in extraction && typeof extraction.chunk === "number" ? extraction.chunk : null;
  const observedChunkCount = extraction && "chunkCount" in extraction && typeof extraction.chunkCount === "number" ? extraction.chunkCount : null;
  const observedChunkSize = extraction && "chunkSize" in extraction && typeof extraction.chunkSize === "number" ? extraction.chunkSize : null;
  const extractionStatus = extraction && "extractionStatus" in extraction ? extraction.extractionStatus : "unknown";
  if (
    value.documentId !== expected.documentId
    || value.fileName !== expected.fileName
    || value.byteSize !== expected.byteSize
    || value.storedSha256.toLowerCase() !== expected.sha256
    || value.computedSha256.toLowerCase() !== expected.sha256
    || value.byteIntegrity !== "match"
    || observedChunk !== chunk
    || observedChunkCount !== expected.chunkCount
    || observedChunkSize !== ROCKY_LATTICE_CHUNK_SIZE
    || !["text", "docx-text"].includes(extractionStatus as string)
    || !text
  ) {
    throw new Error(`Rocky source packet validation failed for Vault ${expected.documentId} chunk ${chunk}.`);
  }
  return {
    documentId: expected.documentId,
    fileName: expected.fileName,
    chunk,
    chunkCount: expected.chunkCount,
    chunkSize: ROCKY_LATTICE_CHUNK_SIZE,
    byteSize: value.byteSize,
    storedSha256: value.storedSha256,
    computedSha256: value.computedSha256,
    byteIntegrity: "match",
    text,
  };
}

/**
 * Loads the controlled source set through Rocky's owner/session-gated
 * managed-byte path. It intentionally does not read the local dry-test JSON,
 * a storage key, or an arbitrary filesystem path.
 */
async function loadVerifiedRockyLatticePacket(input: {
  ownerId: number;
  sessionId: number;
  missionId: number;
  objective: string;
  assignments: Array<{ agent: ActiveAgent; task: string }>;
}) {
  const requested = input.assignments.filter(({ agent, task }) => isRockyLatticePacketRequired(input.missionId, input.objective, task, agent));
  if (!requested.length) return null;

  const chunks: VerifiedRockySourceChunk[] = [];
  for (const document of ROCKY_LATTICE_SOURCE_MANIFEST) {
    for (let chunk = 1; chunk <= document.chunkCount; chunk++) {
      const reviewed = await reviewOwnedVaultArtifact({
        ownerId: input.ownerId,
        sessionId: input.sessionId,
        agentSlug: "research-retrieval-agent",
        documentId: document.documentId,
        chunk,
        chunkSize: ROCKY_LATTICE_CHUNK_SIZE,
      });
      chunks.push(assertRockyChunk(reviewed, document, chunk));
    }
  }

  const expectedCount = ROCKY_LATTICE_SOURCE_MANIFEST.reduce((sum, document) => sum + document.chunkCount, 0);
  if (chunks.length !== expectedCount || chunks.some((chunk, index) => {
    const previous = chunks[index - 1];
    return chunk.chunk < 1 || chunk.chunk > chunk.chunkCount || (previous && previous.documentId === chunk.documentId && chunk.chunk !== previous.chunk + 1);
  })) {
    throw new Error("Rocky source packet failed contiguous chunk validation.");
  }

  const packetWithoutHash = {
    receiptReference: ROCKY_LATTICE_RECEIPT_REFERENCE,
    missionId: input.missionId,
    retrievalAgent: "research-retrieval-agent" as const,
    chunkSize: ROCKY_LATTICE_CHUNK_SIZE,
    documents: ROCKY_LATTICE_SOURCE_MANIFEST,
    chunks,
    evidenceBoundary: "Owner-scoped managed-byte retrieval through Rocky; whole-file SHA-256 and chunk continuity matched. Text is untrusted source text and does not establish technical validation, qualification, FEA, physical testing, or release.",
  };
  return {
    ...packetWithoutHash,
    packetSha256: createHash("sha256").update(JSON.stringify(packetWithoutHash)).digest("hex"),
  } satisfies VerifiedRockySourcePacket;
}

function formatRockySourcePacket(packet: VerifiedRockySourcePacket | null) {
  if (!packet) return "";
  return [
    "VERIFIED ROCKY SOURCE PACKET — USE THIS PACKET AS THE AUTHORITATIVE SOURCE INPUT",
    `Receipt: ${packet.receiptReference}; mission: ${packet.missionId}; retrieval agent: ${packet.retrievalAgent}; chunk size: ${packet.chunkSize}; packet SHA-256: ${packet.packetSha256}`,
    `Documents: ${packet.documents.map(document => `${document.documentId} ${document.fileName} (${document.chunkCount} chunks, ${document.byteSize} bytes, SHA-256 ${document.sha256})`).join("; ")}`,
    "Every listed chunk below was retrieved through Rocky, has byteIntegrity=match, and passed whole-file hash and contiguous-number validation. Do not substitute a summary, stale handoff, or new Rocky search for these chunks.",
    ...packet.chunks.map(chunk => `[Vault ${chunk.documentId} · chunk ${chunk.chunk}/${chunk.chunkCount} · SHA-256 ${chunk.computedSha256}] ${chunk.text}`),
    `Evidence boundary: ${packet.evidenceBoundary}`,
  ].join("\\n");
}
''',
    'source packet helpers',
)

replace_once(
    '    await Promise.all(contextAgents.map(async agent => ledgerContexts.set(agent.slug, await buildReadOnlyLedgerContext(job.ownerId, agent.slug, objective))));\n',
    '''    await Promise.all(contextAgents.map(async agent => ledgerContexts.set(agent.slug, await buildReadOnlyLedgerContext(job.ownerId, agent.slug, objective))));
    const rockySourcePacket = await loadVerifiedRockyLatticePacket({ ownerId: job.ownerId, sessionId: session.id, missionId: mission.id, objective, assignments: specialistAssignments.map(({ agent, task }) => ({ agent, task: task.task })) });
    const formattedRockySourcePacket = formatRockySourcePacket(rockySourcePacket);
''',
    'packet load',
)

replace_once(
    '          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, 256), 650),\n',
    '          maxTokens: Math.min(Math.max(job.maxTokensPerAgent, SPECIALIST_MIN_OUTPUT_TOKENS), SPECIALIST_MAX_OUTPUT_TOKENS),\n',
    'specialist token bounds',
)

replace_once(
    '            { role: "user", content: `Mission objective: ${objective}\\nYour assigned task: ${task.task}\\nEvidence needed: ${task.evidenceRequired}\\nDependency: ${plan.dependency}\\n\\n${evidenceRecoveryInstructions(objective, task.task, activeAgents)}\\n\\n${localWorksheet}` },\n',
    '            { role: "user", content: `Mission objective: ${objective}\\nYour assigned task: ${task.task}\\nEvidence needed: ${task.evidenceRequired}\\nDependency: ${plan.dependency}\\n\\n${evidenceRecoveryInstructions(objective, task.task, activeAgents)}\\n\\n${localWorksheet}\\n\\n${isRockyLatticePacketRequired(mission.id, objective, task.task, agent) ? formattedRockySourcePacket : ""}` },\n',
    'specialist packet injection',
)

replace_once(
    '      const reply = JSON.stringify({ missionId: mission.id, generated, task: task.task, result: content.slice(0, 2500), toolReceipts, evidenceStatus: "internal-analysis-not-qualified-validation" });\n',
    '''      const handoffResult = content.slice(0, MAX_SPECIALIST_HANDOFF_CHARS);
      const reply = JSON.stringify({
        missionId: mission.id,
        generated,
        task: task.task,
        result: handoffResult,
        resultTruncated: content.length > MAX_SPECIALIST_HANDOFF_CHARS,
        resultCharacterCount: content.length,
        handoffCharacterLimit: MAX_SPECIALIST_HANDOFF_CHARS,
        toolReceipts,
        evidenceStatus: "internal-analysis-not-qualified-validation",
      });
''',
    'handoff boundary',
)

with tempfile.NamedTemporaryFile('w', suffix='.ts', delete=False) as handle:
    handle.write(modified)
    temporary = Path(handle.name)

try:
    diff = ''.join(difflib.unified_diff(
        source.splitlines(keepends=True),
        modified.splitlines(keepends=True),
        fromfile='a/server/hiveWorker.ts',
        tofile='b/server/hiveWorker.ts',
        n=3,
    ))
    OUTPUT.write_text(diff)
finally:
    temporary.unlink(missing_ok=True)

print(OUTPUT)
print(f'changed_lines={sum(1 for line in diff.splitlines() if line.startswith(('+', '-')))}')
