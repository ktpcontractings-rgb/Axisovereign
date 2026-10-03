import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("./_core/env", () => ({ ENV: {
  jwtSecret: "test-only-secret-32-characters-long!", oauthServerUrl: "https://oauth.example.invalid", appId: "test-project", ownerOpenId: "owner", ownerName: "Owner",
  databaseUrl: "", forgeApiUrl: "", forgeApiKey: "",
} }));
import { sdk, validateCronUserInfo } from "./_core/sdk";
import type { Request } from "express";

afterEach(() => vi.restoreAllMocks());

describe("signed platform Cron identity", () => {
  it("does not trust a task UID from a mismatched or absent platform response", () => {
    expect(() => validateCronUserInfo({ openId: "cron_wrong", taskUid: "PnCS9psafZ3ebFQniuCZ7X" }, "cron_right")).toThrow(/mismatched/);
    expect(() => validateCronUserInfo({ openId: "cron_right" }, "cron_right")).toThrow(/task_uid/);
    expect(() => validateCronUserInfo({ openId: "cron_right", taskUid: "../../other" }, "cron_right")).toThrow(/task_uid/);
  });

  it("recovers a real task UID via the official user-info endpoint after verifying the signed session", async () => {
    const token = await sdk.createSessionToken({ openId: "cron_current", name: "Cron", email: null, role: "user" });
    const lookup = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ openId: "cron_current", taskUid: "PnCS9psafZ3ebFQniuCZ7X" }), { status: 200 }));
    const user = await sdk.authenticateRequest({ headers: { cookie: `app_session_id=${token}` } } as Request);
    expect(user).toMatchObject({ isCron: true, taskUid: "PnCS9psafZ3ebFQniuCZ7X", id: -1 });
    expect(lookup).toHaveBeenCalledTimes(1);
    const [url, options] = lookup.mock.calls[0]!;
    expect(url).toContain("/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt");
    expect(JSON.parse(String(options?.body))).toEqual({ jwtToken: token, projectId: "test-project" });
  });

  it("fails closed on a platform response bound to another Cron identity", async () => {
    const token = await sdk.createSessionToken({ openId: "cron_current", name: "Cron", email: null, role: "user" });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ openId: "cron_elsewhere", taskUid: "PnCS9psafZ3ebFQniuCZ7X" }), { status: 200 }));
    await expect(sdk.authenticateRequest({ headers: { cookie: `app_session_id=${token}` } } as Request)).rejects.toThrow(/mismatched/);
  });
});
