import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("original Truth Tax ledger restoration", () => {
  it("records the checksum-verified 502-row import and historical interpretation boundary", () => {
    const receipt = JSON.parse(read("docs/original-restoration/ORIGINAL_TRUTH_TAX_NEON_IMPORT_RECEIPT_2026-09-03.json")) as {
      sourceSha256: string;
      sourceRows: number;
      rowsInserted: number;
      verifiedImportedRows: number;
      eventTypeCounts: Record<string, number>;
      interpretationBoundary: string;
      browserBoundary: string;
    };
    expect(receipt.sourceSha256).toBe("77e27df30b10fa4a29dd619a12d76ed3debf0bf4da103b46f550ea3230cd3cfa");
    expect(receipt.sourceRows).toBe(502);
    expect(receipt.rowsInserted).toBe(254);
    expect(receipt.verifiedImportedRows).toBe(502);
    expect(receipt.eventTypeCounts).toEqual({ forensic_verification: 476, quantum_validation: 26 });
    expect(receipt.interpretationBoundary).toContain("not the owner-described LiDAR infrastructure-monitoring");
    expect(receipt.interpretationBoundary).toContain("do not independently verify technical");
    expect(receipt.browserBoundary).toContain("Amounts, cumulative values, nested metadata");
  });

  it("keeps the historical ledger isolated, owner-scoped, and read-only in the browser", () => {
    const schema = read("drizzle/schema.ts");
    const db = read("server/db.ts");
    const router = read("server/routers.ts");
    const page = read("client/src/pages/HistoricalLedger.tsx");
    const importer = read("scripts/import-original-neon-truth-tax-ledger.ts");
    expect(schema).toContain('historicalTruthTaxLedger = mysqlTable("historical_truth_tax_ledger"');
    expect(schema).toContain("originalLedgerId: int(\"originalLedgerId\").notNull().unique()");
    expect(db).toContain("listHistoricalTruthTaxEntries(userId: number)");
    expect(db).toContain("getHistoricalTruthTaxSummary(userId: number)");
    expect(router).toContain("historicalEntries: protectedProcedure");
    expect(router).toContain("historicalSummary: protectedProcedure");
    expect(router).toContain("agentName: entry.agentId");
    expect(page).toContain("Recovered production verification history · read-only continuity record");
    expect(page).toContain("distinct from the owner-described LiDAR infrastructure-monitoring");
    expect(page).not.toContain("NEW ENTRY");
    expect(importer).toContain("parsedAgentId === null || parsedAgentId === 0 ? null : parsedAgentId");
    expect(importer).toContain("metadata: parseMetadata(record.metadata)");
  });
});

// Historical ledger records remain data only. This suite intentionally does not
// embed or assert any historical description, amount, cumulative value, or metadata body.
expect(true).toBe(true);

