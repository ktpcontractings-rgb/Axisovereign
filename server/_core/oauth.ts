import type { Express } from "express";
import { parse as parseCookie } from "cookie";
import { COOKIE_NAME, OAUTH_STATE_COOKIE, decodeOAuthState } from "../../shared/const";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { ENV } from "./env";
import { getUserByOpenId, upsertUser } from "../db";
export function registerOAuthRoutes(app: Express) {
  app.get("/api/oauth/callback", async (req, res) => {
    try {
      const code = typeof req.query.code === "string" ? req.query.code : "";
      const state = typeof req.query.state === "string" ? req.query.state : "";
      const { nonce } = decodeOAuthState(state);
      const expected = parseCookie(req.headers.cookie ?? "")[OAUTH_STATE_COOKIE];
      if (!code || !nonce || nonce !== expected) return res.status(403).json({ error: "invalid oauth state" });
      res.clearCookie(OAUTH_STATE_COOKIE, { path: "/", secure: true, sameSite: "none" });
      const profile = await sdk.exchangeCodeForUser(code, state);
      await upsertUser({ ...profile, loginMethod: "manus", role: profile.openId === ENV.ownerOpenId ? "admin" : "user", lastSignedIn: new Date() });
      const user = await getUserByOpenId(profile.openId);
      if (!user) throw new Error("Authenticated user record was not created");
      res.cookie(COOKIE_NAME, await sdk.createSessionToken(user), getSessionCookieOptions(req));
      return res.redirect("/");
    } catch (error) {
      console.error("[OAuth] callback failed", error);
      return res.status(500).json({ error: "OAuth sign-in failed" });
    }
  });
}
