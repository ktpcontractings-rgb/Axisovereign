import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const anonymousContext = (): TrpcContext => ({ user: null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] });

describe("Boardroom voice routes", () => {
  it("requires authentication for mappings, catalog, and message synthesis", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.voice.mappings()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.voice.catalog()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.voice.synthesizeMessage({ messageId: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});
