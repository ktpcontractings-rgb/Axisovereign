import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { RND_STATES } from "../shared/rndLanes";
import {
  HIVE_RND_DEFAULT_MAX_CYCLES,
  HIVE_RND_MAX_CYCLES,
  assertHiveExploration,
  buildHiveExploratoryArtifact,
  decideHiveRndReview,
  hiveRndReferences,
  readHiveRndContext,
  type HiveRndMission,
} from "./hiveRndRuntime";

// These imports are pure functions only: no worker, database, model, or network calls.
const labels = [
  "exploratory",
  "internal-only",
  "unvalidated",
  "not-physical-evidence",
  "not-professional-approval",
  "not-production-ready",
];
const objective =
  "Compare the declared thermal inputs using the internal calculation tool";
const nextAction = "Calculate sensitivity to the declared upper thermal bound";

function mission(overrides: Partial<HiveRndMission> = {}): HiveRndMission {
  return { id: 42, objective, runCount: 0, evidenceRefs: [], ...overrides };
}

function review(
  overrides: Partial<Parameters<typeof decideHiveRndReview>[0]> = {},
) {
  return decideHiveRndReview({
    mission: mission(),
    reviewState: "queued",
    reviewNextAction: nextAction,
    reviewBlocker: "",
    generatedSpecialist: true,
    generatedSynthesis: true,
    distinctRun: true,
    continuation: { queue: true, reason: "bounded-internal-next-action" },
    protectedAction: false,
    ...overrides,
  });
}

function artifact(
  overrides: Partial<Parameters<typeof buildHiveExploratoryArtifact>[0]> = {},
) {
  return buildHiveExploratoryArtifact({
    mission: mission(),
    sprintId: 17,
    sessionId: 23,
    packet: "  Specialist calculation: ΔT = 12 °C.\nSIGMA: exploratory only.\n",
    models: ["specialist-model", "sigma-model", "specialist-model"],
    generatedSpecialists: 1,
    ...overrides,
  });
}

