import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BALANCED_PHI_VALIDATION, getBalancedPhiValidationProjection } from "./cryptologyValidation";

const root = path.resolve(import.meta.dirname, "..");

describe("Archimedes balanced-phi validation view", () => {
  it("returns the measured branch-local projection without security claims", () => {
    const result = getBalancedPhiValidationProjection();
    expect(result.ownerAgent).toBe("archimedes");
    expect(result.sourceBranch).toBe("experimental-crypto-pqc");
    expect(result.bucketMapping).toEqual([2, 3, 6, 4]);
    expect(result.sampleSymbols).toBe(100_000);
    expect(result.primeDensityPercent).toBeCloseTo(49.999, 3);
    expect(result.shannonEntropyBitsPerSymbol).toBeLessThanOrEqual(2);
    expect(result.shannonEntropyBitsPerSymbol).not.toBeCloseTo(2.3964, 4);
    expect(result.cryptographicQualification).toBe("not-established");
    expect(result.physicalValidation).toBe("not-performed");
  });

  it("keeps the projection immutable and the route administrator-only", () => {
    expect(Object.isFrozen(BALANCED_PHI_VALIDATION)).toBe(true);
    const routers = fs.readFileSync(path.join(root, "server/routers.ts"), "utf8");
    const page = fs.readFileSync(path.join(root, "client/src/pages/AxiWorkspace.tsx"), "utf8");
    expect(routers).toContain("balancedPhiValidation: adminProcedure");
    expect(page).toContain("CryptologyValidationPage");
    expect(page).toContain("user?.role !== \"admin\"");
    expect(page).toContain("Owner administration required");
  });
});
