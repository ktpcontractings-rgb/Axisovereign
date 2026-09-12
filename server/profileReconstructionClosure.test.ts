import { describe, expect, it } from "vitest";
import { RECOVERED_AGENT_PROFILES, SOURCE_BACKED_AGENT_PROFILES } from "../shared/axi";
import { PROFILE_RECONSTRUCTION_CLOSURE, VISIBLE_ROSTER_SCREENSHOT_EVIDENCE } from "../shared/rosterEvidence";

describe("owner-approved profile reconstruction closure", () => {
  it("closes the current milestone at exactly twenty direct source-backed active profiles", () => {
    expect(PROFILE_RECONSTRUCTION_CLOSURE.currentMilestoneClosed).toBe(true);
    expect(PROFILE_RECONSTRUCTION_CLOSURE.currentActiveSourceBackedCount).toBe(20);
    expect(SOURCE_BACKED_AGENT_PROFILES).toHaveLength(20);
    expect(new Set(SOURCE_BACKED_AGENT_PROFILES.map(profile => profile.slug)).size).toBe(20);
    expect(RECOVERED_AGENT_PROFILES.some(profile => profile.slug === "sigma-2")).toBe(true);
  });

  it("keeps profiles twenty-one through forty-two in a future, non-activated evidence-import phase", () => {
    const future = PROFILE_RECONSTRUCTION_CLOSURE.futureEvidenceImport;
    expect(future.ordinalStart).toBe(21);
    expect(future.ordinalEnd).toBe(42);
    expect(future.expectedCount).toBe(22);
    expect(future.status).toBe("future_evidence_import");
    expect(future.activationAuthorized).toBe(false);
    expect(future.requiredEvidence).toContain("attributable direct profile definition");
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.unmatchedRecoveryLeads.every(name => !RECOVERED_AGENT_PROFILES.some(profile => profile.name === name))).toBe(true);
  });
});
