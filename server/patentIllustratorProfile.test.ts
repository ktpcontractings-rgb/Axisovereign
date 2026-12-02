import { describe, expect, it } from "vitest";
import { RECOVERED_AGENT_PROFILES, RECOVERED_AGENT_PROFILE_LOOKUP, suggestRecoveredAgentProfilesFast } from "../shared/axi";

describe("persistent patent illustrator source registration", () => {
  const profile = RECOVERED_AGENT_PROFILE_LOOKUP["patent-illustrator"];
  it("registers exactly one current synthetic Adrian Vale profile", () => {
    expect(RECOVERED_AGENT_PROFILES.filter(p => p.slug === "patent-illustrator")).toHaveLength(1);
    expect(profile).toMatchObject({ name: "Adrian Vale", division: "engineering", sourceEvidence: { kind: "supplied-document", revision: "current" } });
  });
  it("routes patent-drawing requests to him without replacing existing agents", () => {
    expect(suggestRecoveredAgentProfilesFast("Adrian Vale patent illustrator vector drawing reference numeral")[0]?.slug).toBe("patent-illustrator");
    expect(RECOVERED_AGENT_PROFILE_LOOKUP["research-retrieval-agent"].name).toBe("Rocky");
    expect(RECOVERED_AGENT_PROFILE_LOOKUP["chief-of-autonomy"].name).toBe("Rowan Hale");
  });
  it("honors exclusion in cross-agent recommendations", () => {
    expect(suggestRecoveredAgentProfilesFast("patent drawing", ["patent-illustrator"]).some(p => p.slug === "patent-illustrator")).toBe(false);
  });
  it("requires real rendering and separates the performance target from evidence", () => {
    expect(profile.instruction).toContain("render_patent_vector_draft");
    expect(profile.instruction).toContain("performance target, not an established result");
    expect(profile.instruction).toContain("not fine-tuned model weights");
  });
  it("uses owner-approved minimum margins and independent discrepancy logs", () => {
    expect(profile.instruction).toContain("top25mm,left25mm,right15mm,bottom10mm");
    expect(profile.instruction).toContain("written discrepancy log for every figure");
    expect(profile.instruction).toContain("preserve every original unchanged");
  });
  it("has no Root, MER mutation, external release or invented-credential authority", () => {
    expect(profile.instruction).toContain("no Dynamic Root access or disclosure");
    expect(profile.instruction).toContain("agent-initiated MER writes");
    expect(profile.instruction).toContain("not a temporary helper, real human, licensed practitioner, or university graduate");
    expect(profile.instruction).toContain("external transmission");
  });
});
