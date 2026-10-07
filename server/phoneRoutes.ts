import express, { type Express, type Request, type Response } from "express";
import { authenticatedPhone, claimPhonePairing, pollPhone, postPhoneResults } from "./phoneRelay";
import { receivePhoneArtifact } from "./phoneArtifactRelay";

const MAX_BODY = 20_000;
function fail(res: Response, status = 400, message = "Request rejected.") {
  return res.status(status).json({ error: message });
}
function guardBody(req: Request, res: Response) {
  if (JSON.stringify(req.body ?? {}).length > MAX_BODY) { fail(res, 413, "Phone message exceeds metadata limit."); return false; }
  return true;
}
async function withPhone(req: Request, res: Response, action: (deviceId: number) => Promise<unknown>) {
  const header = req.header("authorization") ?? "";
  const phone = header.startsWith("Bearer ") ? await authenticatedPhone(header.slice(7)) : null;
  if (!phone) return fail(res, 401, "Phone pairing is invalid or revoked.");
  return res.json(await action(phone.id));
}
export function registerPhoneRoutes(app: Express) {
  app.use("/api/phone", express.json({ limit: "20kb" }));
  app.use("/api/phone", (_req, res, next) => { res.setHeader("Cache-Control", "no-store"); res.setHeader("X-Content-Type-Options", "nosniff"); next(); });
  app.post("/api/phone/claim", async (req, res) => {
    if (!guardBody(req, res)) return;
    try {
      const code = typeof req.body?.code === "string" ? req.body.code : "";
      const name = typeof req.body?.name === "string" ? req.body.name : "";
      res.json(await claimPhonePairing(code, name));
    } catch { fail(res, 400, "Invalid or expired pairing code."); }
  });
  app.get("/api/phone/poll", async (req, res) => {
    try { await withPhone(req, res, deviceId => pollPhone(deviceId)); }
    catch { fail(res, 503, "Phone relay unavailable."); }
  });
  app.post("/api/phone/result", async (req, res) => {
    if (!guardBody(req, res)) return;
    const requestId = req.body?.requestId;
    if (typeof requestId !== "string" || !/^[a-f0-9-]{36}$/i.test(requestId)) return fail(res);
    try { await withPhone(req, res, deviceId => postPhoneResults(deviceId, requestId, req.body?.matches)); }
    catch { fail(res, 400, "Invalid or expired bounded result."); }
  });
  app.post("/api/phone/artifact/:requestId", express.raw({ type: "application/octet-stream", limit: "5mb" }), async (req, res) => {
    if (req.header("content-type") !== "application/octet-stream" || !Buffer.isBuffer(req.body)) return fail(res, 415, "A bounded binary file is required.");
    const requestId = req.params.requestId;
    if (!/^[a-f0-9-]{36}$/i.test(requestId)) return fail(res);
    try { await withPhone(req, res, deviceId => receivePhoneArtifact(deviceId, requestId, req.body as Buffer)); }
    catch { fail(res, 400, "Phone artifact request expired, failed, or exceeded the bounded import limit."); }
  });
}
