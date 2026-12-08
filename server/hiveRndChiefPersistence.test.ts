import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { agents, autonomyMissions } from "../drizzle/schema";
import {
  EXPLORATORY_LABELS,
  type RndLane,
  type RndState,
} from "../shared/rndLanes";

const mocks = vi.hoisted(() => ({
  getDb: vi.fn(),
  invokeLLM: vi.fn(),
  latestForensicHash: vi.fn(),
  appendForensicEvent: vi.fn(),
  appendLedgerEntry: vi.fn(),
}));

// No importOriginal: neither the live DB module nor the model client is loaded.
vi.mock("./db", () => ({
  getDb: mocks.getDb,
  latestForensicHash: mocks.latestForensicHash,
  appendForensicEvent: mocks.appendForensicEvent,
  appendLedgerEntry: mocks.appendLedgerEntry,
}));
vi.mock("./_core/llm", () => ({ invokeLLM: mocks.invokeLLM }));

import {
  releaseChiefMissionOnError,
  retryChiefMission,
  reviewChiefMission,
  type Mission,
} from "./autonomyChief";
import { readHiveRndContext } from "./hiveRndRuntime";

const ownerId = 17;
const missionId = 42;
const previousAction =
  "Compare the declared thermal inputs against the internal baseline";
const distinctAction =
  "Calculate sensitivity to the declared upper thermal bound";
const runHash = "b".repeat(64);
const artifactHash = "c".repeat(64);
const now = new Date("2026-12-08T10:00:00.000Z");
type Filter = Parameters<MySqlDialect["sqlToQuery"]>[0];
type StoredRow = Record<string, unknown>;
type Query = ReturnType<MySqlDialect["sqlToQuery"]>;

// Deliberately independent of hiveRndReferences: assertions must detect lost or
// reset persisted markers, not reproduce a bug in the production serializer.
function references(
  lane: RndLane = "exploration",
  state: RndState = "running",
  maxCycles = 200,
) {
  return [
    { type: "rnd_contract", status: "axi-rnd-lanes/1" },
    { type: "rnd_lane", status: lane },
    { type: "rnd_state", status: state },
    { type: "rnd_budget", id: maxCycles, status: "cycles" },
    ...EXPLORATORY_LABELS.map((status) => ({ type: "rnd_label", status })),
  ];
}

