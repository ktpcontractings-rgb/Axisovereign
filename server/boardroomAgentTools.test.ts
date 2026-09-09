import { describe, expect, it } from "vitest";
import { APPROVED_AGENT_TOOLS, generateReviewableGcodeDraft, isLedgerToolAuthorized, isRootToolAuthorized, reviewGcodeProgram } from "./agentTools";
import { readFileSync } from "node:fs";

const streamSource = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const toolSource = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");

describe("approved Boardroom agent tools", () => {
  it("exposes only the bounded read-only ledger tool", () => {
    expect(APPROVED_AGENT_TOOLS).toHaveLength(4);
    expect(APPROVED_AGENT_TOOLS[0].function.name).toBe("apply_dynamic_root");
    expect(APPROVED_AGENT_TOOLS[1].function.name).toBe("get_read_only_ledger_context");
    expect(APPROVED_AGENT_TOOLS[2].function.name).toBe("review_gcode_program");
    expect(APPROVED_AGENT_TOOLS[3].function.name).toBe("generate_reviewable_gcode_draft");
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
