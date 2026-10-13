import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { and, eq, or, desc } from "drizzle-orm";
import { getDb } from "../server/db";
import { autonomyMissions, hiveWorkerJobs, forensicEvents, truthLedgerEntries, boardroomMessages } from "../drizzle/schema";
import { selectChiefMission } from "../server/autonomyChief";

const ownerId = 1;
const workerId = 1;
const sessionId = 300001;
const oldMissionId = 60001;
const outputDir = "/home/ubuntu/exports/bridge-weld-lidar-rtk-restart-2026-10-13";
const dedupeKey = "chairman:bridge-weld-lidar-rtk-zero-trust:20261013:v1";
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

const objective = `Fresh project: bridge and weld inspection system with LiDAR, RTK positioning, UAS/swarm acquisition, versioned digital twins, Truth Tax evidence/accountability, and zero trust. Continue prior research as reference; do not revive cancelled work order 60001.
Rowan owns this single integrated project and its next executable internal action. Use up to four eligible specialists in parallel within this project. Assign one explicit task per specialist; Rocky is the shared owner-scoped evidence service through approved reciprocal tools. No independent department project queues are introduced.
First cycle: produce Baseline Evidence Register v1 and System Interface Map v1, not another self-queue instruction. Rocky searches owner historical records for bridge/weld inspection, LiDAR, RTK, Raven's algorithms, digital twins, Truth Tax and the supplied TDA module. Retrieve at most three relevant managed artifacts, rehash actual bytes, label original files versus exact database-text exports versus historical leads, and cite IDs/receipts. A paired phone must be online for phone evidence; do not let offline evidence prevent independent architecture or synthetic tests. Reuse unchanged previously verified evidence with its receipt; do not repeatedly review duplicate ZIPs.
In parallel define capture -> registration -> digital twin -> defect finding -> evidence receipt -> reviewer interfaces, reusable modules, gaps, and one smallest executable synthetic demonstration. Recovery is a bounded dependency, not the final product.
Route UAS/LiDAR/RTK/swarm acquisition to Captain Raven Skye (drone-uas-specialist); DOT weld/NDE/materials to Dr. Kaelen Morrow (molecular-engineer); digital twin/MBSE interfaces to Dr. Nexus Calder (systems-architect-mbse); zero-trust edge/cloud security to Kael (kael-infrastructure-architect) and Cyrus Blackwell (cyrus-blackwell); Truth Tax proof/lineage to Archimedes; calibration and error budgets to metrology; ownership/aviation/privacy/regulatory preparation to Legal/IP Operations and Sarah Mitchell. These are responsibility hints, not completed reviews. Rowan may sequence them across bounded cycles.
Acquisition requirements: explicit CRS, units, transforms, calibration, time synchronization, RTK fix/float/lost behavior, GNSS-denied bridge coverage, occlusions and swarm communication/collision-loss handling. Separate RTK position accuracy from LiDAR sampling, twin registration error and defect detectability. Do not claim the historical submicron target is achieved.
Twin requirements: versioned bridge/component/weld IDs; raw observations linked to transforms, point clouds, meshes, annotations, provenance and superseding updates; preserve originals. Weld findings require modality, method, uncertainty, defect taxonomy and qualified NDE ground truth. Surface LiDAR does not establish subsurface weld acceptance. Existing TDA is sequence-analysis only unless new evidence proves more.
Truth Tax requirements: recover the owner's actual monitoring/accountability definition; distinguish that business/workflow from historical ledger rows and do not invent tax or billing policies. Define evidence receipts linking owner/project/asset/inspection IDs, actual-byte SHA-256, acquisition/receipt timestamps, producer identity, parameters/calibration/source revisions, derived input/output hashes and reviews. Corrections append superseding events. Specify signed receipts, protected signing-key custody, independent checkpoints and retention-locked/WORM storage as requirements unless tested. Test alteration, deletion, reordering, replay and missing dependencies. Hashes alone are not immutability, authorship, engineering truth or approval.
Zero-trust requirements: explicit identity and authorization on each owner/project/asset/action; deny by default; least privilege, workload separation, short-lived credentials, revocation, protected keys, encrypted transport/storage, audit and untrusted-upload isolation. Test cross-owner access, expired/revoked credentials, forged receipts and unauthorized bytes. Describe mTLS/attestation gaps honestly; do not grant new access.
Advance a reproducible synthetic prototype: capture fixture -> registered twin -> evidence-linked inspection finding -> Truth Tax receipt -> actual review. Require code, repeatable inputs/outputs, artifact/receipt hashes, functional/security tests, real specialist reviews and SIGMA synthesis. No model summary alone is software implementation. Preserve missing-evidence blockers precisely while continuing independent internal work. Do not fly drones, command a swarm, execute uploaded code, purchase hardware, disclose protected Root, certify inspections, file official records, license or externally release anything. Those require their applicable authority, evidence and qualified review.`;

