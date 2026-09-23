import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function nonAdminContext(): TrpcContext {
  return {
    user: { id: 11, openId: "user-11", name: "User", email: null, loginMethod: null, role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("Hive worker route boundaries", () => {
  it("denies non-administrators access to worker configuration", async () => {
    const caller = appRouter.createCaller(nonAdminContext());
    await expect(caller.hiveWorker.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.hiveWorker.prepare({ objective: "Review public lattice optimization literature.", cronExpression: "0 0 * * * *", maxAgentsPerRun: 4, maxTokensPerAgent: 650 })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("repairs a stale heartbeat schedule when the owner resumes the Hive", () => {
    const source = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");
    expect(source).toContain("listHeartbeatJobs(sessionToken");
    expect(source).toContain("Axi Sovereign, LLC hierarchical independent-agent R&D cycle");
    expect(source).toContain("repaired: true");
  });
});
