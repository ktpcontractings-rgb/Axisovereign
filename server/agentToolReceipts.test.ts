import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
const db = vi.hoisted(() => ({ handoff: vi.fn() }));
vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));
vi.mock("./db", async (original) => ({
  ...(await original<typeof import("./db")>()),
  getRecoveredAgents: vi.fn(async () => [{ slug: "sigma", status: "active" }]),
  createAgentCollaborationHandoff: db.handoff,
}));
import { invokeLLM } from "./_core/llm";
import {
  runAgentWithApprovedTools,
  type ApprovedToolReceipt,
} from "./agentTools";
const llm = vi.mocked(invokeLLM);
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const reply = (
  content: string | null,
  tool_calls?: unknown[],
  finish_reason = "stop",
) =>
  ({
    choices: [
      {
        message: { content, ...(tool_calls ? { tool_calls } : {}) },
        finish_reason,
      },
    ],
  }) as any;
const input = {
  agentSlug: "fea-simulation-engineer",
  userId: 1,
  sessionId: 10,
  model: "gpt-5-mini",
  maxTokens: 650,
  messages: [
    {
      role: "user" as const,
      content: "Prepare declared FEA inputs, not a solver result",
    },
  ],
};
const call = (name: string, args: unknown, id = "tool-1") => ({
  id,
  type: "function",
  function: { name, arguments: JSON.stringify(args) },
});
const fea = {
  material:
    "Declared isotropic 316L approximation, E=193 GPa, nu=0.30; unvalidated",
  units: "mm,N,MPa",
  loadCase: "1 N axial compression",
  constraints: "Fixed bottom; top axial displacement",
  meshPlan: "Quadratic tetrahedra, three mesh sizes for future convergence",
  acceptanceTarget:
    "Compare stiffness across meshes; no safety acceptance claim",
};
describe("actual approved-tool execution receipts (offline model responses)", () => {
  beforeEach(() => llm.mockReset());
  it("hashes exact arguments and real FEA envelope result without claiming solver execution", async () => {
    const requested = call("prepare_fea_input", fea);
    llm
      .mockResolvedValueOnce(reply(null, [requested], "tool_calls"))
      .mockResolvedValueOnce(
        reply("FEA input envelope prepared; no solver ran."),
      );
    const receipts: ApprovedToolReceipt[] = [];
    await runAgentWithApprovedTools({
      ...input,
      onToolResult: (r) => {
        receipts.push(r);
      },
    });
    const toolMessage = llm.mock.calls[1][0].messages.find(
      (m) => m.role === "tool",
    )!;
    const result = JSON.parse(toolMessage.content as string);
    expect(result.ok).toBe(true);
    expect(result.authorization).toBe("review-only-no-solver-access");
    expect(receipts).toEqual([
      {
        tool: "prepare_fea_input",
        callId: "tool-1",
        executed: true,
        ok: true,
        argumentsSha256: hash(requested.function.arguments),
        resultSha256: hash(toolMessage.content as string),
      },
    ]);
    expect(JSON.stringify(receipts)).not.toContain(fea.material);
  });
  it("records an actual restricted-tool denial as unsuccessful, preserving the existing allowlist", async () => {
    llm
      .mockResolvedValueOnce(
        reply(null, [call("apply_dynamic_root", {}, "denied")], "tool_calls"),
      )
      .mockResolvedValueOnce(reply("Denied; no operation performed."));
    const receipts: ApprovedToolReceipt[] = [];
    await runAgentWithApprovedTools({
      ...input,
      agentSlug: "sarah-mitchell",
      onToolResult: (r) => {
        receipts.push(r);
      },
    });
    expect(receipts[0]).toMatchObject({
      tool: "apply_dynamic_root",
      callId: "denied",
      executed: true,
      ok: false,
    });
    expect(
      JSON.parse(
        llm.mock.calls[1][0].messages.find((m) => m.role === "tool")!
          .content as string,
      ).error,
    ).toContain("not authorized");
  });
  it("does not report per-round skipped calls as executed", async () => {
    llm
      .mockResolvedValueOnce(
        reply(
          null,
          Array.from({ length: 4 }, (_, i) =>
            call("prepare_fea_input", fea, String(i)),
          ),
          "tool_calls",
        ),
      )
      .mockResolvedValueOnce(reply("Recorded bounded inputs."));
    const receipts: ApprovedToolReceipt[] = [];
    await runAgentWithApprovedTools({
      ...input,
      onToolResult: (r) => {
        receipts.push(r);
      },
    });
    expect(receipts.map((r) => [r.executed, r.ok])).toEqual([
      [true, true],
      [true, true],
      [true, true],
      [false, false],
    ]);
  });
  it("finalizes with the same evidence without replaying the tool or duplicating its receipt", async () => {
    llm
      .mockResolvedValueOnce(
        reply(null, [call("prepare_fea_input", fea)], "tool_calls"),
      )
      .mockResolvedValueOnce(reply(null, undefined, "length"))
      .mockResolvedValueOnce(reply("Completed input preparation only."));
    const receipts: ApprovedToolReceipt[] = [];
    await runAgentWithApprovedTools({
      ...input,
      onToolResult: (r) => {
        receipts.push(r);
      },
    });
    expect(receipts).toHaveLength(1);
    expect(llm.mock.calls[2][0].toolChoice).toBe("none");
    expect(
      llm.mock.calls[2][0].messages.filter((m) => m.role === "tool"),
    ).toHaveLength(1);
  });
  it("stops when a receipt sink fails, rather than replaying a tool", async () => {
    llm.mockResolvedValueOnce(
      reply(null, [call("prepare_fea_input", fea)], "tool_calls"),
    );
    const sink = vi.fn(() => {
      throw new Error("receipt persistence unavailable");
    });
    await expect(
      runAgentWithApprovedTools({ ...input, onToolResult: sink }),
    ).rejects.toThrow("receipt persistence unavailable");
    expect(sink).toHaveBeenCalledTimes(1);
    expect(llm).toHaveBeenCalledTimes(1);
  });
  it("preserves uncertain execution when a persistence helper throws after a simulated side effect", async () => {
    let writes = 0;
    db.handoff.mockImplementationOnce(async () => {
      writes += 1;
      throw new Error("network failure after write");
    });
    llm.mockResolvedValueOnce(
      reply(
        null,
        [
          call("request_agent_collaboration_handoff", {
            toAgentSlug: "sigma",
            collaborationType: "handoff",
            objective: "Inspect the internal study inputs",
            packet: "Declared input review only",
          }),
        ],
        "tool_calls",
      ),
    );
    const receipts: ApprovedToolReceipt[] = [];
    await expect(
      runAgentWithApprovedTools({
        ...input,
        onToolResult: (r) => {
          receipts.push(r);
        },
      }),
    ).rejects.toThrow("network failure after write");
    expect(writes).toBe(1);
    expect(llm).toHaveBeenCalledTimes(1);
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({
      tool: "request_agent_collaboration_handoff",
      executed: true,
      ok: false,
      outcome: "exception-completion-unknown",
    });
  });
});
