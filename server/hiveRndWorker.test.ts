import { createHash } from "node:crypto";
import type { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  authenticate: vi.fn(),
  job: vi.fn(),
  claim: vi.fn(),
  plan: vi.fn(),
  recordPlan: vi.fn(),
  review: vi.fn(),
  release: vi.fn(),
  handoff: vi.fn(),
  sprint: vi.fn(),
  endSprint: vi.fn(),
  message: vi.fn(),
  recordRun: vi.fn(),
  bootstrap: vi.fn(),
  llm: vi.fn(),
  roster: [] as any[],
  archive: vi.fn(),
}));
vi.mock("./_core/sdk", () => ({
  sdk: { authenticateRequest: m.authenticate },
}));
vi.mock("./_core/llm", () => ({ invokeLLM: m.llm }));
vi.mock("./db", async (original) => ({
  ...(await original<typeof import("./db")>()),
  getDb: vi.fn(async () => ({
    select: () => ({ from: () => ({ where: async () => m.roster }) }),
  })),
  getRecoveredAgents: m.bootstrap,
  getHiveWorkerJobByTaskUid: m.job,
  getOrCreateBoardroomSession: vi.fn(async () => ({ id: 23 })),
  getHistoricalAgentMemory: vi.fn(async () => []),
  buildReadOnlyLedgerContext: vi.fn(async () => ""),
  createResearchSprint: m.sprint,
  updateResearchSprintState: m.endSprint,
  createAgentCollaborationHandoff: m.handoff,
  appendMessage: m.message,
  recordHiveWorkerRun: m.recordRun,
}));
vi.mock("./autonomyChief", async (original) => ({
  ...(await original<typeof import("./autonomyChief")>()),
  claimChiefMission: m.claim,
  planChiefMission: m.plan,
  recordChiefPlan: m.recordPlan,
  reviewChiefMission: m.review,
  releaseChiefMissionOnError: m.release,
}));
vi.mock("./vaultArchival", () => ({ archiveToVault: m.archive }));
import { runHiveWorker } from "./hiveWorker";
import { BOARDROOM_LEADER_SLUGS } from "./agentHierarchy";
import { isClearTransientChiefFailure } from "./autonomyChief";
const objective =
  "Prepare an internal 316L compression-study input envelope from declared assumptions";
