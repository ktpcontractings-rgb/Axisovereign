import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relative: string) => fs.readFileSync(path.join(root, relative), "utf8");

describe("historical Master Evidence Register index", () => {
  it("adds original IDs, source dates, resolution labels and an owner-scoped claim-to-artifact link table", () => {
    const schema = read("drizzle/schema.ts");
    const migration = read("drizzle/0024_amusing_cloak.sql");
    expect(schema).toContain('sourceOriginalRecordId: varchar("sourceOriginalRecordId"');
    expect(schema).toContain('sourceOccurredAt: timestamp("sourceOccurredAt")');
    expect(schema).toContain('artifactResolution: mysqlEnum("artifactResolution"');
    expect(schema).toContain('export const historicalEvidenceArtifactLinks = mysqlTable("historical_evidence_artifact_links"');
    expect(schema).toContain('historicalEvidenceClaimLink: uniqueIndex("historical_evidence_claim_link")');
    expect(migration).toContain("CREATE TABLE `historical_evidence_artifact_links`");
    expect(migration).toContain("ALTER TABLE `master_evidence_register` ADD `sourceOriginalRecordId`");
    expect(migration).toContain("master_evidence_owner_historical_date");
  });

  it("indexes every restored source family without copying historical bodies into the register", () => {
    const db = read("server/db.ts");
    for (const family of ["historical_agent_memory", "historical_boardroom_message", "historical_meeting_transcript", "historical_truth_tax_ledger", "historical_staging"]) {
      expect(db).toContain(family);
    }
    expect(db).toContain("without exporting message/memory bodies to the register");
    expect(db).toContain("body remains server-side and is not copied into this register");
    expect(db).toContain("artifactBytesRetrieved: false");
    expect(db).not.toContain("content: memory.content");
    expect(db).not.toContain("content: message.content");
  });

  it("requires owner scoping, preserves primary hashes as historical references, and never upgrades them to byte verification", () => {
    const db = read("server/db.ts");
    expect(db).toContain("eq(historicalAgentMemory.ownerId, ownerId)");
    expect(db).toContain("eq(boardroomSessions.userId, ownerId)");
    expect(db).toContain("eq(historicalTruthTaxLedger.userId, ownerId)");
    expect(db).toContain("eq(historicalImportRecords.ownerId, ownerId)");
    expect(db).toContain("Stored memory hash is a historical identity reference");
    expect(db).toContain("Stored transcript hash is a historical identity reference");
    expect(db).toContain("no linked artifact bytes were retrieved or recomputed");
    expect(db).toContain("authorization_required_metadata");
    expect(db).toContain("managed_bytes_available");
    expect(db).toContain("unresolved_source");
  });

  it("exposes reconciliation and coverage only to the owner-admin register API and interface", () => {
    const router = read("server/routers.ts");
    const ui = read("client/src/pages/AxiWorkspace.tsx");
    expect(router).toContain("historicalCoverage: adminProcedure");
    expect(router).toContain("sourceFamily: z.string().trim().min(1).max(64).optional()");
    expect(ui).toContain("Reconcile current + history");
    expect(ui).toContain("Restored historical coverage");
    expect(ui).toContain("Historical provenance");
    expect(ui).toContain("No historical bodies copied; no historical artifact bytes retrieved.");
  });
});
