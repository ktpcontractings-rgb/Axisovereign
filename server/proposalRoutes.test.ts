import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import * as schema from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";

function anonymousContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("Boardroom proposal records", () => {
  it("uses a dedicated fresh-record table", () => {
    expect(schema).toHaveProperty("boardroomProposals");
  });

  it("rejects anonymous attempts to create an administrator-only proposal record", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.boardroom.recordProposal({ sessionId: 1, statement: "Test proposal" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