function mission(overrides: Partial<Mission> = {}): Mission {
  return {
    id: missionId,
    ownerId,
    workerId: 3,
    sessionId: 23,
    sourceSprintId: 11,
    dedupeKey: "chairman:17:thermal-research",
    objective:
      "Analyze the declared thermal inputs with bounded internal research",
    constraints:
      "Internal exploration only; no validation or release authorization.",
    state: "active",
    assignments: [],
    evidenceRefs: references(),
    nextAction: previousAction,
    blocker: null,
    lastReport: "Earlier internal comparison; not independently validated.",
    lastRunHash: "a".repeat(64),
    runCount: 2,
    leaseExpiresAt: new Date(now.getTime() + 300_000),
    dueAt: null,
    createdBy: ownerId,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/** Evaluate real Drizzle =/AND/OR filters, including parentheses and precedence.
 * Unsupported SQL fails loudly instead of silently returning a convenient row.
 */
function matches(query: Query, row: StoredRow): boolean {
  const token = /\s*(\(|\)|and\b|or\b|`[^`]+`\.`([^`]+)`\s*=\s*\?)/gy;
  const tokens: Array<boolean | string> = [];
  let offset = 0;
  let parameter = 0;
  while (offset < query.sql.length) {
    if (!query.sql.slice(offset).trim()) break;
    token.lastIndex = offset;
    const match = token.exec(query.sql);
    if (!match)
      throw new Error(
        `Unsupported fake-DB predicate: ${query.sql.slice(offset)}`,
      );
    // Drizzle's JS property `state` uses the SQL name `autonomyMissionState`.
    const property = match[2] === "autonomyMissionState" ? "state" : match[2];
    tokens.push(
      property ? row[property] === query.params[parameter++] : match[1],
    );
    offset = token.lastIndex;
  }
  if (parameter !== query.params.length)
    throw new Error("Unconsumed fake-DB predicate parameters");
  let cursor = 0;
  function atom(): boolean {
    const value = tokens[cursor++];
    if (typeof value === "boolean") return value;
    if (value === "(") {
      const result = disjunction();
      if (tokens[cursor++] !== ")")
        throw new Error("Unbalanced fake-DB predicate");
      return result;
    }
    throw new Error("Missing fake-DB predicate atom");
  }
  function conjunction(): boolean {
    let result = atom();
    while (tokens[cursor] === "and") {
      cursor++;
      const right = atom(); // Always consume tokens, even when the left is false.
      result = result && right;
    }
    return result;
  }
  function disjunction(): boolean {
    let result = conjunction();
    while (tokens[cursor] === "or") {
      cursor++;
      const right = conjunction();
      result = result || right;
    }
    return result;
  }
  const result = disjunction();
  if (cursor !== tokens.length)
    throw new Error("Unconsumed fake-DB predicate tokens");
  return result;
}

function fakeDb(initialRows: Mission[]) {
  const dialect = new MySqlDialect();
  const rows = structuredClone(initialRows);
  const reads: Array<{ table: unknown; query: Query }> = [];
  const writes: Array<{
    patch: Partial<Mission>;
    query: Query;
    affectedRows: number;
  }> = [];
  const chief = {
    slug: "chief-of-autonomy",
    status: "active",
    originalAgentId: null,
    systemPrompt: "Offline chief fixture",
  };
  return {
    rows,
    reads,
    writes,
    select: vi.fn(() => {
      let table: unknown;
      let query: Query | undefined;
      const chain = {
        from: (value: unknown) => {
          table = value;
          return chain;
        },
        where: (filter: Filter) => {
          query = dialect.sqlToQuery(filter);
          reads.push({ table, query });
          return chain;
        },
        orderBy: () => chain,
        limit: async (count: number) => {
          if (!query) throw new Error("Unscoped fake-DB read");
          if (table !== agents && table !== autonomyMissions)
            throw new Error("Unexpected fake-DB table");
          const candidates = table === agents ? [chief] : rows;
          return structuredClone(
            candidates.filter((row) => matches(query!, row)).slice(0, count),
          );
        },
      };
      return chain;
    }),
    update: vi.fn((table: unknown) => {
      if (table !== autonomyMissions)
        throw new Error("Unexpected fake-DB update table");
      return {
        set: (patch: Partial<Mission>) => ({
          where: async (filter: Filter) => {
            const query = dialect.sqlToQuery(filter);
            let affectedRows = 0;
            rows.forEach((row, index) => {
              if (matches(query, row)) {
                // Replace rather than mutate: caller snapshots must stay stale.
                rows[index] = { ...row, ...structuredClone(patch) };
                affectedRows++;
              }
            });
            writes.push({ patch: structuredClone(patch), query, affectedRows });
            return [{ affectedRows }];
          },
        }),
      };
    }),
  };
}

let db: ReturnType<typeof fakeDb>;
const denyNetwork = vi.fn(() => {
  throw new Error("Network access is forbidden in chief persistence tests");
});
function seed(input = mission(), extra: Mission[] = []) {
  db = fakeDb([input, ...extra]);
  mocks.getDb.mockResolvedValue(db);
  return input;
}
function saved() {
  return db.rows.find(
    (row) => row.id === missionId && row.ownerId === ownerId,
  )!;
}
function respond(
  overrides: Partial<{
    state: "queued" | "review" | "blocked" | "completed";
    nextAction: string;
    blocker: string;
  }> = {},
) {
  const review = {
    state: "queued",
    observed:
      "Specialist compared the declared inputs; the result is exploratory, internal-only and unvalidated.",
    nextAction: distinctAction,
    blocker: "",
    ...overrides,
  };
  mocks.invokeLLM.mockResolvedValueOnce({
    choices: [
      { finish_reason: "stop", message: { content: JSON.stringify(review) } },
    ],
  });
  return review;
}
function reviewInput(
  input: Mission,
  results = [
    {
      slug: "lattice-engineer",
      generated: true,
      content:
        "Calculated an internal sensitivity comparison using declared synthetic inputs; unvalidated.",
    },
    {
      slug: "sigma",
      generated: true,
      content:
        "Synthesized the internal findings and limitations; no qualification or external release.",
    },
  ],
) {
  return {
    mission: input,
    sprintId: 31,
    sessionId: 23,
    runHash,
    artifactHash,
    results,
  };
}
function expectWriteScope(states: string[]) {
  expect(db.writes).toHaveLength(1);
  expect(db.writes[0].query.params).toEqual([missionId, ownerId, ...states]);
  expect(db.writes[0].affectedRows).toBe(1);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.latestForensicHash.mockResolvedValue(null);
  mocks.appendForensicEvent.mockResolvedValue(undefined);
  mocks.appendLedgerEntry.mockResolvedValue(undefined);
  mocks.invokeLLM.mockImplementation(() => {
    throw new Error("No offline model response was configured");
  });
  vi.stubGlobal("fetch", denyNetwork);
  seed();
});
afterEach(() => {
  expect(denyNetwork).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

describe("reviewChiefMission persists actual R&D decisions offline", () => {
  it("supplies authoritative executor receipts separately from contradictory generated claims", async () => {
    const input = seed();
    respond();
    await reviewChiefMission({
      ...reviewInput(input),
      results: [
        {
          slug: "lattice-engineer",
          generated: true,
          content: "No prepare_fea_input call was observed in generated prose.",
          toolReceipts: [
            {
              tool: "prepare_fea_input",
              callId: "server-observed-123",
              executed: true,
              ok: true,
              argumentsSha256: "d".repeat(64),
              resultSha256: "e".repeat(64),
            },
          ],
        },
        {
          slug: "sigma",
          generated: true,
          content: "Internal synthesis only, no solver ran.",
        },
      ],
    });
    const content = mocks.invokeLLM.mock.calls[0][0].messages[1].content;
    expect(content).toContain(
      "Server-observed approved-tool executor receipts",
    );
    expect(content).toContain('"callId":"server-observed-123"');
    expect(content).toContain('"ok":true');
    expect(content).toContain("not solver execution");
  });

  it.each(["queued", "blocked"] as const)(
    "saves the distinct reviewNextAction, not the previous action, after a %s review",
    async (state) => {
      const input = seed(
        mission({ evidenceRefs: references("exploration", "running", 11) }),
      );
      const review = respond({
        state,
        blocker:
          state === "blocked"
            ? "One source is missing; independent internal sensitivity work remains possible."
            : "",
      });
      const result = await reviewChiefMission(reviewInput(input));
      expect(result).toMatchObject({
        status: "queued",
        nextAction: review.nextAction,
        rndState: "iteration_queued",
        lane: "exploration",
      });
      expect(saved()).toMatchObject({
        state: "queued",
        nextAction: distinctAction,
        lastReport: review.observed,
        lastRunHash: runHash,
        runCount: 3,
        leaseExpiresAt: null,
      });
      expect(saved().nextAction).not.toBe(input.nextAction);
      expect(input.nextAction).toBe(previousAction);
      expect(saved().evidenceRefs).toEqual([
        ...references("exploration", "iteration_queued", 11),
        {
          type: "rnd_artifact",
          sha256: artifactHash,
          status: "exploratory_result",
        },
        { type: "research_sprint", id: 31, status: "internal_analysis" },
        { type: "boardroom_session", id: 23, status: "internal_analysis" },
        { type: "run_hash", sha256: runHash, status: "integrity_only" },
      ]);
      expectWriteScope(["active"]);
      expect(mocks.invokeLLM).toHaveBeenCalledTimes(1);
      expect(mocks.appendForensicEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: "CHIEF_MISSION_REVIEWED",
          entityId: missionId,
          performedBy: ownerId,
          details: expect.objectContaining({
            status: "queued",
            nextActionQueued: true,
            externalActionPerformed: false,
            independentValidation: false,
          }),
        }),
      );
      expect(mocks.appendLedgerEntry).toHaveBeenCalledTimes(1);
    },
  );

  it.each([
    {
      state: "blocked" as const,
      nextAction: `  ${previousAction.toUpperCase()}  `,
    },
    { state: "completed" as const, nextAction: distinctAction },
  ])(
    "retains the exact previous task for a transient specialist retry ($state)",
    async (proposed) => {
      const input = seed();
      respond(proposed);
      const result = await reviewChiefMission(
        reviewInput(input, [
          {
            slug: "lattice-engineer",
            generated: false,
            content: "Managed LLM request failed (503)",
          },
          {
            slug: "archimedes",
            generated: true,
            content:
              "Internal leader report records the unavailable specialist and missing result.",
          },
        ]),
      );
      expect(result).toMatchObject({
        status: "queued",
        nextAction: previousAction,
        rndState: "iteration_queued",
      });
      expect(saved()).toMatchObject({
        state: "queued",
        nextAction: previousAction,
        runCount: 3,
        leaseExpiresAt: null,
      });
      expect(saved().nextAction).not.toBe(proposed.nextAction);
      expect(saved().blocker).toContain("same task");
      expect(saved().blocker).toContain("no specialist evidence");
      expect(readHiveRndContext(saved())).toEqual({
        lane: "exploration",
        state: "iteration_queued",
        maxCycles: 200,
      });
      expectWriteScope(["active"]);
    },
  );

  it("does not retry the same task after an attempted tool and labels its failure packet honestly", async () => {
    const input = seed();
    respond({ state: "blocked", nextAction: previousAction });
    const result = await reviewChiefMission({
      ...reviewInput(input),
      artifactOutcome: "failed_iteration",
      results: [
        {
          slug: "lattice-engineer",
          generated: false,
          content: "Managed LLM request failed (503)",
          toolReceipts: [{ executed: true }],
        },
        {
          slug: "archimedes",
          generated: true,
          content:
            "Internal department report: inspect the prior tool outcome before another attempt.",
        },
      ],
    });
    expect(result.status).toBe("blocked");
    expect(saved().state).toBe("blocked");
    expect(saved().evidenceRefs).toContainEqual({
      type: "rnd_artifact",
      sha256: artifactHash,
      status: "failed_iteration",
    });
    expectWriteScope(["active"]);
  });

  it.each([
    { runCount: 198, status: "queued", rndState: "iteration_queued" },
    { runCount: 199, status: "blocked", rndState: "paused" },
  ])(
    "stops automatic continuation at the 200-cycle boundary (previous count $runCount)",
    async (scenario) => {
      const input = seed(mission({ runCount: scenario.runCount }));
      respond();
      const result = await reviewChiefMission(reviewInput(input));
      expect(result).toMatchObject({
        status: scenario.status,
        rndState: scenario.rndState,
      });
      expect(saved()).toMatchObject({
        state: scenario.status,
        runCount: scenario.runCount + 1,
        leaseExpiresAt: null,
      });
      expect(readHiveRndContext(saved())).toEqual({
        lane: "exploration",
        state: scenario.rndState,
        maxCycles: 200,
      });
      if (scenario.runCount === 199)
        expect(saved().blocker).toBe("budget-exhausted");
      expectWriteScope(["active"]);
    },
  );

  it("honors a smaller persisted budget instead of restoring the global ceiling", async () => {
    const input = seed(
      mission({
        runCount: 2,
        evidenceRefs: references("exploration", "running", 3),
      }),
    );
    respond();
    await expect(reviewChiefMission(reviewInput(input))).resolves.toMatchObject(
      { status: "blocked", rndState: "paused", blocker: "budget-exhausted" },
    );
    expect(saved().runCount).toBe(3);
    expect(readHiveRndContext(saved())).toEqual({
      lane: "exploration",
      state: "paused",
      maxCycles: 3,
    });
  });

  it("refuses an already-exhausted cycle before asking a model or writing anything", async () => {
    const input = seed(mission({ runCount: 200 }));
    const before = structuredClone(db.rows);
    await expect(reviewChiefMission(reviewInput(input))).rejects.toThrow(
      /finite-budget boundary reached/,
    );
    expect(mocks.invokeLLM).not.toHaveBeenCalled();
    expect(db.writes).toEqual([]);
    expect(db.rows).toEqual(before);
  });

  it.each([
    "Email the internal report to a customer",
    "Obtain Chairman approval for the thermal report",
    "Request qualified review of the internal engineering conclusion",
  ])("keeps a protected next action in review: %s", async (nextAction) => {
    const input = seed();
    respond({ state: "queued", nextAction });
    await expect(reviewChiefMission(reviewInput(input))).resolves.toMatchObject(
      {
        status: "review",
        nextAction,
        rndState: "qualification_queued",
        lane: "exploration",
      },
    );
    expect(saved()).toMatchObject({
      state: "review",
      nextAction,
      runCount: 3,
      leaseExpiresAt: null,
    });
    expect(readHiveRndContext(saved())).toEqual({
      lane: "exploration",
      state: "qualification_queued",
      maxCycles: 200,
    });
    expect(mocks.appendForensicEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({
          nextActionQueued: false,
          externalActionPerformed: false,
        }),
      }),
    );
  });
});