const nextAction = "Produce Baseline Evidence Register v1 and System Interface Map v1 for bridge/weld inspection: choose up to four eligible specialists for acquisition/NDE, twin architecture and zero-trust design; have them ask Rocky for bounded prior evidence and at most three current managed artifacts. Return exact IDs/byte-hash receipts, reusable modules, explicit gaps, owners and one executable synthetic-prototype next step. Do not ask to queue this already queued work order or repeat duplicate ZIP reviews.";
const constraints = "One integrated internal R&D project, parallel specialist assignments within the existing four-agent limit. Existing owner/project authorization and audit remain unchanged. No flight, swarm command, hardware purchase, Root disclosure, official filing, engineering certification, licensing or external release. Treat immutable Truth Tax and zero trust as requirements to implement and prove, not achieved labels. Keep historical records and original artifacts intact. Independent department project queues remain unimplemented. Current mission cadence remains four hours; report real executions rather than claiming 24/7 continuous compute.";

async function main() {
  if (objective.length > 6000 || nextAction.length > 900) throw new Error("Directive exceeds current mission prompt limits.");
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const directive = await readFile(`${outputDir}/project-directive.md`, "utf8");
  const directiveSha256 = hash(directive);
  const receipt = await db.transaction(async tx => {
    const old = (await tx.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.id, oldMissionId))).limit(1))[0];
    if (old?.state !== "blocked" || !old.blocker?.includes("OWNER_CANCELLED_20261013_FRESH_DIRECTIVE")) throw new Error("Canceled historical work order was altered; restart aborted.");
    const worker = (await tx.select().from(hiveWorkerJobs).where(and(eq(hiveWorkerJobs.ownerId, ownerId), eq(hiveWorkerJobs.id, workerId))).limit(1))[0];
    if (!worker?.scheduleCronTaskUid) throw new Error("Existing owner mission scheduler is not registered.");
    const existing = (await tx.select().from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), eq(autonomyMissions.dedupeKey, dedupeKey))).limit(1))[0];
    if (existing) return { missionId: existing.id, reused: true, directiveSha256, workerId, oldMissionId, state: existing.state };
    if (worker.status !== "paused") throw new Error("Mission runner is not paused; inspect concurrent changes before restart.");
    const runnable = await tx.select({ id: autonomyMissions.id }).from(autonomyMissions).where(and(eq(autonomyMissions.ownerId, ownerId), or(eq(autonomyMissions.state, "queued"), eq(autonomyMissions.state, "active"))));
    if (runnable.length) throw new Error("Another queued or active work order exists; restart aborted.");
    const inserted = await tx.insert(autonomyMissions).values({ ownerId, workerId, sessionId, dedupeKey, objective, constraints, createdBy: ownerId, nextAction, state: "queued", assignments: [], evidenceRefs: [{ type: "owner_project_directive", sha256: directiveSha256, status: "owner_authorized_requirements_not_implemented" }] });
    const missionId = Number(inserted[0].insertId);
    await tx.update(hiveWorkerJobs).set({ objective, status: "active" }).where(and(eq(hiveWorkerJobs.ownerId, ownerId), eq(hiveWorkerJobs.id, workerId), eq(hiveWorkerJobs.status, "paused")));
    const details = { missionId, ownerId, workerId, supersedesExecutionOf: oldMissionId, historyPreserved: true, directiveSha256, objectiveSha256: hash(objective), state: "queued", runnerState: "active", cronUnchanged: worker.cronExpression, platformEnabledCheckedSeparately: true, projectType: "bridge-weld-lidar-rtk-swarm-digital-twin-truth-tax-zero-trust", actualAgentExecution: false, technicalSystemImplemented: false, departmentQueueConfigurationChanged: false };
    const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash ?? null;
    const eventHash = hash(JSON.stringify({ previousHash, details }));
    const audit = await tx.insert(forensicEvents).values({ action: "CHIEF_FRESH_INSPECTION_PROJECT_QUEUED", entityType: "autonomy_mission", entityId: missionId, performedBy: ownerId, previousHash, hash: eventHash, details });
    const ledger = await tx.insert(truthLedgerEntries).values({ eventType: "custom", createdBy: ownerId, proofHash: eventHash, description: `Chairman queued fresh bridge/weld LiDAR-RTK swarm/digital-twin/Truth Tax/zero-trust project ${missionId} and resumed the existing mission runner. Requirements only, not implemented capability. Old BVLOS work order ${oldMissionId} remains canceled.` });
    const notice = await tx.insert(boardroomMessages).values({ sessionId, userId: ownerId, role: "system", sourceRef: `owner-directive:${dedupeKey}:sha256:${directiveSha256}`, content: `[Fresh Chairman directive · work order ${missionId}] Rowan is assigned this integrated internal project. It supersedes only the execution directive of canceled work order ${oldMissionId}; all research history remains. The existing mission runner is enabled. No agent response, physical validation, immutable-storage qualification or department-queue implementation is claimed.\n\n${directive}` });
    return { ...details, reused: false, auditEventId: Number(audit[0].insertId), ledgerEntryId: Number(ledger[0].insertId), boardroomNoticeId: Number(notice[0].insertId), eventHash };
  });
  const missions = await db.select().from(autonomyMissions).where(eq(autonomyMissions.ownerId, ownerId));
  const selected = selectChiefMission(missions.filter(m => m.workerId === workerId));
  if (selected?.id !== receipt.missionId) throw new Error("Restart exists but current runner would not select it; inspect queue before claiming success.");
  const worker = (await txlessWorker(db))[0];
  if (worker?.status !== "active") throw new Error("Restart runner verification failed.");
  await mkdir(outputDir, { recursive: true });
  let priorReceipt: Record<string, unknown> = {};
  try { priorReceipt = JSON.parse(await readFile(`${outputDir}/project-registration-receipt.json`, "utf8")); } catch { /* First registration has no local receipt. */ }
  await writeFile(`${outputDir}/project-registration-receipt.json`, JSON.stringify({ ...priorReceipt, ...receipt, verifiedSelectedMissionId: selected.id, verifiedRunnerState: worker.status, verifiedAtUtc: new Date().toISOString(), firstActualCycleNotYetObserved: true }, null, 2) + "\n");
  console.log(JSON.stringify({ ...receipt, verifiedSelectedMissionId: selected.id, receiptPath: `${outputDir}/project-registration-receipt.json` }, null, 2));
}

async function txlessWorker(db: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  return db.select().from(hiveWorkerJobs).where(and(eq(hiveWorkerJobs.ownerId, ownerId), eq(hiveWorkerJobs.id, workerId))).limit(1);
}

main().then(() => process.exit(0)).catch(error => { console.error(error instanceof Error ? error.message : error); process.exit(1); });
