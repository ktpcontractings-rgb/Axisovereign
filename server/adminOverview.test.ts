import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function anonymousContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("Axi Sovereign administration overview", () => {
  it("prevents anonymous access to fresh operational aggregate counts", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.admin.overview()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.admin.rosterEvidence()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
