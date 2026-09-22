import { describe, expect, it } from "vitest";
import { DynamicRootMonolith } from "./dynamic-root/dynamicRootMonolith";
import { CalibrationEngine } from "./dynamic-root/Calibration";
import { DynamicRootRouter } from "./dynamic-root/routers";
import { IPDiscoveryPipeline } from "./dynamic-root/patentPipeline";

describe("recovered Dynamic Root architecture baseline", () => {
  it("runs the recovered weave equation and TDA point-cloud pipeline", () => {
    const result = new DynamicRootMonolith(32).runPipeline();
    expect(result.sequenceLength).toBe(32);
    expect(result.weave).toHaveLength(32);
    expect(result.pointCloud).toHaveLength(32);
    expect(result.persistenceHeights).toHaveLength(31);
    expect(result.physicalValidation).toBe("not-performed");
  });

  it("keeps calibration heuristic separate from physical validation", () => {
    const result = new DynamicRootMonolith(16).runPipeline();
    const calibration = CalibrationEngine.analyzeLatticeIntegrity(result.pointCloud, 15_000);
    expect(calibration.method).toBe("sequence-geometry-heuristic");
    expect(calibration.physicalValidation).toBe("not-performed");
  });

  it("routes only restricted internal payloads and never auto-files claims", () => {
    const output = new DynamicRootMonolith(16).runPipeline();
    const payload = { timestamp: new Date(0).toISOString(), sequenceLength: output.sequenceLength, primeDensity: output.primeDensity, maxPersistenceHeight: output.maxPersistenceHeight, clearanceLevel: "TOP_SECRET" as const, physicalValidation: "not-performed" as const };
    expect(new DynamicRootRouter().routeInternal("molecular-engineer", payload).accepted).toBe(true);
    const draft = new IPDiscoveryPipeline(0).evaluateAndDraft(payload, CalibrationEngine.analyzeLatticeIntegrity(output.pointCloud));
    expect(draft?.filingPerformed).toBe(false);
    expect(draft?.physicalValidationClaimAllowed).toBe(false);
  });
});
