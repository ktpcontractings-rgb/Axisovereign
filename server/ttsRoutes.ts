import type { Express, Request, Response } from "express";
import { z } from "zod";
import { ELEVENLABS_AGENT_VOICE_MAPPINGS } from "../shared/elevenLabsVoices";
import { getAgentBySlug } from "./db";
import { ElevenLabsProviderError, synthesizeAgentSpeech } from "./elevenLabs";
import { sdk } from "./_core/sdk";

const streamInput = z.object({
  text: z.string().trim().min(1).max(6_000),
  agentSlug: z.string().trim().min(1).max(128),
});

async function requireUser(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (user.isCron) throw new Error("Interactive user required");
    return user;
  } catch {
    res.status(401).json({ error: "Authentication required" });
    return null;
  }
}

export function registerTtsRoutes(app: Express) {
  app.get("/api/tts/voices", async (req, res) => {
    if (!(await requireUser(req, res))) return;
    res.status(200).json({
      available: Boolean(process.env.ELEVENLABS_API_KEY),
      profiles: ELEVENLABS_AGENT_VOICE_MAPPINGS.map(mapping => ({ agentSlug: mapping.agentSlug, voiceName: mapping.voiceName })),
    });
  });

  app.post("/api/tts/stream", async (req, res) => {
    if (!(await requireUser(req, res))) return;
    const parsed = streamInput.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "A valid agent slug and bounded text are required." });
      return;
    }
    const agent = await getAgentBySlug(parsed.data.agentSlug);
    if (!agent || agent.status !== "active") {
      res.status(412).json({ error: "The requested active agent voice is unavailable." });
      return;
    }
    try {
      const speech = await synthesizeAgentSpeech({ agentSlug: parsed.data.agentSlug, content: parsed.data.text });
      const audio = Buffer.from(speech.audioBase64, "base64");
      res.status(200).set({ "content-type": speech.contentType, "content-length": String(audio.length), "cache-control": "no-store" }).send(audio);
    } catch (error) {
      if (error instanceof ElevenLabsProviderError) {
        const status = [400, 401, 412, 413, 503].includes(error.status) ? error.status : 502;
        res.status(status).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Boardroom voice generation failed." });
    }
  });
}
