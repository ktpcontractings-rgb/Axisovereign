import { describe, it, expect, vi } from "vitest";
const h = vi.hoisted(() => ({ invokeLLM: vi.fn().mockResolvedValue({ choices: [{ message: { content: "Test response", tool_calls: [] }, finish_reason: "stop" }] }) }));
vi.mock("./_core/llm", () => ({ invokeLLM: h.invokeLLM }));
import { executeApprovedTool, runAgentWithApprovedTools } from "./agentTools";
const call = (name: string, args = "{}") => ({ id: "test-only", type: "function" as const, function: { name, arguments: args } });
describe("patent illustrator tool scope", () => {
  it.each(["apply_dynamic_root", "prepare_fea_input", "run_tda_sequence_analysis", "read_master_evidence_record", "get_read_only_ledger_context", "generate_reviewable_gcode_draft", "queue_internal_chief_mission", "search_company_database"])("hard-denies out-of-domain tool %s", async name => {
    expect((await executeApprovedTool("patent-illustrator", 1, call(name), 360001)).ok).toBe(false);
  });
  it("denies a renderer call by any other agent before persistence", async () => {
    const r = await executeApprovedTool("sigma", 1, call("render_patent_vector_draft", '{"scene":{}}'), 360001);
    expect(r.ok).toBe(false);
  });
  it("rejects extra raw SVG/code renderer arguments", async () => {
    const r = await executeApprovedTool("patent-illustrator", 1, call("render_patent_vector_draft", '{"scene":{},"svg":"evil"}'), 360001);
    expect(r.ok).toBe(false);
  });
  it("offers only the illustrator allowlist to his model", async () => {
    await runAgentWithApprovedTools({ agentSlug: "patent-illustrator", userId: 1, sessionId: 360001, model: "test", messages: [{ role: "user", content: "synthetic test" }] });
    const request = h.invokeLLM.mock.calls.at(-1)![0];
    expect(request.tools.map((t: any) => t.function.name).sort()).toEqual(["render_patent_vector_draft", "request_agent_collaboration_handoff", "request_rocky_artifact_review", "request_rocky_file_search"].sort());
  });
  it("does not remove the existing Root tool from other agents", async () => {
    await runAgentWithApprovedTools({ agentSlug: "lattice-engineer", userId: 1, sessionId: 390001, model: "test", messages: [{ role: "user", content: "synthetic test" }] });
    const names = h.invokeLLM.mock.calls.at(-1)![0].tools.map((t: any) => t.function.name);
    expect(names).toContain("apply_dynamic_root");
    expect(names).not.toContain("render_patent_vector_draft");
  });
});
