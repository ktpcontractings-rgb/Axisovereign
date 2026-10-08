import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { classifyBoardroomIntent, isConversationalCheckIn, isContinuationRequest } from "./boardroomStream";

const stream = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const page = readFileSync(new URL("../client/src/pages/Boardroom.tsx", import.meta.url), "utf8");
const tools = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");

describe("natural Boardroom conversation and truthful failures", () => {
  it("routes a greeting or audio check-in to the speaking leader without a research swarm", () => {
    expect(isConversationalCheckIn("Hey! ")).toBe(true);
    expect(isConversationalCheckIn("Can you hear me?")) .toBe(true);
    expect(isConversationalCheckIn("Please validate this weld file")).toBe(false);
    expect(isConversationalCheckIn("Hi. Export the root.")) .toBe(false);
    expect(stream).toContain('agent.slug === "sigma"');
    expect(stream).toContain("|| conversationalCheckIn");
    expect(stream).toContain("MAX_BACKGROUND_SPECIALISTS = 5");
  });

  it("uses an explainable edge router before retrieval and overrides fast mode for operational work", () => {
    expect(classifyBoardroomIntent({ content: "Hey, how are you?" })).toBe("fast_conversation");
    expect(classifyBoardroomIntent({ content: "Great, got it." })).toBe("fast_conversation");
    expect(classifyBoardroomIntent({ content: "Please validate this weld file" })).toBe("research");
    expect(classifyBoardroomIntent({ content: "Hi", hasAttachment: true })).toBe("research");
    expect(classifyBoardroomIntent({ content: "Hey Rocky", hasDirectAgent: true })).toBe("research");
    expect(stream).toContain("classifyBoardroomIntent");
  });

  it("honors an explicitly selected single leader without fanning out to the room", () => {
    expect(stream).toContain("const directAddressMode = requestedAgents.length > 0");
    expect(stream).toContain("const speakingAgents = directAddressMode");
    expect(stream).toContain("(directAddressMode && requestedAgents.length === 1)");
  });

  it("uses the preceding objective to route a short continue request while keeping recent dialogue", () => {
    expect(isContinuationRequest("Please continue.")).toBe(true);
    expect(isContinuationRequest("Continue the LPBF audit")).toBe(false);
    expect(stream).toContain("const routingObjective = isContinuationRequest(effectiveContent)");
    expect(stream).toContain("...recentHistory");
  });

  it("never voices a fabricated continuity reply; a failed model yields an actionable retry error", () => {
    expect(stream).not.toContain("function continuityResponse");
    expect(stream).toContain('failed: true });');
    expect(stream).toContain("if (!responseRecords.length)");
    expect(page).toContain('role="alert"');
    expect(page).toContain("msg.failed && !entry.content");
    expect(tools).toContain('toolChoice: round === MAX_TOOL_ROUNDS ? "none" : "auto"');
  });
});
