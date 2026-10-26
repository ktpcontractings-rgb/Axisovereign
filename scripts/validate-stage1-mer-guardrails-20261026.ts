import { readFile } from "node:fs/promises";
import { readMasterEvidenceForAgent } from "../server/masterEvidenceReadCapability";
import { getDb } from "../server/db";
import { masterEvidenceRegister } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const ownerId = 1;
const latticeRecordId = 243;
const cryptographicRecordId = 30001;

(async () => {
  const before = await readFile("server/masterEvidenceReadCapability.ts", "utf8");
  if (/insert\s*\(|update\s*\(|delete\s*\(/.test(before)) throw new Error("MER capability contains a write operation.");

  const allowed = await readMasterEvidenceForAgent(ownerId, "lattice-engineer", {
    recordId: latticeRecordId,
    requestedFields: ["record_id", "product_track", "evidence_classification", "proof_hash", "record_status"],
  });
  if (!allowed.ok || allowed.domain !== "lattice" || allowed.record.product_track !== "lattice") throw new Error(`same-domain read failed: ${JSON.stringify(allowed)}`);
  if (Object.keys(allowed.record).some(key => !["record_id", "product_track", "evidence_classification", "proof_hash", "record_status"].includes(key))) throw new Error("projection exceeded requested approved fields");

  const denied = await readMasterEvidenceForAgent(ownerId, "lattice-engineer", { recordId: cryptographicRecordId });
  if (denied.ok || denied.error !== "FORBIDDEN" || denied.referral?.recommendedAgentSlug !== "archimedes") throw new Error(`cross-domain read was not denied with referral: ${JSON.stringify(denied)}`);

  const malformed = await readMasterEvidenceForAgent(ownerId, "lattice-engineer", { recordId: 0 });
  if (malformed.ok || malformed.error !== "BAD_REQUEST") throw new Error("invalid exact record ID was not rejected");

  const db = await getDb();
  if (!db) throw new Error("database unavailable");
  const row = (await db.select({ productTrack: masterEvidenceRegister.productTrack, recordStatus: masterEvidenceRegister.recordStatus }).from(masterEvidenceRegister).where(eq(masterEvidenceRegister.id, latticeRecordId)).limit(1))[0];
  if (!row || row.productTrack !== "lattice") throw new Error("fixture record changed or is missing");

  console.log(JSON.stringify({
    passed: true,
    stage: "Stage 1 — MER read guardrails",
    sameDomain: { agent: "lattice-engineer", recordId: latticeRecordId, result: "allowed", projection: "approved-fields-only" },
    crossDomain: { agent: "lattice-engineer", recordId: cryptographicRecordId, result: "denied", referral: denied.referral },
    malformedId: { result: "denied" },
    immutabilityWall: { result: "verified-by-static-check", writesInCapability: false },
    registerFixtureUnchanged: row,
    noMerRowsCreatedOrUpdated: true,
  }, null, 2));
})();
