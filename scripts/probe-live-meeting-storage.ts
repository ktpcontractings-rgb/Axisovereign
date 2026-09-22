import { readFile } from "node:fs/promises";
import { storageGet, storagePut } from "../server/storage";
import { transcribeAudio } from "../server/_core/voiceTranscription";

const webmPath = process.argv[2];
if (!webmPath) throw new Error("Usage: tsx scripts/probe-live-meeting-storage.ts <webm-path>");
const bytes = await readFile(webmPath);
const key = `axi-sovereign/voice-probe/${Date.now()}-mobile-like.webm`;
const stored = await storagePut(key, bytes, "audio/webm");
const downloadable = await storageGet(stored.key);
const result = await transcribeAudio({
  audioUrl: downloadable.url,
  mimeType: "audio/webm;codecs=opus",
  language: "en",
  prompt: "Transcribe a short Axi Sovereign Live Meeting test phrase.",
});
if ("error" in result) {
  console.log(JSON.stringify({ ok: false, code: result.code, error: result.error, details: result.details ?? null }, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ ok: true, text: result.text, language: result.language, duration: result.duration, storageRoundTrip: true }, null, 2));
}