describe("Hive R&D metadata and execution boundaries", () => {
  it.each([
    ["empty references", []],
    [
      "legacy evidence references",
      [{ type: "research_sprint", id: 17, status: "completed" }],
    ],
    [
      "serialized legacy references",
      JSON.stringify([
        { type: "boardroom_session", id: 23, status: "completed" },
      ]),
    ],
  ])(
    "defaults %s to exploration/queued with a finite 200-cycle ceiling",
    (_name, evidenceRefs) => {
      expect(HIVE_RND_MAX_CYCLES).toBe(200);
      expect(HIVE_RND_DEFAULT_MAX_CYCLES).toBe(200);
      expect(readHiveRndContext(mission({ evidenceRefs }))).toEqual({
        lane: "exploration",
        state: "queued",
        maxCycles: 200,
      });
    },
  );

  it("reads explicit serialized contract, lane, state, and a smaller budget", () => {
    const evidenceRefs = JSON.stringify([
      { type: "rnd_contract", status: "axi-rnd-lanes/1" },
      { type: "rnd_lane", status: "exploration" },
      { type: "rnd_state", status: "iteration_queued" },
      { type: "rnd_budget", id: 3, status: "cycles" },
    ]);
    expect(readHiveRndContext(mission({ evidenceRefs }))).toEqual({
      lane: "exploration",
      state: "iteration_queued",
      maxCycles: 3,
    });
  });

  it.each([
    { type: "rnd_contract", status: "axi-rnd-lanes/1" },
    { type: "rnd_lane", status: "exploration" },
    { type: "rnd_state", status: "queued" },
    { type: "rnd_budget", id: 3, status: "cycles" },
  ])(
    "rejects duplicate $type markers even when their values agree",
    (marker) => {
      expect(() =>
        readHiveRndContext(mission({ evidenceRefs: [marker, { ...marker }] })),
      ).toThrow(`Ambiguous Hive R&D marker: ${marker.type}`);
    },
  );

  it.each([
    { type: "rnd_contract", status: "axi-rnd-lanes/unknown" },
    { type: "rnd_lane", status: "unknown-lane" },
    { type: "rnd_state", status: "unknown-state" },
    { type: "rnd_lane", status: 1 },
    { type: "rnd_state", status: {} },
    { type: "rnd_contract" },
  ])("rejects unknown or malformed marker %j", (marker) => {
    expect(() =>
      readHiveRndContext(mission({ evidenceRefs: [marker] })),
    ).toThrow();
  });

  // Absence is legacy-compatible; a present but malformed marker must not infer permission.
  it.each([
    { type: "rnd_lane" },
    { type: "rnd_lane", status: null },
    { type: "rnd_state" },
    { type: "rnd_state", status: null },
  ])(
    "fails closed instead of applying legacy defaults to present malformed marker %j",
    (marker) => {
      expect(() =>
        readHiveRndContext(mission({ evidenceRefs: [marker] })),
      ).toThrow();
    },
  );

  it.each([null, {}, 12, "null", "{}", "not-json", "[{"])(
    "rejects malformed reference container %j",
    (evidenceRefs) => {
      expect(() => readHiveRndContext(mission({ evidenceRefs }))).toThrow();
    },
  );

  it.each([
    0,
    -1,
    201,
    1.5,
    Number.NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1,
    "3",
    undefined,
  ])("rejects invalid finite cycle budget %s", (id) => {
    expect(() =>
      readHiveRndContext(
        mission({
          evidenceRefs: [{ type: "rnd_budget", id, status: "cycles" }],
        }),
      ),
    ).toThrow("Invalid finite Hive R&D cycle budget");
  });

  it("rejects a budget marker with the wrong unit", () => {
    expect(() =>
      readHiveRndContext(
        mission({
          evidenceRefs: [{ type: "rnd_budget", id: 3, status: "seconds" }],
        }),
      ),
    ).toThrow("Invalid finite Hive R&D cycle budget");
  });

  it.each([-1, 0.5, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid run count %s",
    (runCount) => {
      expect(() => readHiveRndContext(mission({ runCount }))).toThrow(
        "Invalid Hive R&D run count",
      );
    },
  );

  it.each(["queued", "iteration_queued", "running"])(
    "allows exploration execution from %s",
    (state) => {
      expect(
        assertHiveExploration(
          mission({ evidenceRefs: [{ type: "rnd_state", status: state }] }),
        ),
      ).toEqual({ lane: "exploration", state: "running", maxCycles: 200 });
    },
  );

  it.each(["qualification", "release"])(
    "denies the %s lane without inferring approval",
    (lane) => {
      const input = mission({
        evidenceRefs: [{ type: "rnd_lane", status: lane }],
      });
      expect(() => assertHiveExploration(input)).toThrow(
        "no approval was inferred",
      );
      expect(() => artifact({ mission: input })).toThrow(
        "no approval was inferred",
      );
      expect(() => review({ mission: input })).toThrow(
        "no approval was inferred",
      );
    },
  );

  it.each(
    RND_STATES.filter(
      (state) => !["queued", "iteration_queued", "running"].includes(state),
    ),
  )("denies exploration execution from non-executable state %s", (state) => {
    expect(() =>
      assertHiveExploration(
        mission({ evidenceRefs: [{ type: "rnd_state", status: state }] }),
      ),
    ).toThrow();
  });

  it("allows the last budgeted cycle but refuses execution at or beyond the ceiling", () => {
    expect(assertHiveExploration(mission({ runCount: 199 })).maxCycles).toBe(
      200,
    );
    for (const runCount of [200, 201]) {
      expect(() => assertHiveExploration(mission({ runCount }))).toThrow(
        "finite-budget boundary reached",
      );
    }
    expect(() =>
      assertHiveExploration(
        mission({
          runCount: 1,
          evidenceRefs: [{ type: "rnd_budget", id: 1, status: "cycles" }],
        }),
      ),
    ).toThrow("finite-budget boundary reached");
  });

  it("rejects a blank declared objective", () => {
    expect(() =>
      assertHiveExploration(mission({ objective: " \n\t" })),
    ).toThrow("declared-input or finite-budget boundary reached");
  });
});

describe("Hive exploratory artifact and persisted references", () => {
  it("hashes the exact untrimmed UTF-8 packet and carries identifiers and declared provenance", () => {
    const packet =
      "  Specialist calculation: ΔT = 12 °C.\r\nSIGMA: exploratory only.\n";
    const result = artifact({ packet, mission: mission({ runCount: 2 }) });
    expect(result.artifactHash).toBe(
      createHash("sha256").update(packet, "utf8").digest("hex"),
    );
    expect(result.artifactHash).not.toBe(
      createHash("sha256").update(packet.trim(), "utf8").digest("hex"),
    );
    expect(result).toMatchObject({
      studyId: "hive-mission:42",
      iterationId: "hive-mission:42:cycle:3",
      artifactId: "research-sprint:17:packet",
      artifactType: "internal-research-packet",
      artifactRevision: "3",
      sourceReferences: [
        "mission:42",
        "research-sprint:17",
        "boardroom-session:23",
      ],
      inputManifest: { objective, missionId: 42 },
      parameterManifest: {
        generatedSpecialists: 1,
        models: ["specialist-model", "sigma-model"],
      },
    });
  });

  it("contains exactly all six labels and explicitly denies every approval/validation flag", () => {
    const result = artifact();
    expect(result.labels).toEqual(labels);
    expect(result.physicalValidationPerformed).toBe(false);
    expect(result.professionalApprovalGranted).toBe(false);
    expect(result.externalReleaseAuthorized).toBe(false);
    expect(result.uncertaintyAndLimitations.length).toBeGreaterThan(0);
  });

  it.each([
    { packet: " \n\t" },
    { generatedSpecialists: 0 },
    { generatedSpecialists: -1 },
  ])(
    "does not invent an artifact without specialist output: %j",
    (overrides) => {
      expect(() => artifact(overrides)).toThrow("No specialist result exists");
    },
  );

  it("persists the explicit contract, finite budget, six labels and exact artifact hash", () => {
    const result = artifact();
    const context = {
      lane: "exploration" as const,
      state: "running" as const,
      maxCycles: 7,
    };
    const refs = hiveRndReferences(
      context,
      "exploratory_result",
      result.artifactHash,
    );
    expect(refs).toEqual([
      { type: "rnd_contract", status: "axi-rnd-lanes/1" },
      { type: "rnd_lane", status: "exploration" },
      { type: "rnd_state", status: "exploratory_result" },
      { type: "rnd_budget", id: 7, status: "cycles" },
      ...labels.map((status) => ({ type: "rnd_label", status })),
      {
        type: "rnd_artifact",
        sha256: result.artifactHash,
        status: "exploratory_result",
      },
    ]);
    expect(
      readHiveRndContext(mission({ evidenceRefs: JSON.stringify(refs) })),
    ).toEqual({
      lane: "exploration",
      state: "exploratory_result",
      maxCycles: 7,
    });
    expect(
      hiveRndReferences(context, "iteration_queued").some(
        (ref) => ref.type === "rnd_artifact",
      ),
    ).toBe(false);
  });
});

describe("Hive R&D review continuation and stop policy", () => {
  it("queues a distinct bounded internal follow-up without a qualification gate", () => {
    expect(
      review({
        generatedSynthesis: false,
        reviewNextAction: `  ${nextAction}  `,
      }),
    ).toEqual({
      status: "queued",
      state: "iteration_queued",
      blocker: "Distinct bounded internal follow-up queued automatically.",
      context: { lane: "exploration", state: "running", maxCycles: 200 },
    });
  });

  it.each([
    ["no specialist progress", { generatedSpecialist: false }],
    ["a repeated run", { distinctRun: false }],
    ["a blank next action", { reviewNextAction: " \n\t" }],
    [
      "continuation not authorized",
      { continuation: { queue: false, reason: "no-follow-up" } },
    ],
  ])("blocks %s instead of creating an automatic loop", (_name, overrides) => {
    expect(review(overrides)).toMatchObject({
      status: "blocked",
      state: "failed",
    });
  });

  it.each(["bounded-internal-next-action", "transient-retry"])(
    "stops %s when the just-finished cycle exhausts the declared budget",
    (reason) => {
      expect(
        review({
          mission: mission({ runCount: 199 }),
          continuation: { queue: true, reason },
        }),
      ).toMatchObject({
        status: "blocked",
        state: "paused",
        blocker: "budget-exhausted",
      });
      expect(
        review({
          mission: mission({
            evidenceRefs: [{ type: "rnd_budget", id: 1, status: "cycles" }],
          }),
          continuation: { queue: true, reason },
        }),
      ).toMatchObject({
        status: "blocked",
        state: "paused",
        blocker: "budget-exhausted",
      });
    },
  );

  it("completes exploration only with a distinct specialist result AND SIGMA synthesis", () => {
    expect(
      review({
        reviewState: "completed",
        continuation: { queue: false, reason: "complete" },
      }),
    ).toMatchObject({ status: "completed", state: "exploratory_result" });
  });

  it.each([
    {
      generatedSpecialist: false,
      generatedSynthesis: false,
      distinctRun: false,
    },
    {
      generatedSpecialist: false,
      generatedSynthesis: false,
      distinctRun: true,
    },
    {
      generatedSpecialist: false,
      generatedSynthesis: true,
      distinctRun: false,
    },
    { generatedSpecialist: false, generatedSynthesis: true, distinctRun: true },
    {
      generatedSpecialist: true,
      generatedSynthesis: false,
      distinctRun: false,
    },
    { generatedSpecialist: true, generatedSynthesis: false, distinctRun: true },
    { generatedSpecialist: true, generatedSynthesis: true, distinctRun: false },
  ])(
    "does not accept incomplete or repeated completion evidence %j",
    (evidence) => {
      expect(
        review({
          ...evidence,
          reviewState: "completed",
          continuation: { queue: false, reason: "complete" },
        }),
      ).toMatchObject({ status: "blocked", state: "failed" });
    },
  );

  it.each([
    { protectedAction: true },
    { reviewState: "review" as const },
    { protectedAction: true, reviewState: "completed" as const },
    {
      protectedAction: true,
      continuation: { queue: true, reason: "transient-retry" },
    },
    {
      reviewState: "review" as const,
      continuation: { queue: true, reason: "transient-retry" },
    },
  ])(
    "stops for separate protected review even if continuation/completion is requested: %j",
    (overrides) => {
      expect(review(overrides)).toMatchObject({
        status: "review",
        state: "qualification_queued",
        blocker:
          "Separate qualified or protected-boundary review required; no release authorized.",
      });
    },
  );

  it("preserves the declared protected review blocker", () => {
    expect(
      review({
        protectedAction: true,
        reviewBlocker: "Professional sign-off is required.",
      }),
    ).toMatchObject({
      status: "review",
      state: "qualification_queued",
      blocker: "Professional sign-off is required.",
    });
  });

  it("retries a declared transient failure without inventing specialist or SIGMA findings", () => {
    expect(
      review({
        reviewState: "blocked",
        generatedSpecialist: false,
        generatedSynthesis: false,
        distinctRun: false,
        continuation: { queue: true, reason: "transient-retry" },
      }),
    ).toMatchObject({
      status: "queued",
      state: "iteration_queued",
      blocker:
        "Retry of the same task after a transient failure; no finding invented.",
    });
  });

  it("preserves a transient retry note without claiming completion", () => {
    expect(
      review({
        reviewState: "completed",
        generatedSpecialist: false,
        generatedSynthesis: false,
        distinctRun: false,
        continuation: {
          queue: true,
          reason: "transient-retry",
          retryNote: "Retry after the model service 503; no evidence produced.",
        },
      }),
    ).toMatchObject({
      status: "queued",
      state: "iteration_queued",
      blocker: "Retry after the model service 503; no evidence produced.",
    });
  });

  it("does not use transient retry to bypass the bounded next-action requirement", () => {
    expect(
      review({
        reviewState: "blocked",
        reviewNextAction: " \n\t",
        generatedSpecialist: false,
        generatedSynthesis: false,
        distinctRun: false,
        continuation: { queue: true, reason: "transient-retry" },
      }),
    ).toMatchObject({ status: "blocked", state: "failed" });
  });
});
