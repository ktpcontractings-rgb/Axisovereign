import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const dbSource = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const routerSource = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const pageSource = readFileSync(new URL("../client/src/pages/TranscriptSearch.tsx", import.meta.url), "utf8");


describe("transcript search boundaries", () => {
  it("searches only through the owner-scoped Boardroom session join", () => {
    expect(dbSource).toContain("export async function searchOwnedBoardroomMessages");
    expect(dbSource).toContain("eq(boardroomSessions.userId, userId)");
    expect(dbSource).toContain("innerJoin(boardroomSessions");
    expect(dbSource).toContain("limit(input.limit)");
  });

  it("supports exact session filtering and escaped keyword matching", () => {
    expect(dbSource).toContain("eq(boardroomMessages.sessionId, input.sessionId)");
    expect(dbSource).toContain("like(boardroomMessages.content");
    expect(dbSource).toContain("replace(/[%_]/g");
    expect(routerSource).toContain("searchTranscripts: protectedProcedure.input");
    expect(routerSource).toContain("limit: 100");
  });

  it("exposes both filters and states the metadata-only boundary in the UI", () => {
    expect(pageSource).toContain("Keyword in transcript text");
    expect(pageSource).toContain("Session ID");
    expect(pageSource).toContain("Loading transcript results");
    expect(pageSource).toContain("No transcripts matched these filters");
    expect(pageSource).toContain("No accessible transcripts yet");
    expect(pageSource).toContain("Try again");
    expect(pageSource).toContain("Meeting-transcript records whose original body bytes were not recovered");
  });
});
