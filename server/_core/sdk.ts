import type { Request } from "express";
import { parse as parseCookie } from "cookie";
import { jwtVerify, SignJWT } from "jose";
import type { User } from "../../drizzle/schema";
import { COOKIE_NAME, decodeOAuthState } from "../../shared/const";
import { getUserByOpenId, upsertUser } from "../db";
import { ENV } from "./env";
export type AuthenticatedUser = User & { taskUid?: string; isCron?: boolean };
const key = () => new TextEncoder().encode(ENV.jwtSecret);
async function resolveUser(payload: Record<string, unknown>): Promise<AuthenticatedUser> {
  const openId = typeof payload.openId === "string" ? payload.openId : typeof payload.sub === "string" ? payload.sub : "";
  if (!openId) throw new Error("Session identity is missing");
  if (openId.startsWith("cron_")) {
    const taskUid = typeof payload.taskUid === "string" ? payload.taskUid : typeof payload.task_uid === "string" ? payload.task_uid : "";
    if (!taskUid) throw new Error("Cron session missing task_uid");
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
    return resolveUser(payload as Record<string, unknown>);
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
