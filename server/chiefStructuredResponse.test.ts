import { describe, expect, it } from "vitest";
import { chiefPlanSchema, parseChiefStructuredResponse } from "./autonomyChief";
import type { invokeLLM } from "./_core/llm";
const plan = { tasks: [{ agentSlug: "drone-uas-specialist", task: "Identify bounded acquisition requirements", evidenceRequired: "Source and calibration requirements" }], dependency: "Recover existing records", nextAction: "Prepare a synthetic registration fixture" };
function result(content: string | null, finish_reason = "stop") {
  return { choices: [{ message: { content }, finish_reason }] } as unknown as Awaited<ReturnType<typeof invokeLLM>>;
}
describe("Rowan structured response completeness", () => {
  it("accepts a complete valid planner response", () => {
    expect(parseChiefStructuredResponse(result(JSON.stringify(plan)), chiefPlanSchema)).toEqual(plan);
  });
  it("rejects length-limited JSON even if it can be parsed", () => {
    expect(() => parseChiefStructuredResponse(result(JSON.stringify(plan), "length"), chiefPlanSchema)).toThrow("truncated");
  });
  it("rejects a cut-off string without generating fallback assignments", () => {
    expect(() => parseChiefStructuredResponse(result('{"tasks":[{"agentSlug":"drone-', "length"), chiefPlanSchema)).toThrow("truncated");
  });
  it("rejects missing content and malformed non-truncated JSON", () => {
    expect(() => parseChiefStructuredResponse(result(null), chiefPlanSchema)).toThrow("no usable response");
    expect(() => parseChiefStructuredResponse(result('{"tasks":'), chiefPlanSchema)).toThrow();
  });
  it("enforces bounded task fields and no invented response states", () => {
    expect(() => parseChiefStructuredResponse(result(JSON.stringify({ ...plan, tasks: [{ ...plan.tasks[0], task: "x".repeat(901) }] })), chiefPlanSchema)).toThrow();
    expect(() => parseChiefStructuredResponse(result(JSON.stringify({ ...plan, state: "approved" })), chiefPlanSchema)).toThrow();
  });
});
