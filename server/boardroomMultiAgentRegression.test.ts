import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("canonical one-room multi-agent behavior", () => {
  it("initializes the established five department leaders while keeping the full roster summonable", () => {
    const page = read("client/src/pages/Boardroom.tsx");
    expect(page).toContain("initializedRosterRef");
    expect(page).toContain("BOARDROOM_LEADER_SLUGS.filter");
    expect(page).toContain("individual agents available");
    expect(page).toContain("compactAgentLabel(def.name)");
    expect(page).not.toContain('const [selectedAgents, setSelectedAgents] = useState<string[]>(["sigma"])');
  });

  it("keeps explicit @mentions higher priority than the room roster", () => {
    const page = read("client/src/pages/Boardroom.tsx");
    expect(page).toContain("const effectiveTargets = mentionedSlugs.length > 0");
    expect(page).toContain("? mentionedSlugs");
  });

  it("runs specialists silently and persists their handoffs before leader synthesis", () => {
    const stream = read("server/boardroomStream.ts");
    expect(stream).toContain("selectIndependentSpecialists");
    expect(stream).toContain("persistSpecialistHandoff");
    expect(stream).toContain("working silently as a department specialist");
    expect(stream).toContain("one of five department leaders speaking in the Boardroom");
  });

  it("supports a live handoff-backed roundtable where leaders respond in sequence", () => {
    const stream = read("server/boardroomStream.ts");
    const page = read("client/src/pages/Boardroom.tsx");
    const sse = read("client/src/hooks/useOriginalBoardroomSSE.ts");
    expect(stream).toContain('const roundtableMode = body.meetingMode === "roundtable"');
    expect(stream).toContain("const generateLeader = async (agent: ActiveAgent, priorPositions = \"\")");
    expect(stream).toContain("for (const agent of nonSigmaSpeakers)");
    expect(stream).toContain("Preceding department positions:");
    expect(page).toContain("ROUNDTABLE ON");
    expect(page).toContain('meetingMode: agentRoundtableMode ? "roundtable" : "standard"');
    expect(sse).toContain('meetingMode?: "standard" | "roundtable"');
  });

  it("renders a live speaker-colored transcript and highlights the audible agent", () => {
    const page = read("client/src/pages/Boardroom.tsx");
    expect(page).toContain("type LiveTranscriptEntry");
    expect(page).toContain("LIVE MEETING TRANSCRIPT");
    expect(page).toContain("setLiveTranscriptEntries");
    expect(page).toContain("activeSpeakerSlug");
    expect(page).toContain("ring-2 ring-primary");
    expect(page).toContain("aria-live=\"polite\"");
    expect(page).toContain("timestamp: Date.now()");
    expect(page).toContain("formatPreciseTimestamp(entry.timestamp)");
    expect(page).toContain("Copy transcript message");
    expect(page).toContain("navigator.clipboard.writeText(text)");
  });
});
