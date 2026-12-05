import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { router, matterProcedure } from "./_core/trpc";
import type { TrpcContext } from "./_core/context";
import type { DurableMatterStore } from "./durableMatterStore";

const storeSource = readFileSync(new URL("./durableMatterStore.ts", import.meta.url), "utf8");

const user = {
  id: 7,
  openId: "matter-test-user",
  email: "matter@example.com",
  name: "Matter Test",
  loginMethod: "test",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

function context(principalContext: TrpcContext["principalContext"]): TrpcContext {
  return {
    user,
    principalContext,
    req: { protocol: "https", headers: {} },
    res: { clearCookie() {} },
  };
}

describe("matter-scoped boundary", () => {
  it("does not import legacy direct database helpers", () => {
    expect(storeSource).not.toMatch(/from ["']\.\/?db["']/);
    expect(storeSource).not.toContain("getSessionMessages");
    expect(storeSource).not.toContain("listLedgerEntries");
    expect(storeSource).toContain("setLocalPrincipal");
  });

  it("rejects a missing matter scope before a resolver can run", async () => {
    let resolverRan = false;
    const testRouter = router({
      read: matterProcedure.query(() => {
        resolverRan = true;
        return "should not run";
      }),
    });
    await expect(testRouter.createCaller(context(null)).read()).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(resolverRan).toBe(false);
  });

  it("allows a valid principal and matter scope through the guard", async () => {
    const testRouter = router({
      ledger: router({ list: matterProcedure.query(({ ctx }) => ({ principalId: ctx.principalContext.principalId, matterId: ctx.principalContext.matterId })) }),
    });
    const ctx = context({ userId: 7, principalId: "11111111-1111-4111-8111-111111111111", principal_id: "11111111-1111-4111-8111-111111111111", matterId: "22222222-2222-4222-8222-222222222222", matter_id: "22222222-2222-4222-8222-222222222222" });
    ctx.durableMatterStore = {} as DurableMatterStore; // guard-only test; resolver performs no persistence
    const result = await testRouter.createCaller(ctx).ledger.list();
    expect(result.matterId).toBe("22222222-2222-4222-8222-222222222222");
  });
});
