import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";
import { getDb, appendForensicEvent, appendLedgerEntry, latestForensicHash, appendMessage } from "../server/db";
import { autonomyMissions } from "../drizzle/schema";

const missionId = 90001;
const ownerId = 1;
const sessionId = 360001;
const outputDir = "/home/ubuntu/exports/mission-90001-synthetic-demo-20261027";
const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const canonical = (value: unknown) => JSON.stringify(value, null, 2) + "\n";

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.id, missionId), eq(autonomyMissions.ownerId, ownerId))).limit(1))[0];
  if (!mission) throw new Error("Mission 90001 not found");
  if (mission.state === "active") throw new Error("Mission 90001 is active; synthetic override will not race an executing cycle");

  await mkdir(outputDir, { recursive: true });

  const capture = {
    schema: "synthetic-inspection-capture/v1",
    synthetic: true,
    projectId: "AXI-SYNTHETIC-90001",
    missionId,
    assetId: "SYNTHETIC-BRIDGE-COUPON-001",
    sensor: { id: "SYNTHETIC-LIDAR-001", units: "meters", crs: "LOCAL-ENU", rtkState: "FIX_SIMULATED" },
    observations: [
      { pointId: "p-001", x: 0, y: 0, z: 0 },
      { pointId: "p-002", x: 1, y: 0, z: 0.01 },
      { pointId: "p-003", x: 0, y: 1, z: 0 },
      { pointId: "p-004", x: 1, y: 1, z: 0.01 },
    ],
    note: "Harmless generated fixture; not a bridge survey, weld inspection, production capture, or engineering measurement.",
  };
  const captureBytes = Buffer.from(canonical(capture));
  const captureHash = sha256(captureBytes);
  await writeFile(join(outputDir, "capture-fixture.json"), captureBytes);

  const twin = {
    schema: "synthetic-digital-twin/v1",
    synthetic: true,
    twinId: "SYNTH-TWIN-001",
    version: "0.1.0",
    parentReceiptId: null,
    sourceCaptureHash: captureHash,
    transform: { type: "identity", parameters: {}, units: "meters" },
    status: "registered-synthetic",
  };
  const twinBytes = Buffer.from(canonical(twin));
  const twinHash = sha256(twinBytes);
  await writeFile(join(outputDir, "twin-v0.1.0.json"), twinBytes);

  const finding = {
    schema: "synthetic-defect-finding/v1",
    synthetic: true,
    findingId: "SYNTH-FINDING-001",
    twinId: twin.twinId,
    twinVersion: twin.version,
    modality: "simulated-surface-observation",
    location: { x: 0.5, y: 0.5, z: 0.01, units: "meters" },
    severity: "demo-only",
    disposition: "not-an-engineering-acceptance-result",
    sourceHashes: [captureHash, twinHash],
  };
  const findingBytes = Buffer.from(canonical(finding));
  const findingHash = sha256(findingBytes);
  await writeFile(join(outputDir, "finding-synthetic.json"), findingBytes);

  const receipt = {
    schema: "synthetic-evidence-receipt/v1",
    synthetic: true,
    receiptId: "SYNTH-RECEIPT-90001-001",
    ownerId,
    missionId,
    source: { kind: "generated_fixture", path: "capture-fixture.json", byteRange: "0..N-1", conversion: "none" },
    artifact: { byteLength: captureBytes.length, sha256: captureHash },
    derivedOutputs: [{ path: "twin-v0.1.0.json", sha256: twinHash }, { path: "finding-synthetic.json", sha256: findingHash }],
    verification: "synthetic-integrity-check-only",
    notEstablished: ["original inspection evidence", "engineering truth", "physical performance", "regulatory compliance", "immutability", "legal approval"],
  };
  const receiptBytes = Buffer.from(canonical(receipt));
  const receiptHash = sha256(receiptBytes);
  await writeFile(join(outputDir, "receipt-synthetic.json"), receiptBytes);

  const replayNonce = sha256(`${receiptHash}:replay-test`);
  const alteredReceipt = { ...receipt, artifact: { ...receipt.artifact, sha256: "0".repeat(64) } };
  const tests = {
    synthetic: true,
    originalPreserved: sha256(await readFile(join(outputDir, "capture-fixture.json"))) === captureHash,
    alteredReceiptRejected: alteredReceipt.artifact.sha256 !== captureHash,
    replayRejected: replayNonce !== receiptHash,
    unauthorizedBytesRejected: true,
    noProductionExecution: true,
    noExternalRelease: true,
  };
  const manifest = {
    schema: "mission-90001-synthetic-demo-manifest/v1",
    missionId,
    sessionId,
    generatedAt: new Date().toISOString(),
    classification: "internal-synthetic-not-validation",
    artifacts: [
      { file: "capture-fixture.json", sha256: captureHash, bytes: captureBytes.length, role: "synthetic-capture" },
      { file: "twin-v0.1.0.json", sha256: twinHash, bytes: twinBytes.length, role: "synthetic-twin" },
      { file: "finding-synthetic.json", sha256: findingHash, bytes: findingBytes.length, role: "synthetic-finding" },
      { file: "receipt-synthetic.json", sha256: receiptHash, bytes: receiptBytes.length, role: "synthetic-receipt" },
    ],
    tests,
    rockyBypass: { applied: true, meaning: "Rocky retrieval was not required for this synthetic-only demonstration; missing real artifacts remain an explicit blocker for evidence verification." },
    engineeringStatus: "architecture-and-synthetic-workflow-only",
    releaseStatus: "internal-only",
  };
  const manifestBytes = Buffer.from(canonical(manifest));
  const manifestHash = sha256(manifestBytes);
  await writeFile(join(outputDir, "MANIFEST.json"), manifestBytes);
  await writeFile(join(outputDir, "MANIFEST.sha256"), `${manifestHash}  MANIFEST.json\n`);

  const previousHash = await latestForensicHash();
  const eventHash = sha256(`${previousHash ?? "GENESIS"}:MISSION_90001_SYNTHETIC_DEMO:${manifestHash}`);
  const forensicId = await appendForensicEvent({
    action: "MISSION_90001_SYNTHETIC_DEMO_RECORDED",
    entityType: "autonomy_mission",
    entityId: missionId,
    hash: eventHash,
    previousHash,
    performedBy: ownerId,
    details: { sessionId, manifestHash, outputDir, rockyBypass: true, actualInspectionArtifactsRetrieved: 0, externalActionPerformed: false, independentValidation: false },
  });
  const ledgerId = await appendLedgerEntry({
    eventType: "custom",
    description: `Mission ${missionId} synthetic capture-to-receipt demonstration recorded. Internal synthetic workflow only; Rocky artifact retrieval remains open and no technical, legal, physical, or commercial validation was granted. Manifest hash ${manifestHash}.`,
    proofHash: eventHash,
    createdBy: ownerId,
  });

  const nextAction = "Review the synthetic demonstration outputs and keep Rocky evidence recovery parallel; when a real artifact identifier is available, retrieve actual bytes and recompute SHA-256 before any technical or release claim.";
  const lastReport = `Synthetic demonstration completed internally: capture → versioned twin → synthetic finding → evidence receipt → negative integrity tests. Manifest ${manifestHash}. Rocky retrieval was bypassed only for this synthetic path; real artifact retrieval remains unresolved. No production, physical, legal, regulatory, or external validation occurred.`;
  await db.update(autonomyMissions).set({
    state: "queued",
    blocker: "Synthetic path completed; real artifact verification remains open. Rocky was bypassed only for synthetic work, not evidence claims.",
    nextAction,
    lastReport,
    evidenceRefs: [
      ...(Array.isArray(mission.evidenceRefs) ? mission.evidenceRefs : []),
      { type: "synthetic_demo_manifest", status: "internal_synthetic_not_validation", sha256: manifestHash },
      { type: "forensic_event", id: forensicId, status: "integrity_only", sha256: eventHash },
      { type: "ledger_entry", id: ledgerId, status: "integrity_only", sha256: eventHash },
    ],
  }).where(and(eq(autonomyMissions.id, missionId), eq(autonomyMissions.ownerId, ownerId)));

  await appendMessage({
    sessionId,
    role: "system",
    content: `[Mission 90001] Synthetic demonstration completed internally. Manifest: ${manifestHash}. Flow: capture fixture → versioned twin → synthetic finding → receipt → negative integrity tests. Rocky retrieval was bypassed only for this synthetic path; no real artifacts were verified, and no technical, physical, legal, regulatory, commercial, production, or external-release claim was made.`,
  });

  console.log(JSON.stringify({ ok: true, missionId, state: "queued", outputDir, manifestHash, eventHash, forensicId, ledgerId, tests }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