const mission = {
  id: 42,
  ownerId: 1,
  workerId: 1,
  state: "active",
  objective,
  nextAction: objective,
  runCount: 0,
  evidenceRefs: [],
  constraints: "Internal only",
};
const feaArgs = {
  material: "316L assumed isotropic E=193 GPa, nu=0.30",
  units: "mm,N,MPa",
  loadCase: "1 N compression",
  constraints: "Fixed base",
  meshPlan: "Three mesh sizes",
  acceptanceTarget: "Sensitivity study only, not safety acceptance",
};
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
function response() {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
}
describe("scheduled Hive exploration orchestration (offline DB/model doubles, real approved-tool executor)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.roster = [
      {
        id: 10,
        slug: "fea-simulation-engineer",
        name: "FEA",
        originalAgentId: 10,
        status: "active",
        specialty: "finite element",
        division: "engineering",
        systemPrompt: "Declared-input engineering analyst",
      },
      ...BOARDROOM_LEADER_SLUGS.map((slug, i) => ({
        id: 20 + i,
        slug,
        name: slug,
        originalAgentId: 20 + i,
        status: "active",
        specialty: "department synthesis",
        division: "command",
        systemPrompt: "Internal department analyst",
      })),
    ];
    m.authenticate.mockResolvedValue({
      isCron: true,
      taskUid: "test-task-not-a-real-credential",
    });
    m.job.mockResolvedValue({
      id: 1,
      ownerId: 1,
      status: "active",
      objective,
      runCount: 0,
      maxAgentsPerRun: 4,
      maxTokensPerAgent: 650,
      scheduleCronTaskUid: "test-task-not-a-real-credential",
    });
    m.claim.mockResolvedValue(mission);
    m.plan.mockResolvedValue({
      tasks: [
        {
          agentSlug: "fea-simulation-engineer",
          task: "Prepare declared compression study inputs with prepare_fea_input",
          evidenceRequired:
            "Explicit assumptions and a real input-envelope result",
        },
      ],
      dependency: "No external sources needed for declared assumptions",
      nextAction: "Compare mesh choices in a bounded follow-up",
    });
    m.review.mockResolvedValue({
      status: "queued",
      nextAction: "Compare mesh choices",
      blocker: "",
      observed: "Input packet prepared, no solver ran",
      lane: "exploration",
      rndState: "iteration_queued",
    });
    m.sprint.mockResolvedValue(17);
    m.handoff.mockResolvedValue(91);
    m.archive.mockResolvedValue({ vaultDocumentId: 777, retrievalReference: "vault:777", status: "archived" });
    m.release.mockResolvedValue(undefined);
    m.llm.mockImplementation(async (input) => {
      const specialist = String(input.messages[0].content).includes(
        "Return an internal packet for",
      );
      if (specialist && !input.messages.some((msg: any) => msg.role === "tool"))
        return {
          choices: [
            {
              finish_reason: "tool_calls",
              message: {
                content: null,
                tool_calls: [
                  {
                    id: "actual-executor-1",
                    type: "function",
                    function: {
                      name: "prepare_fea_input",
                      arguments: JSON.stringify(feaArgs),
                    },
                  },
                ],
              },
            },
          ],
        };
      return {
        choices: [
          {
            finish_reason: "stop",
            message: {
              content:
                "Exploratory internal input-envelope analysis. No solver or physical validation performed.",
            },
          },
        ],
      };
    });
  });
  it("binds lane, exact artifact bytes, actual tool receipt and follow-up to the existing callback", async () => {
    const res = response();
    await runHiveWorker({ headers: {} } as Request, res as unknown as Response);
    expect(res.status).toHaveBeenCalledWith(200);
    const result = res.json.mock.calls[0][0];
    expect(result).toMatchObject({
      ok: true,
      missionId: 42,
      sprintId: 17,
      sessionId: 23,
      lane: "exploration",
      rndState: "iteration_queued",
      toolExecutions: 1,
      generatedSpecialists: 1,
      synthesisGenerated: false,
      artifactVaultDocumentId: 777,
      artifactRetrievalReference: "vault:777",
      artifactArchiveStatus: "archived",
    });
    expect(m.archive).toHaveBeenCalledWith(expect.objectContaining({
      ownerId: 1,
      missionId: 42,
      sprintId: 17,
      mimeType: "application/json",
    }));
    expect(m.bootstrap).not.toHaveBeenCalled();
    expect(m.recordPlan.mock.calls[0][4]).toBe(mission);
    expect(m.plan).toHaveBeenCalledWith(mission, m.roster, 4);
    const handoff = m.handoff.mock.calls
      .map((c) => c[0])
      .find((p) => p.sourceRef === "hive-rnd-artifact:42:1");
    const envelope = JSON.parse(handoff.packet);
    expect(sha(envelope.packet)).toBe(envelope.artifact.artifactHash);
    expect(sha(handoff.packet)).toBe(handoff.handoffHash);
    expect(envelope.artifact).toMatchObject({
      physicalValidationPerformed: false,
      professionalApprovalGranted: false,
      externalReleaseAuthorized: false,
    });
    expect(envelope.artifact.labels).toHaveLength(6);
    const specialist = JSON.parse(envelope.packet).results.find(
      (r: any) => r.slug === "fea-simulation-engineer",
    );
    expect(specialist.toolReceipts[0]).toMatchObject({
      tool: "prepare_fea_input",
      executed: true,
      ok: true,
      argumentsSha256: sha(JSON.stringify(feaArgs)),
    });
    expect(m.review.mock.calls[0][0].artifactHash).toBe(result.artifactHash);
    expect(
      m.llm.mock.calls.some(([input]) =>
        String(input.messages[0].content).includes(
          "You are the primary synthesis leader",
        ),
      ),
    ).toBe(false);
    expect(m.endSprint).toHaveBeenCalledWith(
      expect.objectContaining({ id: 17, reviewState: "completed" }),
    );
    expect(m.recordRun).toHaveBeenCalledTimes(1);
  });
  it.each(["qualification", "release"])(
    "denies %s before planning, model calls or tools",
    async (lane) => {
      m.claim.mockResolvedValue({
        ...mission,
        evidenceRefs: [{ type: "rnd_lane", status: lane }],
      });
      const res = response();
      await runHiveWorker(
        { headers: {} } as Request,
        res as unknown as Response,
      );
      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json.mock.calls[0][0].error).toContain(
        `Hive ${lane} lane requires its separate`,
      );
      expect(m.plan).not.toHaveBeenCalled();
      expect(m.llm).not.toHaveBeenCalled();
      expect(m.sprint).not.toHaveBeenCalled();
      expect(m.release).toHaveBeenCalledTimes(1);
    },
  );
  it("retains a successful tool receipt on model failure and does not fall back or invent an artifact", async () => {
    const normal = m.llm.getMockImplementation()!;
    m.llm.mockImplementation(async (input) => {
      if (
        String(input.messages[0].content).includes(
          "Return an internal packet for",
        ) &&
        input.messages.some((msg: any) => msg.role === "tool")
      )
        throw new Error("Managed LLM request failed (503)");
      return normal(input);
    });
    const res = response();
    await runHiveWorker({ headers: {} } as Request, res as unknown as Response);
    const turns = m.llm.mock.calls.filter(([input]) =>
      String(input.messages[0].content).includes(
        "Return an internal packet for",
      ),
    );
    expect(turns).toHaveLength(2);
    expect(turns.every(([input]) => input.model === "gpt-5-mini")).toBe(true);
    const combined = m.handoff.mock.calls
      .map((c) => c[0])
      .find((p) => p.sourceRef === "hive-rnd-artifact:42:1");
    const envelope = JSON.parse(combined.packet);
    expect(envelope.artifact).toBeNull();
    expect(envelope.outcome).toBe("failed_iteration");
    const specialist = JSON.parse(envelope.packet).results.find(
      (r: any) => r.slug === "fea-simulation-engineer",
    );
    expect(specialist.generated).toBe(false);
    expect(specialist.toolReceipts).toHaveLength(1);
    expect(specialist.toolReceipts[0]).toMatchObject({
      tool: "prepare_fea_input",
      executed: true,
      ok: true,
    });
    expect(specialist.content).toContain("Do not replay");
    expect(m.review).not.toHaveBeenCalled();
    expect(m.endSprint).not.toHaveBeenCalled();
  });
  it("records all-specialist transient failures before Chief review instead of replacing them with an artifact error", async () => {
    const normal = m.llm.getMockImplementation()!;
    m.llm.mockImplementation(async (input) => {
      if (
        String(input.messages[0].content).includes(
          "Return an internal packet for",
        )
      )
        throw new Error("Managed LLM request failed (503)");
      return normal(input);
    });
    const res = response();
    await runHiveWorker({ headers: {} } as Request, res as unknown as Response);
    expect(res.status).toHaveBeenCalledWith(500);
    const combined = m.handoff.mock.calls
      .map((c) => c[0])
      .find((p) => p.sourceRef === "hive-rnd-artifact:42:1");
    const envelope = JSON.parse(combined.packet);
    expect(envelope.artifact).toBeNull();
    expect(envelope.outcome).toBe("failed_iteration");
    expect(
      JSON.parse(envelope.packet).results.find(
        (r: any) => r.slug === "fea-simulation-engineer",
      ).content,
    ).toContain("transient model/service failure");
    expect(
      isClearTransientChiefFailure(
        JSON.parse(envelope.packet).results.find(
          (r: any) => r.slug === "fea-simulation-engineer",
        ).content,
      ),
    ).toBe(true);
    expect(m.review).not.toHaveBeenCalled();
    expect(m.release).toHaveBeenCalledTimes(1);
    expect(m.endSprint).not.toHaveBeenCalled();
  });
  it("retains the transient classification even when every agent report is unavailable", async () => {
    m.llm.mockRejectedValue(new Error("Managed LLM request failed (503)"));
    const res = response();
    await runHiveWorker({ headers: {} } as Request, res as unknown as Response);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(m.release).toHaveBeenCalledTimes(1);
    expect(isClearTransientChiefFailure(m.release.mock.calls[0][1])).toBe(true);
    const combined = m.handoff.mock.calls
      .map((c) => c[0])
      .find((p) => p.sourceRef === "hive-rnd-artifact:42:1");
    expect(JSON.parse(combined.packet)).toMatchObject({
      outcome: "failed_iteration",
      artifact: null,
    });
    expect(m.review).not.toHaveBeenCalled();
  });
  it("does not replay a possibly persisted tool operation on alternate-model fallback", async () => {
    const normal = m.llm.getMockImplementation()!;
    let writes = 0;
    m.bootstrap.mockResolvedValue([{ slug: "sigma", status: "active" }]);
    m.handoff.mockImplementation(async (input) => {
      if (input.sourceRef === "boardroom-agent-tool") {
        writes += 1;
        throw new Error("network failure after write");
      }
      return 91;
    });
    m.llm.mockImplementation(async (input) => {
      if (
        String(input.messages[0].content).includes(
          "Return an internal packet for",
        )
      )
        return {
          choices: [
            {
              finish_reason: "tool_calls",
              message: {
                content: null,
                tool_calls: [
                  {
                    id: "uncertain-write",
                    type: "function",
                    function: {
                      name: "request_agent_collaboration_handoff",
                      arguments: JSON.stringify({
                        toAgentSlug: "sigma",
                        collaborationType: "handoff",
                        objective: "Inspect the internal study",
                        packet: "Declared internal assumptions",
                      }),
                    },
                  },
                ],
              },
            },
          ],
        };
      return normal(input);
    });
    const res = response();
    await runHiveWorker({ headers: {} } as Request, res as unknown as Response);
    expect(writes).toBe(1);
    expect(
      m.llm.mock.calls.filter(([input]) =>
        String(input.messages[0].content).includes(
          "Return an internal packet for",
        ),
      ),
    ).toHaveLength(1);
    const combined = m.handoff.mock.calls
      .map((c) => c[0])
      .find((p) => p.sourceRef === "hive-rnd-artifact:42:1");
    const specialist = JSON.parse(
      JSON.parse(combined.packet).packet,
    ).results.find((r: any) => r.slug === "fea-simulation-engineer");
    expect(specialist.generated).toBe(false);
    expect(specialist.toolReceipts[0]).toMatchObject({
      executed: true,
      ok: false,
      outcome: "exception-completion-unknown",
    });
  });
});
