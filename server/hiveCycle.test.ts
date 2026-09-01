import { describe, expect, it } from "vitest";
import { buildLiveHiveRunHash, inferHiveOpportunitySector, mayCreateHiveOpportunity, prioritizeSourceBackedHiveSpecialists } from "./hiveCycle";

describe("live Hive commercial handoff controls", () => {
  it("routes technical objectives without inventing market evidence", () => {
    expect(inferHiveOpportunitySector("Ti-6Al-4V lattice validation")).toBe("materials");
    expect(inferHiveOpportunitySector("aerospace thermal shield")).toBe("space");
    expect(inferHiveOpportunitySector("unclassified research question")).toBe("other");
  });

  it("prioritizes the four direct source-backed engineering profiles for matching R&D objectives", () => {
    expect(prioritizeSourceBackedHiveSpecialists("Ti-6Al-4V LPBF lattice validation", ["elena-vasquez"], 4)).toEqual([
      "lattice-engineering-agent",
      "quantum-materials-integrator",
      "molecular-engineer",
      "dr-patricia-huang",
    ]);
    expect(prioritizeSourceBackedHiveSpecialists("general licensing strategy", ["marcus-chen", "sigma"], 4)).toEqual(["marcus-chen", "sigma"]);
  });

  it("requires a real specialist response and real synthesis before an idea candidate", () => {
    const observed = [{ slug: "lattice-engineering-agent", content: "A sufficiently detailed generated research response.", generated: true }];
    const continuity = [{ slug: "lattice-engineering-agent", content: "Continuity mode only; no finding.", generated: false }];
    expect(mayCreateHiveOpportunity(observed, "A real synthesis with next research actions.", true)).toBe(true);
    expect(mayCreateHiveOpportunity(continuity, "A real synthesis with next research actions.", true)).toBe(false);
    expect(mayCreateHiveOpportunity(observed, "Continuity synthesis is unavailable.", false)).toBe(false);
  });

  it("hashes the same observed run deterministically regardless of response order", () => {
    const basis = { sessionId: 1, sprintId: 2, objective: "bounded objective", synthesis: "observed synthesis", synthesisGenerated: true };
    const first = buildLiveHiveRunHash({ ...basis, responses: [{ slug: "sigma", content: "B", generated: true }, { slug: "archimedes", content: "A", generated: true }] });
    const second = buildLiveHiveRunHash({ ...basis, responses: [{ slug: "archimedes", content: "A", generated: true }, { slug: "sigma", content: "B", generated: true }] });
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
  });
});
