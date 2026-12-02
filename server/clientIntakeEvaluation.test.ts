import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { getTableColumns, getTableName, type SQL } from "drizzle-orm";
import {
  agents,
  agentCollaborationHandoffs,
  boardroomMessages,
  clientIntakeEvaluations,
  forensicEvents,
} from "../drizzle/schema";
import { canonicalJson, intakeHash } from "./clientIntakeValidation";
const mocks = vi.hoisted(() => ({
  row: vi.fn(), detail: vi.fn(), db: vi.fn(), session: vi.fn(),
  bootstrap: vi.fn(), agents: vi.fn(), bytes: vi.fn(), verify: vi.fn(),
  extract: vi.fn(), llm: vi.fn(), catalog: vi.fn(), tools: vi.fn(),
}));
vi.mock("./clientIntakeService", () => ({
  getOwnedIntake: mocks.row,
  projectIntakeDetail: mocks.detail,
}));
vi.mock("./db", () => ({
  getDb: mocks.db,
  getOwnedSession: mocks.session,
  getRecoveredAgents: mocks.agents,
  ensureRecoveredAgents: mocks.bootstrap,
}));
vi.mock("./agentTools", () => ({ executeApprovedTool: mocks.tools }));
vi.mock("./rockyArtifactReview", () => ({
  getBoundedBytes: mocks.bytes,
  verifiedArtifactBytes: mocks.verify,
  extractArtifactText: mocks.extract,
  RockyArtifactError: class extends Error {},
}));
vi.mock("./_core/llm", () => ({
  invokeLLM: mocks.llm,
  listLLMModels: mocks.catalog,
}));
import {
  evaluateOwnedIntake,
  intakeReviewResultSchema,
} from "./clientIntakeEvaluation";
import { buildIntakeMetrics } from "./clientIntakeMetrics";
const request = {
  id: "4b0b04c9-cb80-4d41-b08a-8877bb5a5e6b",
  ownerId: 1,
  sessionId: 9,
  reviewerSlug: "archimedes",
};
const result = {
  disposition: "ACCEPT_EVIDENCE",
  summary: "Actual bounded synthetic evidence review; byte consistency alone is not engineering qualification or release approval.",
  findings: ["Synthetic byte evidence is sufficient for traceability only."],
  missingEvidence: [],
  recommendedNextAction: "Obtain independent engineering review before any release.",
  engineeringApproved: false,
  releaseApproved: false,
};
const raw = JSON.stringify(result);

