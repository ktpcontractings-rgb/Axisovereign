export function getSessionCookieOptions(req: { protocol?: string; headers: Record<string, unknown> }) {
  const secure = req.protocol === "https" || req.headers["x-forwarded-proto"] === "https";
  return { httpOnly: true, secure, sameSite: secure ? "none" as const : "lax" as const, path: "/", maxAge: 1000 * 60 * 60 * 24 * 30 };
}
