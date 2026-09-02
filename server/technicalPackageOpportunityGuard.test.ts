import { describe, expect, it } from "vitest";
import { sourceOpportunityPackageEligibilityError } from "./licensingGuards";

describe("technical package source-opportunity gate", () => {
  it("allows only opportunities already advanced to candidate review or later package review", () => {
    expect(sourceOpportunityPackageEligibilityError("candidate")).toBeNull();
    expect(sourceOpportunityPackageEligibilityError("counsel_review")).toBeNull();
    expect(sourceOpportunityPackageEligibilityError("package_ready")).toBeNull();
  });

  it("blocks idea, research, archived, and missing states", () => {
    expect(sourceOpportunityPackageEligibilityError("idea")).toMatch(/candidate review/i);
    expect(sourceOpportunityPackageEligibilityError("research")).toMatch(/candidate review/i);
    expect(sourceOpportunityPackageEligibilityError("archived")).toMatch(/candidate review/i);
    expect(sourceOpportunityPackageEligibilityError(undefined)).toMatch(/candidate review/i);
  });
});