describe("retryChiefMission owner lookup and durable R&D gates", () => {
  it.each([
    { caller: ownerId + 1, requestedId: missionId },
    { caller: ownerId, requestedId: missionId + 1 },
  ])(
    "does not retry a row outside owner/id lookup ($caller/$requestedId)",
    async ({ caller, requestedId }) => {
      seed(
        mission({
          state: "blocked",
          evidenceRefs: references("exploration", "paused", 9),
        }),
      );
      const before = structuredClone(db.rows);
      await expect(retryChiefMission(caller, requestedId)).resolves.toBe(false);
      expect(db.reads).toHaveLength(1);
      expect(db.reads[0].table).toBe(autonomyMissions);
      expect(db.reads[0].query.params).toEqual([caller, requestedId]);
      expect(db.writes).toEqual([]);
      expect(db.rows).toEqual(before);
      expect(mocks.invokeLLM).not.toHaveBeenCalled();
    },
  );

  it.each(["blocked", "review"] as const)(
    "resumes paused exploration from %s without resetting progress or its smaller budget",
    async (state) => {
      const input = seed(
        mission({
          state,
          runCount: 6,
          blocker: "Internal source unavailable",
          evidenceRefs: JSON.stringify(references("exploration", "paused", 9)),
        }),
      );
      await expect(retryChiefMission(ownerId, missionId)).resolves.toBe(true);
      expect(saved()).toEqual({
        ...input,
        state: "queued",
        blocker: null,
        leaseExpiresAt: null,
        evidenceRefs: references("exploration", "queued", 9),
      });
      expect(readHiveRndContext(saved())).toEqual({
        lane: "exploration",
        state: "queued",
        maxCycles: 9,
      });
      expect(db.reads[0].query.params).toEqual([ownerId, missionId]);
      expect(db.writes).toHaveLength(1);
      expect(db.writes[0].query.params).toEqual([
        ownerId,
        missionId,
        "blocked",
        "review",
      ]);
      expect(db.writes[0].patch).not.toHaveProperty("runCount");
      expect(db.writes[0].patch).not.toHaveProperty("nextAction");
      expect(db.writes[0].patch).not.toHaveProperty("lastReport");
      expect(mocks.invokeLLM).not.toHaveBeenCalled();
    },
  );

  it.each([
    { lane: "qualification", state: "paused" },
    { lane: "qualification", state: "qualification_queued" },
    { lane: "qualification", state: "qualification_passed" },
    { lane: "release", state: "paused" },
    { lane: "release", state: "release_review" },
    { lane: "release", state: "released" },
    { lane: "exploration", state: "qualification_queued" },
    { lane: "exploration", state: "release_review" },
  ] satisfies Array<{ lane: RndLane; state: RndState }>)(
    "cannot reset $lane/$state into exploratory work",
    async ({ lane, state }) => {
      seed(
        mission({ state: "review", evidenceRefs: references(lane, state, 9) }),
      );
      const before = structuredClone(db.rows);
      await expect(retryChiefMission(ownerId, missionId)).rejects.toThrow(
        /cannot grant qualification\/release approval or reset its finite budget/,
      );
      expect(db.writes).toEqual([]);
      expect(db.rows).toEqual(before);
      expect(mocks.invokeLLM).not.toHaveBeenCalled();
    },
  );

  it.each([
    { maxCycles: 200, runCount: 200 },
    { maxCycles: 9, runCount: 9 },
    { maxCycles: 9, runCount: 10 },
  ])(
    "cannot renew an exhausted $maxCycles-cycle budget at count $runCount",
    async ({ maxCycles, runCount }) => {
      seed(
        mission({
          state: "blocked",
          runCount,
          evidenceRefs: references("exploration", "paused", maxCycles),
        }),
      );
      const before = structuredClone(db.rows);
      await expect(retryChiefMission(ownerId, missionId)).rejects.toThrow(
        /finite budget/,
      );
      expect(db.writes).toEqual([]);
      expect(db.rows).toEqual(before);
    },
  );

  it.each(["queued", "active", "completed"] as const)(
    "does not alter a non-retryable %s mission",
    async (state) => {
      seed(mission({ state }));
      const before = structuredClone(db.rows);
      await expect(retryChiefMission(ownerId, missionId)).resolves.toBe(false);
      expect(db.writes).toEqual([]);
      expect(db.rows).toEqual(before);
    },
  );
});

