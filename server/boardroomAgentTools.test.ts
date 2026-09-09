import { describe, expect, it } from "vitest";
import { APPROVED_AGENT_TOOLS, analyzeEngineeringText, generateReviewableGcodeDraft, isLedgerToolAuthorized, isRootToolAuthorized, prepareFeaInput, reviewGcodeProgram } from "./agentTools";
import { readFileSync } from "node:fs";

const streamSource = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const toolSource = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");

describe("approved Boardroom agent tools", () => {
  it("exposes only the bounded read-only ledger tool", () => {
    expect(APPROVED_AGENT_TOOLS).toHaveLength(6);
    expect(APPROVED_AGENT_TOOLS[0].function.name).toBe("apply_dynamic_root");
    expect(APPROVED_AGENT_TOOLS[1].function.name).toBe("analyze_engineering_text");
    expect(APPROVED_AGENT_TOOLS[2].function.name).toBe("prepare_fea_input");
    expect(APPROVED_AGENT_TOOLS[3].function.name).toBe("get_read_only_ledger_context");
    expect(APPROVED_AGENT_TOOLS[4].function.name).toBe("review_gcode_program");
    expect(APPROVED_AGENT_TOOLS[5].function.name).toBe("generate_reviewable_gcode_draft");
    expect(APPROVED_AGENT_TOOLS[0].function.parameters.additionalProperties).toBe(false);
    expect(toolSource).toContain("owner-scoped-read-only");
    expect(toolSource).toContain("artifact-digest-not-recomputed");
    expect(toolSource).not.toContain("storageKey");
    expect(toolSource).toContain("root_provider_unavailable");
    expect(toolSource).toContain("No geometry, G-code, validation result, or substitute hash was produced");
    expect(toolSource).not.toContain("storageKey");
  });

  it("authorizes only the chain-of-custody agents", () => {
    expect(isLedgerToolAuthorized("sigma")).toBe(true);
    expect(isLedgerToolAuthorized("archimedes")).toBe(true);
    expect(isLedgerToolAuthorized("sarah-mitchell")).toBe(true);
    expect(isLedgerToolAuthorized("david-thompson")).toBe(true);
    expect(isLedgerToolAuthorized("cyrus")).toBe(false);
    expect(isLedgerToolAuthorized("marcus-chen")).toBe(false);
    expect(isRootToolAuthorized("sigma")).toBe(true);
    expect(isRootToolAuthorized("archimedes")).toBe(true);
    expect(isRootToolAuthorized("lattice-engineering-agent")).toBe(true);
    expect(isRootToolAuthorized("molecular-engineer")).toBe(true);
    expect(isRootToolAuthorized("sarah-mitchell")).toBe(false);
    expect(isRootToolAuthorized("cyrus")).toBe(false);
  });

  it("screens explicit engineering text without claiming CAD or FEA validity", () => {
    const result = analyzeEngineeringText("coupon.obj", `v 0 0 0
v 1 0 0
f 1 2 3
`);
    expect(result.reviewOnly).toBe(true);
    expect(result.vertexCount).toBe(2);
    expect(result.faceCount).toBe(1);
    expect(result.evidenceBoundary).toContain("No CAD validity");
  });

  it("prepares FEA inputs without running a solver or claiming physical validation", () => {
    const result = prepareFeaInput({ material: "Ti-6Al-4V", units: "mm, MPa", loadCase: "compression", constraints: "fixed base", meshPlan: "convergence study", acceptanceTarget: "owner-supplied target" });
    expect(result.status).toBe("prepared-for-qualified-review");
    expect(result.reviewOnly).toBe(true);
    expect(result.physicalValidation).toBe("not-performed");
    expect(result.nextAction).toContain("Qualified analyst");
  });

  it("generates only reviewable drafts from explicit parameters", () => {
    const draft = generateReviewableGcodeDraft({ machineProfile: "LPBF-01", material: "Ti-6Al-4V", process: "LPBF", toolpathObjective: "coupon perimeter", parameters: "layer=30um; power=200W; speed=900mm/s" });
    expect(draft.reviewOnly).toBe(true);
    expect(draft.approvalRequired).toBe(true);
    expect(draft.physicalValidation).toBe("not-performed");
    expect(draft.gcode).toContain("DRAFT ONLY");
    expect(draft.gcode).toContain("Ti-6Al-4V");
    expect(reviewGcodeProgram(draft.gcode, "LPBF-01").reviewOnly).toBe(true);
    expect(reviewGcodeProgram(draft.gcode, "LPBF-01").evidenceBoundary).toContain("physical validation");
  });

  it("uses the shared tool loop in the canonical one-room stream", () => {
    expect(streamSource).toContain('import { runAgentWithApprovedTools } from "./agentTools";');
    expect(streamSource).toContain("runAgentWithApprovedTools({");
    expect(streamSource).toContain("agentSlug: agent.slug");
    expect(streamSource).toContain("userId: user.id");
    expect(streamSource).toContain("Approved server-side tools are available");
    expect(streamSource).toContain("a denied or unavailable tool result must be reported as a gap");
  });
});
