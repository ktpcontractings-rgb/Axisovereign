import { describe, expect, it, vi } from "vitest";
import { phoneRouter } from "./phoneRouter";
import type { TrpcContext } from "./_core/context";

vi.mock("./phoneRelay", () => ({
  listOwnerPhones: vi.fn(async () => []),
  createPhonePairing: vi.fn(),
  revokePhone: vi.fn(),
  searchOnlinePhones: vi.fn(),
}));

function context(id: number, role: "admin" | "user"): TrpcContext {
  return {
    user: {
      id, role, openId: `recovery-${id}`, name: "Redacted", email: null,
      loginMethod: "manus", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("Phone Files recovery-owner access", () => {
  it("permits the verified admin database owner even if the deployment's OWNER_OPEN_ID has drifted", async () => {
    await expect(phoneRouter.createCaller(context(1, "admin")).devices()).resolves.toEqual([]);
  });

  it("does not grant phone access to another admin", async () => {
    await expect(phoneRouter.createCaller(context(2, "admin")).devices()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("does not grant phone access to a non-admin, even if the ID matches", async () => {
    await expect(phoneRouter.createCaller(context(1, "user")).devices()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
