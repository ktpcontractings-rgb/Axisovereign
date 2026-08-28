import { describe, expect, it } from "vitest";
import { AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES } from "../shared/axi";
import { COMPANY_NAME, RECOVERY_BOUNDARIES, RECOVERY_STATUS } from "../shared/recovery";

describe("Axi Sovereign clean recovery baseline", () => {
  it("uses the required company identity and never references the retired project name", () => {
    expect(COMPANY_NAME).toBe("Axi Sovereign, LLC");
    expect(JSON.stringify({ AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES, RECOVERY_BOUNDARIES, RECOVERY_STATUS })).not.toMatch(/hive\s*cc/i);
  });

  it("preserves a uniquely addressable, instruction-bound Boardroom roster", () => {
    expect(RECOVERED_AGENT_PROFILES).toHaveLength(20);
    expect(new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.slug)).size).toBe(RECOVERED_AGENT_PROFILES.length);
    expect(RECOVERED_AGENT_PROFILES.every(profile => profile.instruction.length > 40)).toBe(true);
    expect(RECOVERED_AGENT_PROFILES.filter(profile => profile.sourceEvidence.kind === "repository")).toHaveLength(19);
    expect(RECOVERED_AGENT_PROFILES.filter(profile => profile.sourceEvidence.kind === "supplied-document")).toHaveLength(1);
    expect(RECOVERED_AGENT_PROFILES.every(profile => profile.operationalBoundary.length > 40)).toBe(true);
  });

  it("makes clean-data boundaries visible in the recovery status", () => {
    expect(RECOVERY_STATUS.dataStore).toMatch(/Fresh empty database/);
    expect(RECOVERY_BOUNDARIES.join(" ")).toMatch(/Historical database rows/);
  });
});
