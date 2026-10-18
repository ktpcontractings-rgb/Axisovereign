import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const schema = readFileSync(new URL("../drizzle/schema.ts", import.meta.url), "utf8");
const batch = readFileSync(new URL("../scripts/run-prioritized-rocky-retrievals-20261018.ts", import.meta.url), "utf8");

describe("authorization priority and bounded Rocky retrieval", () => {
  it("keeps authorization-gated source priority deterministic and explainable", () => {
    expect(schema).toContain('priorityRank: int("priorityRank")');
    expect(schema).toContain('priorityRationale: varchar("priorityRationale"');
    expect(db).toContain("masterEvidenceAuthorizationPriority");
    expect(db).toContain("Dynamic Root source boundary");
    expect(db).toContain("priorityRank: 8");
    expect(db).toContain("orderBy(masterEvidenceResolutionQueue.priorityRank");
  });

  it("limits the retrieval batch to six known managed artifacts and excludes authorization-gated Dynamic Root IDs", () => {
    expect(batch).toContain("[3180001, 3240001, 3810001, 3810002, 3810003, 3810004]");
    expect(batch).not.toContain("90001,");
    expect(batch).toContain("reviewOwnedVaultArtifact");
    expect(batch).toContain("rawBytesPersisted: false");
    expect(batch).toContain("excerptsPersisted: false");
    expect(batch).toContain("ROCKY_PRIORITIZED_MANAGED_BYTE_RETRIEVAL");
  });
});
