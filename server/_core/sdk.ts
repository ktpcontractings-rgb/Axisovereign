import type { Request } from "express";
import { parse as parseCookie } from "cookie";
import { jwtVerify, SignJWT } from "jose";
import type { User } from "../../drizzle/schema";
import { COOKIE_NAME, decodeOAuthState } from "../../shared/const";
import { getUserByOpenId, upsertUser } from "../db";
import { ENV } from "./env";
export type AuthenticatedUser = User & { taskUid?: string; isCron?: boolean };
const key = () => new TextEncoder().encode(ENV.jwtSecret);
export function validateCronUserInfo(data: Record<string, unknown>, expectedOpenId: string) {
  const taskUid = typeof data.taskUid === "string" ? data.taskUid : "";
  if (data.openId !== expectedOpenId || !/^[A-Za-z0-9_-]{8,65}$/.test(taskUid)) {
    throw new Error("Cron session missing or mismatched task_uid");
  }
  return taskUid;
}
async function resolveUser(payload: Record<string, unknown>, token?: string): Promise<AuthenticatedUser> {
  const openId = typeof payload.openId === "string" ? payload.openId : typeof payload.sub === "string" ? payload.sub : "";
  if (!openId) throw new Error("Session identity is missing");
  if (openId.startsWith("cron_")) {
    if (!token || !ENV.appId) throw new Error("Cron identity introspection unavailable");
    // The platform signs the Cron JWT, but its taskUid is returned by its
    // GetUserInfoWithJwt service rather than necessarily embedded in claims.
    // Verify the signed session first, then bind the returned taskUid to its
    // exact Cron openId. Never infer the job from the request body or job name.
    const response = await fetch(`${ENV.oauthServerUrl.replace(/\/$/, "")}/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jwtToken: token, projectId: ENV.appId }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Cron identity introspection failed (${response.status})`);
    const info = await response.json() as Record<string, unknown>;
    const taskUid = validateCronUserInfo(info, openId);
    const now = new Date();
    return { id: -1, openId, name: typeof payload.name === "string" ? payload.name : "Manus Scheduled Task", email: null, loginMethod: null, role: "user", createdAt: now, updatedAt: now, lastSignedIn: now, taskUid, isCron: true };
  }
  let user = await getUserByOpenId(openId);
  if (!user) {
    await upsertUser({ openId, name: typeof payload.name === "string" ? payload.name : null, email: typeof payload.email === "string" ? payload.email : null, loginMethod: "manus", role: openId === ENV.ownerOpenId ? "admin" : "user", lastSignedIn: new Date() });
    user = await getUserByOpenId(openId);
  }
  if (!user) throw new Error("Authenticated user record is unavailable");
  return user;
}
export const sdk = {
  async authenticateRequest(req: Request): Promise<AuthenticatedUser> {
    const cookies = parseCookie(req.headers.cookie ?? "");
    const authorization = req.headers.authorization;
    const token = cookies[COOKIE_NAME] ?? (authorization?.startsWith("Bearer ") ? authorization.slice(7) : "");
    if (!token || !ENV.jwtSecret) throw new Error("Authentication required");
    const { payload } = await jwtVerify(token, key());
    return resolveUser(payload as Record<string, unknown>, token);
  },
  async createSessionToken(user: Pick<User, "openId" | "name" | "email" | "role">) {
    if (!ENV.jwtSecret) throw new Error("JWT_SECRET is not configured");
    return new SignJWT({ openId: user.openId, name: user.name, email: user.email, role: user.role }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(key());
  },
  async exchangeCodeForUser(code: string, state: string): Promise<{ openId: string; name: string | null; email: string | null }> {
    const redirectUri = decodeOAuthState(state).redirectUri;
    if (!redirectUri) throw new Error("OAuth redirect URI is missing");
    const response = await fetch(`${ENV.oauthServerUrl.replace(/\/$/, "")}/api/oauth/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, app_id: ENV.appId, redirect_uri: redirectUri }) });
    if (!response.ok) throw new Error(`OAuth exchange failed (${response.status})`);
    const data = await response.json() as Record<string, unknown>;
    const profile = (data.user ?? data.profile ?? data) as Record<string, unknown>;
    const openId = String(profile.openId ?? profile.open_id ?? profile.sub ?? "");
    if (!openId) throw new Error("OAuth response did not include an openId");
    return { openId, name: typeof profile.name === "string" ? profile.name : null, email: typeof profile.email === "string" ? profile.email : null };
  }
};