describe("releaseChiefMissionOnError preserves malformed evidence and releases only the active lease", () => {
  it.each([
    { name: "invalid JSON", evidenceRefs: "[{not-json" },
    {
      name: "non-array serialized container",
      evidenceRefs: '{"rnd_lane":"exploration"}',
    },
    { name: "null container", evidenceRefs: null },
    {
      name: "object container",
      evidenceRefs: { type: "rnd_lane", status: "exploration" },
    },
    {
      name: "duplicate lane markers",
      evidenceRefs: [
        ...references(),
        { type: "rnd_lane", status: "exploration" },
      ],
    },
    {
      name: "unknown contract",
      evidenceRefs: [{ type: "rnd_contract", status: "unknown-contract" }],
    },
    { name: "missing lane status", evidenceRefs: [{ type: "rnd_lane" }] },
    {
      name: "unknown state",
      evidenceRefs: [{ type: "rnd_state", status: "approved-by-model" }],
    },
    {
      name: "oversized budget",
      evidenceRefs: [{ type: "rnd_budget", id: 201, status: "cycles" }],
    },
  ])(
    "blocks $name without repairing or overwriting the raw metadata",
    async ({ evidenceRefs }) => {
      const input = seed(mission({ evidenceRefs }), [
        mission({ id: 43 }),
        mission({ id: 44, ownerId: ownerId + 1 }),
      ]);
      const untouched = structuredClone(db.rows.slice(1));
      const originalRefs = structuredClone(evidenceRefs);
      const error = new Error("Managed LLM request failed (503)");
      await expect(
        releaseChiefMissionOnError(input, error),
      ).resolves.toBeUndefined();
      expect(saved()).toEqual({
        ...input,
        state: "blocked",
        leaseExpiresAt: null,
        blocker: error.message,
        runCount: 3,
      });
      expect(saved().evidenceRefs).toEqual(originalRefs);
      expect(input.evidenceRefs).toEqual(originalRefs);
      expect(db.rows.slice(1)).toEqual(untouched);
      expect(db.writes).toHaveLength(1);
      expect(db.writes[0].patch).not.toHaveProperty("evidenceRefs");
      expect(db.writes[0].query.params).toEqual([ownerId, missionId, "active"]);
      expect(db.writes[0].affectedRows).toBe(1);
      expect(mocks.invokeLLM).not.toHaveBeenCalled();
      expect(mocks.appendForensicEvent).not.toHaveBeenCalled();
      expect(mocks.appendLedgerEntry).not.toHaveBeenCalled();
    },
  );

  it("retains the previous task and smaller budget for an allowed transient error retry", async () => {
    const input = seed(
      mission({
        runCount: 5,
        evidenceRefs: references("exploration", "running", 9),
      }),
    );
    await releaseChiefMissionOnError(
      input,
      new Error("Managed LLM request failed (503)"),
    );
    expect(saved()).toMatchObject({
      state: "queued",
      nextAction: previousAction,
      runCount: 6,
      leaseExpiresAt: null,
    });
    expect(saved().blocker).toContain("same task");
    expect(saved().evidenceRefs).toEqual(
      references("exploration", "iteration_queued", 9),
    );
    expect(db.writes[0].patch).not.toHaveProperty("nextAction");
  });

  it.each([
    { runCount: 199, maxCycles: 200 },
    { runCount: 2, maxCycles: 3 },
  ])(
    "stops error retries at the persisted $maxCycles-cycle budget",
    async ({ runCount, maxCycles }) => {
      const input = seed(
        mission({
          runCount,
          evidenceRefs: references("exploration", "running", maxCycles),
        }),
      );
      await releaseChiefMissionOnError(
        input,
        new Error("Managed LLM request failed (503)"),
      );
      expect(saved()).toMatchObject({
        state: "blocked",
        runCount: maxCycles,
        leaseExpiresAt: null,
        nextAction: previousAction,
      });
      expect(readHiveRndContext(saved())).toEqual({
        lane: "exploration",
        state: "paused",
        maxCycles,
      });
    },
  );

  it("does not release or rewrite a lease after the stored mission leaves active state", async () => {
    const stale = mission({ evidenceRefs: "malformed-json" });
    seed({ ...stale, state: "review" });
    const before = structuredClone(db.rows);
    await releaseChiefMissionOnError(
      stale,
      new Error("Managed LLM request failed (503)"),
    );
    expect(db.writes).toHaveLength(1);
    expect(db.writes[0].affectedRows).toBe(0);
    expect(db.rows).toEqual(before);
  });
});
