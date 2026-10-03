import { describe, expect, it } from "vitest";
import { APPROVED_AGENT_TOOLS, analyzeEngineeringText, buildDynamicRootOperationEnvelope, buildLicensingDiligenceBrief, buildNonconfidentialDataRoomIndex, classifyLicensingResponse, draftLicensingOutreach, generateReviewableGcodeDraft, isArchiveToolAuthorized, isLedgerToolAuthorized, isRootToolAuthorized, isTdaToolAuthorized, planLicensingNextSteps, prepareFeaInput, reviewGcodeProgram, routeLicensingWorkstream } from "./agentTools";
import { runTdaSequenceAnalysis } from "./tda/sequenceAnalysis";
import { readFileSync } from "node:fs";

const streamSource = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const toolSource = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");
const rosterSource = readFileSync(new URL("../shared/axi.ts", import.meta.url), "utf8");

describe("approved Boardroom agent tools", () => {
  it("exposes only the bounded read-only ledger tool", () => {
    expect(APPROVED_AGENT_TOOLS).toHaveLength(18);
    expect(APPROVED_AGENT_TOOLS[0].function.name).toBe("apply_dynamic_root");
    expect(APPROVED_AGENT_TOOLS[1].function.name).toBe("analyze_engineering_text");
    expect(APPROVED_AGENT_TOOLS[2].function.name).toBe("run_tda_sequence_analysis");
    expect(APPROVED_AGENT_TOOLS[3].function.name).toBe("prepare_fea_input");
    expect(APPROVED_AGENT_TOOLS[4].function.name).toBe("request_agent_collaboration_handoff");
    expect(APPROVED_AGENT_TOOLS[5].function.name).toBe("get_read_only_ledger_context");
    expect(APPROVED_AGENT_TOOLS[6].function.name).toBe("recompute_ledger_artifact_hashes");
    expect(APPROVED_AGENT_TOOLS[7].function.name).toBe("index_vault_archive");
    expect(APPROVED_AGENT_TOOLS[8].function.name).toBe("search_vault_archive");
    expect(APPROVED_AGENT_TOOLS[9].function.name).toBe("review_gcode_program");
    expect(APPROVED_AGENT_TOOLS[10].function.name).toBe("generate_reviewable_gcode_draft");
    expect(APPROVED_AGENT_TOOLS[11].function.name).toBe("build_licensing_diligence_brief");
    expect(APPROVED_AGENT_TOOLS[12].function.name).toBe("plan_licensing_next_steps");
    expect(APPROVED_AGENT_TOOLS[13].function.name).toBe("route_licensing_workstream");
    expect(APPROVED_AGENT_TOOLS[14].function.name).toBe("build_nonconfidential_data_room_index");
    expect(APPROVED_AGENT_TOOLS[15].function.name).toBe("record_licensing_interaction");
    expect(APPROVED_AGENT_TOOLS[16].function.name).toBe("classify_licensing_response");
    expect(APPROVED_AGENT_TOOLS[17].function.name).toBe("draft_licensing_outreach");
    expect(APPROVED_AGENT_TOOLS[0].function.parameters.additionalProperties).toBe(false);
    expect(toolSource).toContain("owner-scoped-read-only");
    expect(toolSource).toContain("artifact-digest-not-recomputed");
    expect(toolSource).toContain("artifact-digest-recomputed-only-when-bytes-available");
    expect(toolSource).not.toContain("storageKey");
    expect(toolSource).toContain("restored-dynamic-root-monolith");
    expect(toolSource).toContain("The restored Dynamic Root ran server-side");
    expect(toolSource).not.toContain("storageKey");
    expect(toolSource).toContain("server-side-research-only");
  });

  it("runs the supplied TDA module for a bounded drone-infrastructure analysis", async () => {
    const result = await runTdaSequenceAnalysis({ workstream: "drone-infrastructure", n: 32, seed: 7, source: "sin", extension: "void_abs" });
    expect(result.status).toBe("tda-sequence-analysis-complete");
    expect(result.workstream).toBe("drone-infrastructure");
    expect(result.input.n).toBe(32);
    expect(result.artifact.sha256).toBe("c10cb3e5560742c526c5586d243334a00a1ae7d0e411768208c89300dbb07db7");
    expect(result.provenance.machineControl).toBe(false);
    expect(result.provenance.structuralValidation).toBe(false);
    expect(result.nextAction).toContain("scanner calibration");
  }, 15_000);

  it("carries the bridge 0.5-micron target without claiming scanner or digital-twin validation", async () => {
    const result = await runTdaSequenceAnalysis({ workstream: "bridge-inspection", surfaceResolutionMicrons: 0.5, n: 32, seed: 11, source: "phi", extension: "loop_mod" });
    expect(result.workstream).toBe("bridge-inspection");
    expect(result.measurementTarget.surfaceResolutionMicrons).toBe(0.5);
    expect(result.measurementTarget.status).toBe("target-only-not-measured-by-this-module");
    expect(result.provenance.scannerControl).toBe(false);
    expect(result.provenance.digitalTwinGeneration).toBe(false);
    expect(result.nextAction).toContain("point-cloud registration");
  }, 15_000);

  it("supports weld inspection as analysis only, not NDE acceptance", async () => {
    const result = await runTdaSequenceAnalysis({ workstream: "weld-inspection", surfaceResolutionMicrons: 0.5, n: 32, seed: 13, source: "prime", extension: "bitflip" });
    expect(result.workstream).toBe("weld-inspection");
    expect(result.provenance.weldAcceptance).toBe(false);
    expect(result.provenance.ndeInstrumentControl).toBe(false);
    expect(result.nextAction).toContain("scanner calibration");
  }, 15_000);

  it("supports the materials agent’s metal-inspection workstream", async () => {
    const result = await runTdaSequenceAnalysis({ workstream: "metal-inspection", surfaceResolutionMicrons: 0.5, n: 32, seed: 17, source: "tan", extension: "e_growth" });
    expect(result.workstream).toBe("metal-inspection");
    expect(result.measurementTarget.surfaceResolutionMicrons).toBe(0.5);
    expect(result.provenance.engineeringValidation).toBe(false);
    expect(result.provenance.weldAcceptance).toBe(false);
  }, 15_000);

  it("authorizes only the chain-of-custody agents", () => {
    expect(isLedgerToolAuthorized("sigma")).toBe(true);
    expect(isLedgerToolAuthorized("archimedes")).toBe(true);
    expect(isLedgerToolAuthorized("sarah-mitchell")).toBe(true);
    expect(isLedgerToolAuthorized("david-thompson")).toBe(true);
    expect(isLedgerToolAuthorized("cyrus")).toBe(false);
    expect(isLedgerToolAuthorized("marcus-chen")).toBe(false);
    expect(isArchiveToolAuthorized("research-retrieval-agent")).toBe(true);
    expect(isArchiveToolAuthorized("sigma")).toBe(true);
    expect(isArchiveToolAuthorized("cyrus")).toBe(false);
    expect(isRootToolAuthorized("sigma")).toBe(true);
    expect(isRootToolAuthorized("archimedes")).toBe(true);
    expect(isRootToolAuthorized("lattice-engineering-agent")).toBe(true);
    expect(isRootToolAuthorized("lattice-engineer")).toBe(true);
    expect(isRootToolAuthorized("molecular-engineer")).toBe(true);
    expect(isRootToolAuthorized("fea-simulation-engineer")).toBe(true);
    expect(isRootToolAuthorized("sarah-mitchell")).toBe(false);
    expect(isRootToolAuthorized("cyrus")).toBe(false);
    expect(isTdaToolAuthorized("molecular-engineer")).toBe(true);
    expect(isTdaToolAuthorized("lattice-engineer")).toBe(true);
    expect(isTdaToolAuthorized("sigma")).toBe(true);
    expect(isTdaToolAuthorized("cyrus")).toBe(false);
    expect(rosterSource).toContain("DOT weld-inspection workflow");
    expect(rosterSource).toContain('slug: "research-retrieval-agent"');
    expect(toolSource).toContain("AUTHORIZED_TDA_AGENTS");
  });

  it("runs the restored Root server-side and returns bounded derived outputs without exposing Root substance", () => {
    const result = buildDynamicRootOperationEnvelope({
      machineProfile: "LPBF-01",
      material: "Ti-6Al-4V",
      process: "LPBF",
      toolpathObjective: "review-only coupon",
      units: "mm, MPa",
      parameters: "sequenceLength=32; xScale=1; yScale=0.5; zScale=0.01; targetPsi=15000; layer=30um; power=200W; speed=900mm/s",
    });
    expect(result.status).toBe("derived-output-generated-requires-qualified-review");
    expect(result.provider).toBe("restored-dynamic-root-monolith");
    expect(result.derivedOutput?.sequenceLength).toBe(32);
    expect(result.geometry?.pointCount).toBe(32);
    expect(result.geometry?.points).toHaveLength(32);
    expect(result.geometry?.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.gcode?.content).toContain("M5 ; energy/tool output forced OFF");
    expect(result.gcode?.content).toContain("ROOT_DERIVED_31");
    expect(result.gcode?.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(result.provenance?.rootSubstanceExposed).toBe(false);
    expect(result.provenance?.externalTransmission).toBe(false);
    expect(result.provenance?.machineExecution).toBe(false);
    expect(result.unresolved).toContain("machine-postprocessor");
    expect(result.physicalValidation).toBe("not-performed");
    expect(result.inputManifestHash).toMatch(/^[a-f0-9]{64}$/);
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

  it("builds an evidence-bound licensing brief and staged operating plan", () => {
    const brief = buildLicensingDiligenceBrief({ target: "Banking security counterparty", offering: "Dynamic Root licensing discussion", evidenceSummary: "Owner-supplied assignment and technical records; independent recomputation pending", requestedOutcome: "Confidential evaluation meeting" });
    expect(brief.status).toBe("internal-diligence-brief");
    expect(brief.requiredArtifacts).toContain("ownership and chain-of-title records");
    expect(brief.approvalGates).toContain("Chairman approval before any external transmission");
    const plan = planLicensingNextSteps({ target: "Banking security counterparty", objective: "Prepare a diligence-ready pilot discussion", evidenceStatus: "Stored hashes; source artifacts require review", constraints: "No external send without Chairman approval" });
    expect(plan.status).toBe("internal-licensing-plan");
    expect(plan.stages).toHaveLength(5);
    expect(plan.prohibitions).toContain("no external send");
  });

  it("creates draft-only outreach and never represents an external action as complete", () => {
    const draft = draftLicensingOutreach({ recipient: "Bank security team", subject: "Confidential evaluation discussion", offering: "Axi-Sovereign security technology", supportedClaims: "Documented owner-supplied materials are available for controlled review", requestedMeeting: "Discuss evaluation scope and diligence requirements" });
    expect(draft.status).toBe("draft-only-chairman-review-required");
    expect(draft.externalAction).toBe("not-performed");
    expect(draft.draft).toContain("This draft is not an offer");
    expect(draft.requiredReview).toContain("Chairman approval");
  });

  it("routes specialists, indexes safe materials, and classifies inbound responses without replying", () => {
    const routing = routeLicensingWorkstream({ objective: "Prepare a security licensing pilot", evidenceStatus: "Owner-supplied claims; diligence pending", constraints: "No external send" });
    expect(routing.status).toBe("internal-specialist-routing");
    expect(routing.referrals).toHaveLength(5);
    const room = buildNonconfidentialDataRoomIndex({ target: "Banking counterparty", materials: "Public capability brief\nDynamic Root geometry — protected\nStored patent assignment — counsel review" });
    expect(room.status).toBe("internal-data-room-index");
    expect(room.entries?.[1]?.disclosureStatus).toBe("counsel-review-required");
    const response = classifyLicensingResponse({ counterparty: "Forge Digital", responseText: "We would be happy to discuss your NX and Simcenter needs on a call." });
    expect(response.category).toBe("interest-or-discovery");
    expect(response.externalAction).toBe("not-performed");
  });

  it("uses the shared tool loop in the canonical one-room stream", () => {
    expect(streamSource).toContain('import { runAgentWithApprovedTools } from "./agentTools";');
    expect(streamSource).toContain("runAgentWithApprovedTools({");
    expect(streamSource).toContain("agentSlug: agent.slug");
    expect(streamSource).toContain("userId: user.id");
    expect(streamSource).toContain("Approved server-side tools are available");
    expect(streamSource).toContain("recompute_ledger_artifact_hashes");
    expect(streamSource).toContain("historical metadata-only records as not recomputed");
    expect(streamSource).toContain("a denied or unavailable tool result must be reported as a gap");
  });
});
