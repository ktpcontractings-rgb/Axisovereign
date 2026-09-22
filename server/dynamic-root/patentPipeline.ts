import type { CalibrationResult } from "./Calibration";
import type { EngineOutputPayload } from "./routers";

export interface DraftedClaim {
  applicationTitle: string;
  draftedAt: string;
  abstract: string;
  independentClaims: string[];
  status: "INTERNAL_DRAFT_REVIEW_REQUIRED";
  filingPerformed: false;
  physicalValidationClaimAllowed: false;
}

export class IPDiscoveryPipeline {
  constructor(private readonly noveltyThreshold = 8.5) {}

  calculateNovelty(payload: EngineOutputPayload, calibration: CalibrationResult) {
    return payload.maxPersistenceHeight / (payload.primeDensity + 1) * Math.log10(calibration.estimatedLoadBearingCapacityPsi || 1);
  }

  evaluateAndDraft(payload: EngineOutputPayload, calibration: CalibrationResult): DraftedClaim | null {
    if (this.calculateNovelty(payload, calibration) < this.noveltyThreshold) return null;
    return {
      applicationTitle: "Dynamic Root Derived Lattice — Internal Draft",
      draftedAt: new Date().toISOString(),
      abstract: "Internal claim-development draft based on sequence-derived geometry metrics; physical performance has not been validated.",
      independentClaims: [
        `A computational method maintaining an observed prime-density metric of ${payload.primeDensity.toFixed(4)} percent.`,
        `A sequence-derived spatial representation with an observed persistence-height metric of ${payload.maxPersistenceHeight.toFixed(6)}.`,
      ],
      status: "INTERNAL_DRAFT_REVIEW_REQUIRED",
      filingPerformed: false,
      physicalValidationClaimAllowed: false,
    };
  }
}
