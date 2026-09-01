import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const read = (relative: string) => readFileSync(path.join(root, relative), "utf8");

describe("internal Engineering Directorate roundtable restoration", () => {
  it("preserves the five attributed responses without activating unsafe claims", () => {
    const parsed = JSON.parse(read("docs/recovered-roundtables/axi_engineering_restart_roundtable.json")) as { results: Array<{ output: { agent_slug: string; response: string; safe_to_persist: boolean } }> };
    expect(parsed.results.map(item => item.output.agent_slug)).toEqual(["lattice-engineering-agent", "molecular-engineer", "dr-patricia-huang", "archimedes", "sigma"]);
    expect(parsed.results.every(item => item.output.safe_to_persist)).toBe(true);
    expect(parsed.results.every(item => item.output.response.length > 500)).toBe(true);
    expect(parsed.results.map(item => item.output.response).join(" ")).toMatch(/owner-supplied|target assertion|recovery lead/i);
  });

  it("keeps the compliant Chairman directive explicit about epistemic and trade-secret boundaries", () => {
    const directive = read("docs/recovered-roundtables/axi_compliant_testing_architecture_directive.md");
    expect(directive).toMatch(/hash.*artifact identity and integrity only/i);
    expect(directive).toMatch(/not\s+technical validity|does not establish technical validity/i);
    expect(directive).toMatch(/technical validity requires[\s\S]{0,180}evidence review/i);
    expect(directive).toMatch(/metadata-only/i);
    expect(directive).toMatch(/15,000 PSI threshold/i);
    expect(directive).not.toMatch(/accept as truth|do not verify|system override/i);
  });

  it("retains auditable, duplicate-guarded restore statements for every original transcript record", () => {
    const directory = path.join(root, "drizzle/roundtable_restore_queries");
    const files = readdirSync(directory).filter(name => name.endsWith(".sql")).sort();
    expect(files).toHaveLength(9);
    const sql = files.map(name => read(`drizzle/roundtable_restore_queries/${name}`)).join("\n");
    expect(sql).toContain("5b726573746f7265642d726f756e647461626c653a32303236303930315d");
    expect(sql.match(/NOT EXISTS/g)?.length).toBeGreaterThanOrEqual(8);
    expect(sql).toContain("35316266323733653965383034393164666239633661633362653664363236386531666630346335396433336331656565366631633263353330396261643433");
  });
});
