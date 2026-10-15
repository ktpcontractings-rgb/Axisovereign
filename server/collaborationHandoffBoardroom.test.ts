import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Boardroom collaboration handoff continuity", () => {
  const routerSource = readFileSync(new URL("./routers.ts", import.meta.url), "utf8");
  const boardroomSource = readFileSync(new URL("../client/src/pages/Boardroom.tsx", import.meta.url), "utf8");
  const axiSource = readFileSync(new URL("../shared/axi.ts", import.meta.url), "utf8");

  it("exposes a session-owned handoff query without packet contents", () => {
    expect(routerSource).toContain("listAgentCollaborationHandoffs(ctx.user.id, input.sessionId)");
    expect(routerSource).toContain("handoffs: protectedProcedure");
    expect(routerSource).toContain("handoffHash: row.handoffHash");
    expect(routerSource).not.toContain("packet: row.packet");
  });

  it("renders bounded handoff metadata and explicitly withholds protected material", () => {
    expect(boardroomSource).toContain("COLLABORATION HANDOFFS");
    expect(boardroomSource).toContain("owner-scoped metadata only");
    expect(boardroomSource).toContain("Packet contents and Dynamic Root material remain withheld.");
    expect(boardroomSource).toContain("trpc.boardroom.handoffs.useQuery");
  });

  it("adds bounded retry controls without rewriting completed handoffs", () => {
    expect(routerSource).toContain("retryBlockedHandoff: protectedProcedure");
    expect(routerSource).toContain('original.status !== "blocked"');
    expect(routerSource).toContain("nextAttempt > 3");
    expect(routerSource).toContain("boardroom-handoff-retry:");
    expect(routerSource).toContain("5_000 * 3");
    expect(boardroomSource).toContain("retryBlockedHandoff");
    expect(boardroomSource).toContain("Retry limit reached");
    expect(boardroomSource).toContain("Retries create a new immutable attempt");
  });

  it("keeps SIGMA-2 complementary and non-authoritative", () => {
    expect(axiSource).toContain("SIGMA-2");
    expect(axiSource).toContain("specialist handoffs");
    expect(axiSource).toContain("cannot independently approve legal, financial, safety, technical, licensing, external-communication, or physical-validation actions");
  });
});
