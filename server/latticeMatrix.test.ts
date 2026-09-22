import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BALANCED_PHI_PARAMETERS, balancedPhiSource, generateLatticeMatrix } from "./dynamic-root/LatticeMatrix";

describe("experimental balanced phi lattice matrix", () => {
  it("locks the requested phase and bucket map", () => {
    expect(BALANCED_PHI_PARAMETERS.phase).toBe(0.175);
    expect(BALANCED_PHI_PARAMETERS.buckets).toEqual([2, 3, 6, 4]);
    expect(BALANCED_PHI_PARAMETERS.securityStatus).toContain("not-a-private-key-generator");
  });

  it("is deterministic and translates row-major into a headless matrix", () => {
    const sequence = balancedPhiSource(12);
    const result = generateLatticeMatrix(3, 4);
    expect(result.sequence).toEqual(sequence);
    expect(result.matrix).toEqual([sequence.slice(0, 4), sequence.slice(4, 8), sequence.slice(8, 12)]);
  });

  it("measures rather than assumes entropy and prime density at scale", () => {
    const result = generateLatticeMatrix(100, 1000);
    expect(result.shannonEntropyBitsPerSymbol).toBeGreaterThan(1.9999);
    expect(result.shannonEntropyBitsPerSymbol).toBeLessThanOrEqual(2);
    expect(result.shannonEntropyBitsPerSymbol).not.toBeCloseTo(2.3964, 4);
    expect(result.primeDensityPercent).toBeGreaterThan(49.9);
    expect(result.primeDensityPercent).toBeLessThan(50.1);
    expect(result.primeDensityPercent).not.toBeCloseTo(95.11, 2);
  });

  it("keeps Polyhedra and Dynamic Root React calibration UI purged", () => {
    expect(existsSync("client/src/components/dynamic-root/Polyhedra.tsx")).toBe(false);
    expect(existsSync("client/src/components/dynamic-root/Calibration.tsx")).toBe(false);
  });
});
