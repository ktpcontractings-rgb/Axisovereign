import { readFile } from "node:fs/promises";
import { transcribeAudio } from "../server/_core/voiceTranscription";

const wavPath = process.argv[2];
if (!wavPath) throw new Error("Usage: tsx scripts/probe-voice-transcription.ts <wav-path>");

const wav = await readFile(wavPath);
const audioUrl = `data:audio/wav;base64,${wav.toString("base64")}`;
const result = await transcribeAudio({
  audioUrl,
  mimeType: "audio/wav",
  language: "en",
  prompt: "Transcribe a short Axi Sovereign Live Meeting test phrase.",
});

if ("error" in result) {
  console.log(JSON.stringify({ ok: false, code: result.code, error: result.error, details: result.details ?? null }, null, 2));
  process.exitCode = 1;
} else {
  console.log(JSON.stringify({ ok: true, text: result.text, language: result.language, duration: result.duration }, null, 2));
}
