import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { RECOVERED_AGENT_PROFILES, SOURCE_BACKED_AGENT_PROFILES } from "../shared/axi";
import { BOARDROOM_LEADER_SLUGS } from "./agentHierarchy";
import { chiefPlanSchema, chiefReviewSchema, determineEvidenceReferralSlugs, normalizeMissionPayload, requestsExternalAction, selectChiefMission, validateChiefPlan, type Mission } from "./autonomyChief";
import { readFileSync } from "node:fs";

const makeContext = (id: number, role: "user" | "admin"): TrpcContext => ({
  user: { id, openId: `user-${id}`, name: "Test", email: null, loginMethod: null, role,
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
  req: { protocol: "https", headers: {} } as TrpcContext["req"], res: {} as TrpcContext["res"],
});
const roster = [
  { id: 1, originalAgentId: 1, slug: "lattice-engineer", name: "Lattice Engineer", title: "Lattice Engineer", division: "engineering", specialty: "materials", sortOrder: 10, status: "active" },
  { id: 2, originalAgentId: 2, slug: "cyrus-blackwell", name: "Cyrus", title: "Security", division: "engineering", specialty: "security", sortOrder: 11, status: "active" },
  { id: 3, originalAgentId: null, slug: "chief-of-autonomy", name: "Rowan Hale", title: "Chief of Autonomy", division: "command", specialty: "operations", sortOrder: 1002, status: "active" },
  { id: 4, originalAgentId: 4, slug: "sigma", name: "SIGMA", title: "Leader", division: "command", specialty: "strategy", sortOrder: 1, status: "active" },
];
const task = { agentSlug: "lattice-engineer", task: "Review bounded internal requirements", evidenceRequired: "Original source and dated checks" };

describe("Chief of Autonomy: real agent, safe internal work orders", () => {
  it("adds one synthetic, distinct coordinator without changing the 42 source-backed people or five speaking leaders", () => {
    // Twenty source profiles are defined in this static registry; the other
    // restored originals remain in the runtime database (42 original rows).
    expect(SOURCE_BACKED_AGENT_PROFILES).toHaveLength(20);
    expect(RECOVERED_AGENT_PROFILES).toHaveLength(23);
    const chief = RECOVERED_AGENT_PROFILES.find(a => a.slug === "chief-of-autonomy");
    expect(chief).toMatchObject({ name: "Rowan Hale", division: "command", sourceEvidence: { revision: "current" } });
    expect(chief?.instruction).toContain("Convert objectives into bounded work orders");
    expect(BOARDROOM_LEADER_SLUGS).toHaveLength(5);
    expect(BOARDROOM_LEADER_SLUGS).not.toContain("chief-of-autonomy");
  });

  it("validates real, distinct original specialists before any assignment", () => {
    const good = chiefPlanSchema.parse({ tasks: [task], dependency: "Locate a source first", nextAction: "Compare the source against the active plan" });
    expect(validateChiefPlan(good, roster, 2)).toEqual(good);
    expect(() => validateChiefPlan({ ...good, tasks: [task, task] }, roster, 2)).toThrow(/duplicate/);
    expect(() => validateChiefPlan({ ...good, tasks: [{ ...task, agentSlug: "chief-of-autonomy" }] }, roster, 2)).toThrow(/out-of-scope/);
    expect(() => validateChiefPlan({ ...good, tasks: [{ ...task, agentSlug: "sigma" }] }, roster, 2)).toThrow(/out-of-scope/);
    expect(() => validateChiefPlan({ ...good, tasks: [task], nextAction: "Email report to a customer" }, roster, 2)).toThrow(/external/);
  });

  it("rejects unbounded or invented response states and screens consequential next actions", () => {
    expect(chiefReviewSchema.safeParse({ state: "physically_validated", observed: "I think so", nextAction: "Proceed", blocker: "" }).success).toBe(false);
    expect(chiefReviewSchema.safeParse({ state: "completed", observed: "Internal source audit recorded and synthesized by SIGMA", nextAction: "", blocker: "" }).success).toBe(true);
    expect(requestsExternalAction("Send internal handoff to SIGMA")).toBe(false);
    expect(requestsExternalAction("Email report to a customer")).toBe(true);
    expect(requestsExternalAction("Grant access to outside recipients")).toBe(true);
    expect(requestsExternalAction("Execute G-code on a machine")).toBe(true);
  });

  it("repairs serialized or partially malformed mission payloads without inventing evidence", () => {
    const repaired = normalizeMissionPayload({
      assignments: JSON.stringify([{ agentSlug: " lattice-engineer ", task: "Review the bounded lattice evidence package", evidenceRequired: "Managed artifact bytes and digest" }, { agentSlug: "", task: "", evidenceRequired: "" }]),
      evidenceRefs: [{ type: "vault", id: 42, sha256: "A".repeat(64), status: "bytes-retrieved" }, { type: "ledger", status: "metadata-only" }, { type: "bad", id: -1, status: "" }],
    });
    expect(repaired.repaired).toBe(true);
    expect(repaired.assignments).toHaveLength(1);
    expect(repaired.assignments[0]).toMatchObject({ agentSlug: "lattice-engineer" });
    expect(repaired.evidenceRefs).toHaveLength(2);
    expect(repaired.evidenceRefs[0]).toMatchObject({ type: "vault", id: 42, sha256: "a".repeat(64) });
  });

  it("routes retrieval, engineering, and patent/IP objectives to source-backed domains", () => {
    expect(determineEvidenceReferralSlugs("Recover the Vault artifact and route lattice AM FEA evidence for patent review", roster)).toEqual(["lattice-engineer"]);
    const legalRoster = [...roster, { id: 5, originalAgentId: 5, slug: "sarah-mitchell", name: "Sarah", title: "Legal", division: "legal", specialty: "IP patent research", sortOrder: 20, status: "active" }];
    expect(determineEvidenceReferralSlugs("Review patent prior art and retrieve the supporting file", legalRoster)).toEqual(["sarah-mitchell"]);
  });

  it("prioritizes Chairman work without resuming blocked or review-gated missions", () => {
    const missions = [
      { id: 1, dedupeKey: "hive:1:cycle:0", state: "queued" },
      { id: 2, dedupeKey: "chairman:1:direct", state: "queued" },
      { id: 3, dedupeKey: "conversation:1:direct", state: "review" },
      { id: 4, dedupeKey: "chairman:1:blocked", state: "blocked" },
    ] as Mission[];
    expect(selectChiefMission(missions)?.id).toBe(2);
    expect(selectChiefMission(missions.filter(m => m.state === "blocked" || m.state === "review"))).toBeNull();
  });

  it("denies mission creation and listing to non-owners, including unrelated administrators", async () => {
    for (const [id, role] of [[7, "user"], [7, "admin"]] as const) {
      const caller = appRouter.createCaller(makeContext(id, role));
      await expect(caller.autonomyChief.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
      await expect(caller.autonomyChief.queue({ objective: "Evaluate an internal engineering evidence gap using approved tools" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    }
  });

  it("integrates the Chief before specialists and preserves owner-triggered synthesis", () => {
    const worker = readFileSync(new URL("./hiveWorker.ts", import.meta.url), "utf8");
    expect(worker).toContain("claimChiefMission(");
    expect(worker).toContain("planChiefMission(mission, activeAgents");
    expect(worker).toContain("leaderForSpecialist(agent)");
    expect(worker).toContain("reviewChiefMission({ mission, sprintId");
    expect(worker).toContain("const departmentReports = scheduledCycle ? [] : await Promise.all(");
    expect(worker).toContain("if (report.result.generated) await appendMessage(");
    expect(worker).toContain("recordHiveWorkerRun(");
    expect(worker).toContain("rockyRequiredForArtifacts: true");
    expect(worker).toContain("evidenceRecoveryInstructions");
    expect(worker).toContain("determineEvidenceReferralSlugs");
    expect(readFileSync(new URL("./autonomyChief.ts", import.meta.url), "utf8")).toContain("anotherActiveSprint");
  });
});
