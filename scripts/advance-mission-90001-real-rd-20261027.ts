import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { getDb, appendForensicEvent, appendLedgerEntry, latestForensicHash, appendMessage } from "../server/db";
import { autonomyMissions } from "../drizzle/schema";

const missionId = 90001;
const ownerId = 1;
const sessionId = 360001;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function main() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const mission = (await db.select().from(autonomyMissions).where(and(eq(autonomyMissions.id, missionId), eq(autonomyMissions.ownerId, ownerId))).limit(1))[0];
  if (!mission) throw new Error("Mission 90001 not found");
  if (mission.state === "active") throw new Error("Mission 90001 is active; transition will not race an executing cycle");

  const nextAction = "Real R&D continuation: implement and validate the owner-scoped LiDAR-RTK acquisition, calibration, registration, digital-twin versioning, weld/NDE evidence, and receipt interfaces against authorized real inputs; route any retrieved bytes to Kael, Okafor, Tensor, and Archimedes; keep Rocky recovery parallel and do not substitute synthetic data for real evidence.";
  const blocker = "Real artifact verification remains open, but it is not a blocker for independent internal R&D implementation. Synthetic demonstration is archived as workflow-only and cannot satisfy engineering evidence gates.";
  const report = "Mission redirected from synthetic workflow demonstration to real internal R&D. The team may implement and validate actual software interfaces, schemas, calculations, and review controls against authorized real inputs. No synthetic artifact may be used as a substitute for real inspection evidence; no technical qualification, physical validation, legal approval, or external release has occurred.";
  const transitionPayload = JSON.stringify({ missionId, from: "synthetic-workflow-follow-up", to: "real-internal-r-and-d", nextAction, blocker });
  const previousHash = await latestForensicHash();
  const eventHash = sha256(`${previousHash ?? "GENESIS"}:MISSION_90001_REAL_RD_REDIRECT:${transitionPayload}`);
  const forensicId = await appendForensicEvent({
    action: "MISSION_90001_REAL_RD_REDIRECTED",
    entityType: "autonomy_mission",
    entityId: missionId,
    hash: eventHash,
    previousHash,
    performedBy: ownerId,
    details: {
      sessionId,
      priorSyntheticDemoRetained: true,
      syntheticDemoIsNotRAndDProof: true,
      realRdAuthorized: true,
      rockyRecoveryParallel: true,
      externalActionPerformed: false,
      physicalActionPerformed: false,
      independentValidation: false,
    },
  });
  const ledgerId = await appendLedgerEntry({
    eventType: "custom",
    description: `Mission ${missionId} redirected to real internal R&D. Actual software/interface implementation and authorized real-input validation may proceed independently of Rocky recovery; synthetic artifacts remain workflow-only. No technical qualification, physical validation, legal approval, or external release granted.`,
    proofHash: eventHash,
    createdBy: ownerId,
  });

  const evidenceRefs = Array.isArray(mission.evidenceRefs) ? mission.evidenceRefs : [];
  await db.update(autonomyMissions).set({
    state: "queued",
    nextAction,
    blocker,
    lastReport: report,
    evidenceRefs: [...evidenceRefs, { type: "real_rd_redirect", status: "internal_r_and_d_authorized", id: forensicId, sha256: eventHash }, { type: "ledger_entry", status: "integrity_only", id: ledgerId, sha256: eventHash }],
    leaseExpiresAt: null,
  }).where(and(eq(autonomyMissions.id, missionId), eq(autonomyMissions.ownerId, ownerId)));

  await appendMessage({
    sessionId,
    role: "system",
    content: `[Mission 90001] Redirected to real internal R&D. The team may implement and validate actual LiDAR-RTK acquisition, calibration, registration, digital-twin, weld/NDE evidence, and receipt interfaces against authorized real inputs. The synthetic demonstration remains archived as workflow-only and cannot substitute for real evidence. Rocky recovery continues in parallel; no qualification, physical validation, legal approval, production use, or external release was granted.`,
  });

  console.log(JSON.stringify({ ok: true, missionId, state: "queued", nextAction, forensicId, ledgerId, eventHash }, null, 2));
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
