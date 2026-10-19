import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const workOrder = readFileSync(new URL("../docs/engineering/controlled-geometry-work-order-20261019.md", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../engineering/controlled-geometry-work-order-20261019.json", import.meta.url), "utf8")) as {
  baseline: { immutable: boolean; overwriteAllowed: boolean; vaultIds: number[] };
  status: string;
  gates: Array<{ id: string; status: string }>;
  releasePolicy: Record<string, boolean>;
};

describe("controlled geometry work order", () => {
  it("preserves the original managed package as an immutable baseline", () => {
    expect(manifest.baseline.immutable).toBe(true);
    expect(manifest.baseline.overwriteAllowed).toBe(false);
    expect(manifest.baseline.vaultIds).toEqual([3930003, 3930004, 3930005, 3930006, 3930007, 3930008, 3930009]);
    expect(workOrder).toContain("No repair, cleanup, re-export, or normalization may be written over the baseline bytes.");
  });

  it("blocks downstream FEA and correlation after the recorded G0 repair-study decision", () => {
    expect(manifest.status).toBe("G1_BLOCKED_TOPOLOGY_GATE");
    expect(manifest.gates.find(gate => gate.id === "G0")?.status).toBe("recorded_recommendation_not_professional_signoff");
    expect(manifest.gates.find(gate => gate.id === "G1")?.status).toBe("candidate_created_but_blocked_by_topology");
    expect(manifest.gates.find(gate => gate.id === "G5")?.status).toBe("blocked_until_G4");
    expect(Object.values(manifest.releasePolicy).every(value => value === false)).toBe(true);
    expect(workOrder).toContain("No 15,000 PSI claim is supportable");
  });
});
