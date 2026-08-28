import { describe, expect, it } from "vitest";
import { AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES } from "../shared/axi";
import { COMPANY_NAME, RECOVERY_BOUNDARIES, RECOVERY_STATUS } from "../shared/recovery";
import { VISIBLE_ROSTER_SCREENSHOT_EVIDENCE } from "../shared/rosterEvidence";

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

  it("preserves the confirmed engineering team profiles with their exact source classes and evidence limits", () => {
    const molecular = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "molecular-engineer");
    const quantumMaterials = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "quantum-materials-integrator");
    const latticeEngineering = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "lattice-engineering-agent");

    expect(molecular?.sourceEvidence).toMatchObject({ kind: "repository", revision: "8563f87" });
    expect(quantumMaterials?.sourceEvidence).toMatchObject({ kind: "repository", revision: "8563f87" });
    expect(latticeEngineering?.sourceEvidence.kind).toBe("supplied-document");
    expect(latticeEngineering?.sourceEvidence.reference).toBe("Lattice_Engineering_Agent__Master_Knowledge_Base.pdf");
    expect([molecular, quantumMaterials, latticeEngineering].every(profile => profile?.operationalBoundary.includes("cannot certify"))).toBe(true);
  });

  it("makes clean-data boundaries visible in the recovery status", () => {
    expect(RECOVERY_STATUS.dataStore).toMatch(/Fresh empty database/);
    expect(RECOVERY_BOUNDARIES.join(" ")).toMatch(/Historical database rows/);
  });

  it("keeps screenshot-derived roster leads separate from active source-backed profiles", () => {
    const activeNames = new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.name));
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.visibleNames).toHaveLength(28);
    expect(new Set(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.visibleNames).size).toBe(28);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.exactSourceBackedMatches).toHaveLength(15);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.exactSourceBackedMatches.every(name => activeNames.has(name))).toBe(true);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.likelyUnconfirmedMatches).toHaveLength(0);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.unmatchedRecoveryLeads).toHaveLength(13);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.unmatchedRecoveryLeads.every(name => !activeNames.has(name))).toBe(true);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.activeProfilesNotShownInVisibleList).toHaveLength(5);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.sha256).toMatch(/^[a-f0-9]{64}$/);
  });
});
