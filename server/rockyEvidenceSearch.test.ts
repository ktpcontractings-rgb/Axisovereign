import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { boundedEvidenceLimit, evidenceExcerpt, normalizeEvidenceQuery, ROCKY_DATABASE_SOURCES, searchRockyDatabaseEvidence } from "./rockyEvidenceSearch";

const source = readFileSync(new URL("./rockyEvidenceSearch.ts", import.meta.url), "utf8");
const tools = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");
const stream = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const hive = readFileSync(new URL("./hiveWorker.ts", import.meta.url), "utf8");
const archive = readFileSync(new URL("./vaultArchiveSearch.ts", import.meta.url), "utf8");
const profile = readFileSync(new URL("../shared/axi.ts", import.meta.url), "utf8");

describe("Rocky owner-scoped database evidence search", () => {
  it("requires a specific keyword and caps each enumerated source to five results", () => {
    expect(() => normalizeEvidenceQuery("x")).toThrow();
    expect(normalizeEvidenceQuery("  weld  ")).toBe("weld");
    expect(normalizeEvidenceQuery("a".repeat(500))).toHaveLength(160);
    expect(boundedEvidenceLimit(1_000_000)).toBe(5);
    expect(boundedEvidenceLimit(-5)).toBe(1);
    expect(ROCKY_DATABASE_SOURCES).toEqual([
      "boardroom_message", "historical_agent_memory", "vault_document", "archive_entry", "current_ledger", "historical_ledger",
    ]);
    expect(source).not.toContain("sql.raw");
    expect(source).not.toContain("storageKey:");
    expect(source).not.toContain("storageUrl:");
  });

  it("fails closed on missing identity and withholds protected text or key material", async () => {
    await expect(searchRockyDatabaseEvidence(0, "weld")).rejects.toThrow("Owner identity is required");
    expect(evidenceExcerpt("Dynamic_Root_Monolith_v10 source confidential")).toContain("withheld");
    expect(evidenceExcerpt("sk_example_secret_12345678901234567890  weld report")).not.toContain("sk_example_secret");
    expect(evidenceExcerpt("hello ".repeat(300))?.length).toBeLessThanOrEqual(900);
  });

  it("uses explicit owner predicates for each database source and excludes rejected Vault items", () => {
    expect(source).toContain("eq(boardroomSessions.userId, ownerId)");
    expect(source).toContain("eq(historicalAgentMemory.ownerId, ownerId)");
    expect(source).toContain("eq(vaultDocuments.uploadedBy, ownerId)");
    expect(source).toContain('ne(vaultDocuments.status, "rejected")');
    expect(source).toContain("eq(truthLedgerEntries.createdBy, ownerId)");
    expect(source).toContain("eq(historicalTruthTaxLedger.userId, ownerId)");
    expect(source).toContain("searchOwnedVaultArchive({ ownerId, keyword: query, limit })");
    expect(archive).toContain("eq(vaultDocuments.uploadedBy, input.ownerId)");
    expect(archive).toContain('ne(vaultDocuments.status, "rejected")');
    expect(archive).toContain("innerJoin(vaultDocuments");
  });

  it("restricts the agent tool to Rocky in a live owner session and audits outcomes", () => {
    expect(tools).toContain('name: "search_company_database"');
    expect(tools).toContain('agentSlug === "research-retrieval-agent"');
    expect(tools).toContain("getOwnedSession(sessionId!, userId)");
    expect(tools).toContain("const persistentRelay = await hasOwnerHiveRelay(userId, session)");
    expect(tools).toContain("Boolean(session && (session.isActive || persistentRelay))");
    expect(tools).toContain("consumeLedgerRateLimit(userId, agentSlug)");
    expect(tools).toContain("appendLedgerAccessAudit({ ...auditBase, decision: \"allowed\"");
    expect(tools).toContain("appendLedgerAccessAudit({ ...auditBase, decision: \"denied\"");
    expect(stream).toContain("sessionId: input.sessionId");
    expect(hive).toContain("sessionId: input.sessionId");
    expect(profile).toContain("Do not claim phone-byte access unless that specific import and subsequent review succeed");
    expect(profile).toContain("the full index remains on the phone");
  });
});
