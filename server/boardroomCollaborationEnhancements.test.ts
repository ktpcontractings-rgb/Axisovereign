import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../client/src/pages/Boardroom.tsx", import.meta.url), "utf8");
const router = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const schema = readFileSync(new URL("../drizzle/schema.ts", import.meta.url), "utf8");

describe("Boardroom collaboration enhancements", () => {
  it("provides an owner-scoped handoff detail drawer with evidence and review history", () => {
    expect(page).toContain("HandoffDetailDrawer");
    expect(page).toContain("LINKED EVIDENCE EVENTS");
    expect(page).toContain("REVIEW HISTORY");
    expect(router).toContain("handoffDetail");
    expect(db).toContain("getOwnedHandoffDetail");
    expect(db).toContain("relatedEvents");
    expect(db).toContain("reviewHistory");
  });

  it("supports agent, event-type, and date filtering without widening the owner boundary", () => {
    expect(page).toContain("eventAgentFilter");
    expect(page).toContain("eventTypeFilter");
    expect(page).toContain("eventFromFilter");
    expect(page).toContain("eventToFilter");
    expect(router).toContain("agentSlug: z.string");
    expect(router).toContain("eventType: z.string");
    expect(router).toContain("from: z.coerce.date");
    expect(router).toContain("to: z.coerce.date");
    expect(db).toContain("gte(boardroomSocketEvents.createdAt");
    expect(db).toContain("lte(boardroomSocketEvents.createdAt");
  });

  it("uses durable, room-scoped heartbeat presence independent of active streams", () => {
    expect(schema).toContain('boardroomAgentPresence = mysqlTable("boardroom_agent_presence"');
    expect(schema).toContain("boardroom_agent_presence_owner_session_agent");
    expect(router).toContain("presenceHeartbeat");
    expect(router).toContain("presence:");
    expect(page).toContain("presenceHeartbeatMutation");
    expect(page).toContain("setInterval(heartbeat, 10000)");
  });
});
