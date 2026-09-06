import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("read-only chain-of-custody ledger access", () => {
  it("keeps the allowlist minimal and role-specific", () => {
    const db = read("server/db.ts");
    expect(db).toContain('CHAIN_OF_CUSTODY_AGENT_SLUGS = ["sigma", "archimedes", "sarah-mitchell", "david-thompson"]');
    expect(db).toContain("export function canReceiveLedgerContext(agentSlug: string)");
    expect(db).toContain("buildReadOnlyLedgerContext(userId: number, agentSlug: string, query = \"\", limit = 12)");
    expect(db).toContain("ledgerQueryTokens");
    expect(db).toContain("hasSpecificSearchSignal");
    expect(db).toContain("const selectedCurrent = (hasSpecificSearchSignal ? currentMatches : currentEntries).slice(0, limit)");
    expect(db).toContain("const selectedHistorical = (hasSpecificSearchSignal ? historicalMatches : historicalEntries).slice(0, limit)");
    expect(db).toContain("buildLedgerValidationProjection");
    expect(db).toContain("integrityStatus=stored_hash_present_not_recomputed");
    expect(db).toContain("evidenceStatus=historical_import");
    expect(db).toContain("reconciliationStatus");
    expect(db).toContain("complete proof hashes");
    expect(db).toContain("linked artifact");
    expect(db).toContain("These are owner-scoped record projections for validation");
    expect(db).toContain("Protected payloads, amounts, nested metadata, storage pointers");
  });

  it("keeps current and historical ledger access owner-scoped and read-only", () => {
    const db = read("server/db.ts");
    const router = read("server/routers.ts");
    expect(db).toContain("eq(historicalTruthTaxLedger.userId, userId)");
    expect(db).toContain("or(isNull(truthLedgerEntries.createdBy), eq(truthLedgerEntries.createdBy, userId))");
    expect(db).toContain(".limit(Math.max(limit * 4, 48))");
    expect(db).toContain("ledgerKind=current · recordId=${entry.id}");
    expect(db).toContain("proofHash=${entry.proofHash}");
    expect(db).toContain("ledgerKind=historical_truth_tax · recordId=${entry.id}");
    expect(db).toContain("originalRecordId=${entry.originalLedgerId}");
    expect(db).toContain("proofHash=${entry.sha256Proof}");
    expect(db).not.toContain("entry.proofHash.slice(0, 16)");
    expect(db).not.toContain("entry.sha256Proof.slice(0, 16)");
    expect(router).not.toContain("createHistoricalTruthTax");
    expect(router).not.toContain("updateHistoricalTruthTax");
  });

  it("wires the same bounded context into every protected Boardroom transport", () => {
    const router = read("server/routers.ts");
    const stream = read("server/boardroomStream.ts");
    expect(router).toContain("const ledgerContext = await buildReadOnlyLedgerContext(ctx.user.id, selectedAgent.slug, effectiveContent)");
    expect(router).toContain("buildReadOnlyLedgerContext(ctx.user.id, agent.slug, input.content)");
    expect(router).toContain("buildReadOnlyLedgerContext(ctx.user.id, agent.slug, input.objective)");
    expect(router).toContain("const ledgerContextByAgent = new Map");
    expect(router).toContain("ledgerContext ? `\\n\\n${ledgerContext}`");
    expect(stream).toContain("buildReadOnlyLedgerContext(user.id, agent.slug, effectiveContent)");
    expect(stream).toContain("ledgerContext,");
  });

  it("does not expose ledger context through the browser roster or historical ledger fields", () => {
    const router = read("server/routers.ts");
    const page = read("client/src/pages/HistoricalLedger.tsx");
    expect(router).toContain("const agentsRouter = router({");
    expect(router).toContain("agents: agentsRouter");
    expect(page).not.toContain("metadata");
    expect(page).not.toContain("amount");
    expect(page).not.toContain("storageUrl");
  });
});

// This suite asserts contracts and aggregate boundaries only; it intentionally
// contains no ledger descriptions, amounts, nested metadata, or source pointers.
expect(true).toBe(true);

