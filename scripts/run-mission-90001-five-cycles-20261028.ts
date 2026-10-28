import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { runHiveWorkerForOwner } from "../server/hiveWorker";
import { getDb, appendForensicEvent, appendLedgerEntry, latestForensicHash, appendMessage } from "../server/db";
import { autonomyMissions } from "../drizzle/schema";

const missionId = 90001;
const ownerId = 1;
const workerId = 1;
const sessionId = 360001;
const cycleCount = 5;
const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

const expandedParameters = [
  "Acquisition contract: CRS, units, transforms, calibration, time synchronization, RTK states, GNSS-denied coverage, occlusions, and swarm-loss handling.",
  "Registration and digital twin: versioned entities, coordinate transforms, residual metrics, provenance links, superseding updates, and explicit error boundaries.",
  "Zero-trust evidence: identity, authorization, quarantine, revocation, encryption, audit, retention, and receipt lineage.",
  "Truth Tax validation: alteration, deletion, reordering, replay, missing-dependency, duplicate, and hash-mismatch test cases.",
  "Desk-artifact reconciliation: use the 68 local byte-verified receipts as bounded desk evidence; do not promote them to Rocky-managed or field evidence.",
  "Rocky remains parallel: at most three owner-scoped managed-artifact retrievals per bounded pass; actual bytes and recomputed SHA-256 only.",
].join(" ");

function isRockyOnlyBlocker(blocker: string | null): boolean {
  if (!blocker) return false;
  const text = blocker.toLowerCase();
  return /rocky|managed artifact|artifact retrieval|actual bytes|rehash|evidence retrieval/.test(text)
    && !/qualified|professional|chairman|external release|physical validation|safety|authorization required/.test(text);
}

async function getMission(db: any) {
  return (await db.select({ id: autonomyMissions.id, state: autonomyMissions.state, workerId: autonomyMissions.workerId, runCount: autonomyMissions.runCount, blocker: autonomyMissions.blocker, nextAction: autonomyMissions.nextAction }).from(autonomyMissions).where(eq(autonomyMissions.id, missionId)).limit(1))[0];
}

async function releaseRockyOnlyBlocker(db: any, cycle: number, blocker: string) {
  const previousHash = await latestForensicHash();
  const detail = JSON.stringify({ missionId, cycle, action: "continue_real_rd_parallel_to_rocky", blocker, expandedParameters });
  const eventHash = sha256(`${previousHash ?? "GENESIS"}:AUTONOMOUS_REAL_RD_CONTINUATION:${detail}`);
  const forensicId = await appendForensicEvent({ action: "AUTONOMOUS_REAL_RD_CONTINUATION_RELEASED", entityType: "autonomy_mission", entityId: missionId, hash: eventHash, previousHash, performedBy: ownerId, details: { cycle, rockyOnlyBlocker: true, expandedParameters, syntheticSubstitution: false } });
  const ledgerId = await appendLedgerEntry({ eventType: "custom", description: `Cycle ${cycle} continued real internal R&D in parallel with Rocky recovery; Rocky-only evidence blocker was not treated as a blocker for architecture/interface work.`, proofHash: eventHash, createdBy: ownerId });
  await db.update(autonomyMissions).set({ state: "queued", blocker: `Rocky recovery remains open in parallel; real internal R&D continuation released for cycle ${cycle}.`, nextAction: expandedParameters }).where(eq(autonomyMissions.id, missionId));
  await appendMessage({ sessionId, role: "system", content: `[Mission 90001] Autonomous cycle ${cycle} continuation released. Rocky-only evidence retrieval remains parallel; verified local desk receipts remain bounded desk evidence. No synthetic substitution or engineering qualification granted. Forensic ${forensicId}; Ledger ${ledgerId}.` });
  return { forensicId, ledgerId, eventHash };
}

async function runCycle(db: any, cycle: number) {
  const before = await getMission(db);
  if (!before || before.workerId !== workerId) throw new Error(`Mission ${missionId} is not assigned to worker ${workerId}`);
  if (before.state !== "queued") {
    if (before.state === "blocked" && isRockyOnlyBlocker(before.blocker)) {
      await releaseRockyOnlyBlocker(db, cycle, before.blocker ?? "");
    } else {
      throw new Error(`Cycle ${cycle} stopped at non-Rocky gate: ${JSON.stringify(before)}`);
    }
  }
  await db.update(autonomyMissions).set({ nextAction: expandedParameters }).where(eq(autonomyMissions.id, missionId));
  let response: any;
  const res: any = { status(code: number) { this.code = code; return this; }, json(payload: unknown) { response = { httpStatus: this.code ?? 200, payload }; return this; } };
  await runHiveWorkerForOwner({ ownerId, workerId, expectedMissionId: missionId }, res);
  const after = await getMission(db);
  return { cycle, response, after };
}

(async () => {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const results: any[] = [];
  for (let cycle = 1; cycle <= cycleCount; cycle += 1) {
    const result = await runCycle(db, cycle);
    results.push(result);
    if (cycle < cycleCount && result.after?.state !== "queued") {
      if (result.after?.state === "blocked" && isRockyOnlyBlocker(result.after?.blocker ?? "")) {
        await releaseRockyOnlyBlocker(db, cycle, result.after.blocker ?? "");
      } else {
        break;
      }
    }
  }
  console.log(JSON.stringify({ ok: results.length === cycleCount, missionId, requestedCycles: cycleCount, completedCycles: results.length, expandedParameters, results }, null, 2));
})().catch((error) => { console.error(error); process.exitCode = 1; });
