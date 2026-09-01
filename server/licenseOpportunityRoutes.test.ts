import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function nonAdminContext(): TrpcContext {
  return {
    user: { id: 11, openId: "user-11", name: "User", email: null, loginMethod: null, role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("licensable opportunity route boundaries", () => {
  it("denies non-administrators access to opportunity records", async () => {
    const caller = appRouter.createCaller(nonAdminContext());
    await expect(caller.licensing.opportunities()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.createOpportunity({
      title: "Lattice research direction",
      sector: "materials",
      problemStatement: "A documented materials problem requiring independent evidence review.",
      proposedProduct: "A candidate technical package for qualified external evaluation.",
      evidenceReferences: [{ type: "public_source", reference: "source-reference-1" }],
      licensingPath: "research",
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.licensing.updateOpportunityStatus({ id: 1, status: "research" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
