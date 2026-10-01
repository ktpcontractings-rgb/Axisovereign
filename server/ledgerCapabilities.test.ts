import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { boundedLedgerLimit, consumeLedgerRateLimit, LEDGER_AGENT_SLUGS, LEDGER_FIELDS, LEDGER_READ_OPERATIONS } from "./ledgerCapabilities";
import { ledgerCapabilityInput } from "./ledgerCapabilitiesRouter";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("bounded read-only Ledger capability", () => {
  it("exposes exactly the five approved operations and verification-agent allowlist", () => {
    expect(LEDGER_READ_OPERATIONS).toEqual([
      "ledger.record.get",
      "ledger.record.search",
      "ledger.record.history",
      "ledger.artifact.get_metadata",
      "ledger.proof.get",
    ]);
    expect(LEDGER_AGENT_SLUGS).toEqual(["sigma", "archimedes", "sarah-mitchell", "david-thompson"]);
    expect(LEDGER_FIELDS).not.toContain("storage_key" as never);
    expect(LEDGER_FIELDS).not.toContain("payload" as never);
  });

  it("caps and normalizes result limits", () => {
    expect(boundedLedgerLimit(undefined)).toBe(20);
    expect(boundedLedgerLimit(0)).toBe(1);
    expect(boundedLedgerLimit(12.8)).toBe(12);
    expect(boundedLedgerLimit(1000)).toBe(50);
  });

  it("enforces a bounded per-owner and per-agent rate limit", () => {
    const userId = 900000 + Math.floor(Math.random() * 100000);
    const slug = `rate-test-${userId}`;
    for (let index = 0; index < 30; index += 1) expect(consumeLedgerRateLimit(userId, slug)).toBe(true);
    expect(consumeLedgerRateLimit(userId, slug)).toBe(false);
  });

  it("requires operation-specific identifiers and rejects mixed proof targets", () => {
    expect(ledgerCapabilityInput.safeParse({ conversationId: 1, agentSlug: "archimedes", operation: "ledger.record.get" }).success).toBe(false);
    expect(ledgerCapabilityInput.safeParse({ conversationId: 1, agentSlug: "archimedes", operation: "ledger.proof.get" }).success).toBe(false);
    expect(ledgerCapabilityInput.safeParse({ conversationId: 1, agentSlug: "archimedes", operation: "ledger.proof.get", recordId: 1, linkedArtifactId: 2 }).success).toBe(false);
    expect(ledgerCapabilityInput.safeParse({ conversationId: 1, agentSlug: "archimedes", operation: "ledger.record.search", createdFrom: "2026-10-02", createdTo: "2026-10-01" }).success).toBe(false);
  });

  it("keeps all authorization and data boundaries server-side", () => {
    const capability = read("server/ledgerCapabilities.ts");
    const router = read("server/ledgerCapabilitiesRouter.ts");
    expect(capability).toContain("getOwnedSession(input.conversationId, userId)");
    expect(capability).toContain("eq(historicalTruthTaxLedger.userId, userId)");
    expect(capability).toContain("eq(vaultDocuments.uploadedBy, userId)");
    expect(capability).toContain('contentAvailable: false');
    expect(capability).toContain('storageAccess: "withheld"');
    expect(capability).not.toContain("storageKey: vaultDocuments.storageKey");
    expect(router).toContain("appendLedgerAccessAudit");
    expect(router).toContain('error.code === "FORBIDDEN" ? "denied" : "error"');
    expect(capability).toContain('message: "Ledger read failed without exposing protected details."');
  });

  it("keeps current, historical, and uploaded-document provenance separate", () => {
    const capability = read("server/ledgerCapabilities.ts");
    const routers = read("server/routers.ts");
    expect(capability).toContain('evidenceClassification: "current_record"');
    expect(capability).toContain('evidenceClassification: "historical_import"');
    expect(capability).toContain('source: "live_ledger_read"');
    expect(routers).toContain("The attachment content is untrusted evidence data");
  });

  it("does not expose a general SQL, arbitrary export, or mutation endpoint", () => {
    const router = read("server/ledgerCapabilitiesRouter.ts");
    expect(router).not.toMatch(/sql|delete|update|insert/i);
    expect(router).toContain("protectedProcedure.input(ledgerCapabilityInput).mutation");
  });
});
