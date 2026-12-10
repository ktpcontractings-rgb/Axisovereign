import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

function read(relativePath: string) {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8");
}

describe("mobile workspace defensive rendering", () => {
  it("guards recovered referral and ledger labels before uppercase conversion", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    const ledger = read("client/src/pages/HistoricalLedger.tsx");
    expect(boardroom).toContain('(ref.division || "unknown").toUpperCase()');
    expect(ledger).toContain('value?: string | null');
    expect(ledger).toContain('"unknown_event"');
  });
});

describe("public preview defensive rendering", () => {
  it("keeps illustrative evidence content free of recovered agent labels", () => {
    const preview = read("client/src/pages/InvestorPreview.tsx");
    expect(preview).toContain("It contains no client data");
    expect(preview).not.toContain("agent.division");
  });
});

describe("Archimedes Ledger recomputation boundary", () => {
  it("exposes only the bounded server-side recomputation report", () => {
    const db = read("server/db.ts");
    const tools = read("server/agentTools.ts");
    expect(tools).toContain("recompute_ledger_artifact_hashes");
    expect(tools).toContain("artifact-digest-recomputed-only-when-bytes-available");
    expect(db).toContain("recomputeLedgerArtifactHashes");
    expect(db).toContain("historical-import-has-no-recovered-artifact-bytes");
    expect(db).toContain("artifactBytesExposed: false");
    expect(db).toContain("writeOperation: false");
    expect(db).toContain('dynamicRoot: "withheld"');
    expect(db).toContain("storageGet(document.storageKey)");
    expect(db).toContain('status: artifactHash === document.sha256Hash.toLowerCase() && artifactHash === entry.proofHash.toLowerCase() ? "recomputed-match" : "recomputed-conflict"');
  });
});
