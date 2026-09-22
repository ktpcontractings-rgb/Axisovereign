import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import ffmpeg from "@ffmpeg-installer/ffmpeg";

const execFileAsync = promisify(execFile);
const ffmpegPath = ffmpeg.path;

export function shouldNormalizeBrowserAudio(mimeType: string) {
  const normalized = mimeType.split(";", 1)[0]?.trim().toLowerCase() || "";
  return normalized !== "audio/wav" && normalized !== "audio/wave" && normalized !== "audio/x-wav";
}

function inputExtension(mimeType: string) {
  const normalized = mimeType.toLowerCase();
  if (normalized.includes("webm")) return "webm";
  if (normalized.includes("ogg")) return "ogg";
  if (normalized.includes("mp4") || normalized.includes("m4a")) return "m4a";
  if (normalized.includes("mpeg") || normalized.includes("mp3")) return "mp3";
  return "audio";
}

export async function normalizeAudioForTranscription(audio: Buffer, mimeType: string) {
  if (!shouldNormalizeBrowserAudio(mimeType)) return { audio, mimeType: "audio/wav", normalized: false };
  if (!ffmpegPath) throw new Error("Bundled FFmpeg runtime is unavailable");

  const workdir = await mkdtemp(path.join(tmpdir(), "axi-live-meeting-"));
  const input = path.join(workdir, `input.${inputExtension(mimeType)}`);
  const output = path.join(workdir, "speech.wav");
  try {
    await writeFile(input, audio);
    await execFileAsync(ffmpegPath, [
      "-hide_banner", "-loglevel", "error", "-y", "-i", input,
      "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", output,
    ], { timeout: 20_000, maxBuffer: 1024 * 1024 });
    const normalizedAudio = await readFile(output);
    if (!normalizedAudio.length) throw new Error("Audio normalization produced an empty WAV file");
    return { audio: normalizedAudio, mimeType: "audio/wav", normalized: true };
  } finally {
    await rm(workdir, { recursive: true, force: true });
  }
}