// Evaluate the real Drizzle predicates, not a queue of canned update responses.
// This permits unrelated rows to expose accidentally broad cleanup/claim filters.
const rowProperties = new Map<string, string>(
  [agents, agentCollaborationHandoffs, boardroomMessages, clientIntakeEvaluations, forensicEvents]
    .flatMap(table => Object.entries(getTableColumns(table)).map(([property, column]) =>
      [`\`${getTableName(table)}\`.\`${column.name}\``, property] as const)),
);
function matches(where: SQL, row: Record<string, any>): boolean {
  const { sql, params } = new MySqlDialect().sqlToQuery(where);
  const tokens = sql.match(/`[^`]+`\.`[^`]+`|<=|=|\?|\(|\)|\band\b|\bor\b/gi)!;
  let i = 0, parameter = 0;
  function atom(): boolean {
    if (tokens[i] === "(") {
      i++;
      const value = disjunction();
      if (tokens[i++] !== ")") throw Error("Unbalanced predicate");
      return value;
    }
    const column = rowProperties.get(tokens[i++]);
    const operator = tokens[i++];
    if (!column || tokens[i++] !== "?") throw Error("Unsupported predicate");
    const value = params[parameter++] as any;
    return operator === "=" ? row[column] === value : row[column] != null && row[column] <= value;
  }
  function conjunction(): boolean {
    let value = atom();
    while (tokens[i]?.toLowerCase() === "and") { i++; const next = atom(); value = value && next; }
    return value;
  }
  function disjunction(): boolean {
    let value = conjunction();
    while (tokens[i]?.toLowerCase() === "or") { i++; const next = conjunction(); value = value || next; }
    return value;
  }
  const value = disjunction();
  if (i !== tokens.length || parameter !== params.length) throw Error("Incomplete predicate");
  return value;
}
type Row = Record<string, any>;
let tables: Map<unknown, Row[]>;
let writes: Array<{ table: unknown; kind: string; values: Row; where?: SQL }>;
let db: any;
function setupStore() {
  const packet = canonicalJson({ submissionId: request.id, recipientSlug: "archimedes" });
  tables = new Map<unknown, Row[]>([
    [agents, [{ id: 2, slug: "archimedes", name: "Archimedes", status: "active", systemPrompt: "Synthetic test identity" }]],
    [agentCollaborationHandoffs, [{ id: 10, ownerId: 1, sourceRef: `client-intake:${request.id}`, toAgentSlug: "archimedes", fromAgentSlug: "sigma", packet, handoffHash: intakeHash(packet), status: "proposed" }]],
    [clientIntakeEvaluations, []], [boardroomMessages, []], [forensicEvents, []],
  ]);
  writes = [];
  db = {
    select: vi.fn(() => {
      let rows: Row[] = [];
      const query: any = {
        from(table: unknown) { rows = [...(tables.get(table) ?? [])]; return query; },
        where(where: SQL) { rows = rows.filter(row => matches(where, row)); return query; },
        orderBy() { return query; },
        limit(n: number) { return Promise.resolve(rows.slice(0, n)); },
        then(resolve: (value: Row[]) => unknown, reject: (error: unknown) => unknown) { return Promise.resolve(rows).then(resolve, reject); },
      };
      return query;
    }),
    update: vi.fn((table: unknown) => ({ set: (values: Row) => ({ where: async (where: SQL) => {
      writes.push({ table, kind: "update", values, where });
      const rows = (tables.get(table) ?? []).filter(row => matches(where, row));
      for (const row of rows) {
        if (table === clientIntakeEvaluations && values.runningOwnerId != null && tables.get(table)!.some(other => other !== row && other.runningOwnerId === values.runningOwnerId)) throw Error("unique running owner");
        Object.assign(row, values);
      }
      return [{ affectedRows: rows.length }];
    } }) })),
    insert: vi.fn((table: unknown) => ({ values: async (values: Row) => {
      if (table === clientIntakeEvaluations && tables.get(table)!.some(row => row.ownerId === values.ownerId && row.submissionId === values.submissionId && row.reviewerSlug === values.reviewerSlug || values.runningOwnerId != null && row.runningOwnerId === values.runningOwnerId)) throw Error("unique evaluation claim");
      writes.push({ table, kind: "insert", values });
      tables.get(table)!.push({ ...values });
      return [{ insertId: 99 }];
    } })),
    transaction: vi.fn(async (callback: (tx: any) => unknown) => callback(db)),
  };
  mocks.db.mockResolvedValue(db);
}
function lease(overrides: Row = {}): Row {
  return { id: "prior-evaluation", ownerId: 1, submissionId: request.id, reviewerSlug: "archimedes", state: "running", runningOwnerId: 1, leaseToken: "old-token", leaseExpiresAtMs: Date.now() - 1000, ...overrides };
}
beforeEach(() => {
  vi.resetAllMocks();
  setupStore();
  mocks.row.mockResolvedValue({ manifest: {}, artifactStorageKey: "fixture/artifact", manifestStorageKey: "fixture/manifest", fileSizeBytes: 7, artifactSha256: "a".repeat(64), manifestSha256: "b".repeat(64), fileName: "synthetic.txt", receiptHash: "c".repeat(64) });
  mocks.detail.mockReturnValue({ reviewerSlugs: ["archimedes"], receipt: { payload: {} }, inventory: [], warnings: [] });
  mocks.session.mockResolvedValue({ isActive: true });
  mocks.bytes.mockImplementation(async (key: string) => Buffer.from(key.endsWith("artifact") ? "fixture" : "{}\n"));
  mocks.extract.mockResolvedValue({ extractionStatus: "text", excerpt: "fixture", pages: 1, page: 1 });
  mocks.catalog.mockResolvedValue({ data: [{ id: "gpt-5-mini" }] });
  mocks.llm.mockResolvedValue({ choices: [{ message: { content: raw }, finish_reason: "stop" }] });
});
describe("intake evidence review gates", () => {
  it("denies a reviewer who is not assigned before reading bytes or profiles", async () => {
    await expect(evaluateOwnedIntake({ ...request, reviewerSlug: "other" })).rejects.toThrow("not assigned");
    expect(mocks.bytes).not.toHaveBeenCalled();
    expect(mocks.llm).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });
  it("propagates the exact owner/id intake check before any review side effects", async () => {
    mocks.row.mockRejectedValueOnce(Error("Submission not found"));
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("not found");
    expect(mocks.row).toHaveBeenCalledWith(1, request.id);
    expect(writes).toHaveLength(0);
    expect(mocks.llm).not.toHaveBeenCalled();
  });
  it.each([undefined, { isActive: false }])("requires an active owner consultation (%s)", async session => {
    mocks.session.mockResolvedValue(session);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("active owner");
    expect(mocks.session).toHaveBeenCalledWith(request.sessionId, request.ownerId);
    expect(mocks.bytes).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  });
  it.each(["offline", "standby", "missing"])("does not attribute a response to an unavailable agent (%s)", async status => {
    tables.set(agents, status === "missing" ? [] : [{ slug: "archimedes", status }]);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("unavailable");
    expect(mocks.llm).not.toHaveBeenCalled();
    expect(writes).toHaveLength(0);
    expect(mocks.agents).not.toHaveBeenCalled();
  });
  it("fails closed if the read-only reviewer store is unavailable", async () => {
    mocks.db.mockResolvedValue(null);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("store unavailable");
    expect(mocks.agents).not.toHaveBeenCalled();
    expect(mocks.bytes).not.toHaveBeenCalled();
  });
  it("uses only the exact active registered reviewer, with no global profile bootstrap or writes", async () => {
    tables.get(agents)!.unshift({ id: 999, slug: "unrelated", status: "active", systemPrompt: "Do not use" });
    const before = structuredClone(tables.get(agents));
    const response = await evaluateOwnedIntake(request);
    expect(response).toMatchObject({ result, reused: false, responseSha256: intakeHash(raw), approvalGranted: false });
    expect(tables.get(agents)).toEqual(before);
    expect(mocks.agents).not.toHaveBeenCalled();
    expect(mocks.bootstrap).not.toHaveBeenCalled();
    expect(writes.some(write => write.table === agents)).toBe(false);
    expect(mocks.llm.mock.calls[0][0].messages[0].content).toContain("Synthetic test identity");
    expect(mocks.llm.mock.calls[0][0].messages[0].content).not.toContain("Do not use");
  });
  it.each(["missing", "altered", "wrong-owner", "wrong-reviewer", "wrong-submission"])("preserves handoff owner/source/assignment/hash checks (%s)", async mode => {
    const handoff = tables.get(agentCollaborationHandoffs)![0];
    if (mode === "missing") tables.set(agentCollaborationHandoffs, []);
    if (mode === "altered") handoff.packet += "tampered";
    if (mode === "wrong-owner") handoff.ownerId = 2;
    if (mode === "wrong-reviewer") handoff.toAgentSlug = "cassandra-voss";
    if (mode === "wrong-submission") handoff.sourceRef = "client-intake:other";
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("missing or altered");
    expect(writes).toHaveLength(0);
    expect(mocks.bytes).not.toHaveBeenCalled();
    expect(mocks.llm).not.toHaveBeenCalled();
  });
  it("does not expire leases for other submissions, reviewers, or owners", async () => {
    const unrelated = [
      lease({ id: "other-submission", submissionId: "other", runningOwnerId: null }),
      lease({ id: "other-reviewer", reviewerSlug: "cassandra-voss", runningOwnerId: null }),
      lease({ id: "other-owner", ownerId: 2, runningOwnerId: 2 }),
    ];
    tables.get(clientIntakeEvaluations)!.push(...unrelated);
    const before = structuredClone(unrelated);
    await evaluateOwnedIntake(request);
    expect(unrelated).toEqual(before);
    const updates = writes.filter(write => write.table === clientIntakeEvaluations && write.kind === "update");
    for (const update of updates) for (const row of unrelated) expect(matches(update.where!, row)).toBe(false);
    expect(updates[0].values.failureCode).toBe("expired_review_lease");
  });
  it("reclaims only the exact expired lease and keeps its evaluation identity", async () => {
    tables.get(clientIntakeEvaluations)!.push(lease());
    const response = await evaluateOwnedIntake(request);
    expect(response.evaluationId).toBe("prior-evaluation");
    expect(tables.get(clientIntakeEvaluations)).toHaveLength(1);
    expect(tables.get(clientIntakeEvaluations)![0]).toMatchObject({ state: "completed", runningOwnerId: null, leaseExpiresAtMs: 0, responseSha256: intakeHash(raw), failureCode: null });
    expect(tables.get(clientIntakeEvaluations)![0].leaseToken).not.toBe("old-token");
  });
  it("does not steal an unexpired exact lease", async () => {
    const prior = lease({ leaseExpiresAtMs: Date.now() + 60000 });
    tables.get(clientIntakeEvaluations)!.push(prior);
    const before = structuredClone(prior);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("already evaluating");
    expect(prior).toEqual(before);
    expect(mocks.llm).not.toHaveBeenCalled();
  });
  it("preserves the owner-wide running uniqueness guard without mutating another review", async () => {
    const unrelated = lease({ submissionId: "another-submission" });
    tables.get(clientIntakeEvaluations)!.push(unrelated);
    const before = structuredClone(unrelated);
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("already been claimed");
    expect(unrelated).toEqual(before);
    expect(mocks.bytes).not.toHaveBeenCalled();
  });
  it("retries an exact failed lease", async () => {
    tables.get(clientIntakeEvaluations)!.push(lease({ state: "failed", runningOwnerId: null }));
    expect((await evaluateOwnedIntake(request)).evaluationId).toBe("prior-evaluation");
    expect(tables.get(clientIntakeEvaluations)![0].state).toBe("completed");
  });
  it("reuses a completed review without model invocation or writes", async () => {
    tables.get(clientIntakeEvaluations)!.push(lease({ state: "completed", runningOwnerId: null, result, responseSha256: intakeHash(raw) }));
    expect(await evaluateOwnedIntake(request)).toMatchObject({ reused: true, result, approvalGranted: false });
    expect(writes).toHaveLength(0);
    expect(mocks.llm).not.toHaveBeenCalled();
  });
  it("retains actual-response semantics, fresh byte checks, atomic custody, and no tool access", async () => {
    const response = await evaluateOwnedIntake(request);
    expect(mocks.bytes).toHaveBeenNthCalledWith(1, "fixture/artifact", 7);
    expect(mocks.bytes).toHaveBeenNthCalledWith(2, "fixture/manifest", 3);
    expect(mocks.verify).toHaveBeenCalledTimes(2);
    expect(mocks.verify.mock.invocationCallOrder[1]).toBeLessThan(mocks.llm.mock.invocationCallOrder[0]);
    expect(mocks.llm).toHaveBeenCalledTimes(1);
    expect(mocks.llm.mock.calls[0][0]).toMatchObject({ model: "gpt-5-mini", toolChoice: "none" });
    expect(mocks.tools).not.toHaveBeenCalled();
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(tables.get(agentCollaborationHandoffs)![0].status).toBe("completed");
    const acknowledgment = tables.get(agentCollaborationHandoffs)![1];
    expect(acknowledgment).toMatchObject({ ownerId: 1, sessionId: 9, fromAgentSlug: "archimedes", toAgentSlug: "sigma", sourceRef: `client-intake-review:${response.evaluationId}` });
    expect(intakeHash(acknowledgment.packet)).toBe(acknowledgment.handoffHash);
    expect(JSON.parse(acknowledgment.packet)).toMatchObject({ rawResponse: raw, responseSha256: intakeHash(raw), result });
    expect(tables.get(boardroomMessages)![0]).toMatchObject({ sessionId: 9, agentId: 2, userId: 1, sourceRef: `client-intake-review:${response.evaluationId}` });
    expect(tables.get(forensicEvents)!.map(row => row.action)).toEqual(["client_intake_bytes_reviewed", "client_intake_actual_review"]);
    expect(new Set(writes.map(write => getTableName(write.table as any)))).toEqual(new Set(["client_intake_evaluations", "agent_collaboration_handoffs", "boardroom_messages", "forensic_events"]));
  });
  it("records a failed exact lease and no acknowledgment on provider error, then releases its in-memory guard", async () => {
    const unrelated = lease({ submissionId: "other", runningOwnerId: null });
    tables.get(clientIntakeEvaluations)!.push(unrelated);
    const before = structuredClone(unrelated);
    mocks.llm.mockRejectedValueOnce(Error("Managed LLM request failed (503)"));
    await expect(evaluateOwnedIntake(request)).rejects.toThrow("Review did not complete");
    expect(unrelated).toEqual(before);
    expect(tables.get(clientIntakeEvaluations)![1]).toMatchObject({ state: "failed", runningOwnerId: null, leaseExpiresAtMs: 0, failureCode: "review_not_completed" });
    expect(tables.get(boardroomMessages)).toHaveLength(0);
    expect(tables.get(agentCollaborationHandoffs)).toHaveLength(1);
    expect((await evaluateOwnedIntake(request)).reused).toBe(false);
  });
  it("cannot record approval through a model-returned flag", () => {
    expect(intakeReviewResultSchema.parse(result).engineeringApproved).toBe(false);
    expect(() => intakeReviewResultSchema.parse({ ...result, engineeringApproved: true })).toThrow();
    expect(() => intakeReviewResultSchema.parse({ ...result, disposition: "VERIFIED_TRACED" })).toThrow();
    expect(() => intakeReviewResultSchema.parse({ ...result, summary: "" })).toThrow();
  });
  it("requires actual-byte retrieval, model output and an atomic completion record", () => {
    const s = readFileSync(new URL("./clientIntakeEvaluation.ts", import.meta.url), "utf8");
    expect(s.indexOf("verifiedArtifactBytes(artifact")).toBeLessThan(s.indexOf("invokeLLM({"));
    expect(s).toMatch(/verifiedArtifactBytes\(\s*manifest/);
    expect(s).toContain("intakeReviewResultSchema.parse(JSON.parse(raw))");
    expect(s).toContain("db.transaction");
    expect(s).toContain("responseSha256 = intakeHash(raw)");
    expect(s).toContain("review_lease_lost");
    expect(s).toMatch(/state:\s*["']failed["']/);
    expect(s).not.toContain("REVISED_APPROVED");
    expect(s).toContain("runningOwnerId: ownerId");
    expect(s).toContain("runningOwnerId: null");
    expect(s).not.toMatch(/getRecoveredAgents|ensureRecoveredAgents|getAgentBySlug/);
  });
  it("reports absence of observed events rather than current time or invented values", () => {
    const m = buildIntakeMetrics({ total: 0, lastIntakeAtMs: null, completed: 0, pending: 0, failed: 0, lastReview: null }, 7);
    expect(m.lastSuccessfulIntakeAtMs).toBeNull();
    expect(m.lastSuccessfulAgentReview).toBeNull();
    expect(m.memoriesAdded).toBeNull();
    expect(m.retrievalLatencyMs).toBeNull();
    expect(m.sourcesIngested).toBe(0);
    expect(m.metricsQueryLatencyMs).toBe(7);
  });
  it("uses recorded counts and timestamp when observations exist", () => {
    const m = buildIntakeMetrics({ total: 3, lastIntakeAtMs: 1000, completed: 1, pending: 8, failed: 1, lastReview: { reviewerSlug: "archimedes", completedAtMs: 2000 } }, 9);
    expect(m.sourcesIngested).toBe(3);
    expect(m.lastSuccessfulIntakeAtMs).toBe(1000);
    expect(m.reviewsPending).toBe(8);
    expect(m.lastSuccessfulAgentReview?.reviewerSlug).toBe("archimedes");
    expect(m.memoriesAdded).toBeNull();
  });
});
