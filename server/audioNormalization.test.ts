import { describe, expect, it } from "vitest";
import { normalizeAudioForTranscription, shouldNormalizeBrowserAudio } from "./_core/audioNormalization";

function silentWav(): Buffer {
  const dataLength = 3200;
  const buffer = Buffer.alloc(44 + dataLength);
  buffer.write("RIFF", 0); buffer.writeUInt32LE(36 + dataLength, 4); buffer.write("WAVE", 8);
  buffer.write("fmt ", 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(16000, 24); buffer.writeUInt32LE(32000, 28);
  buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write("data", 36);
  buffer.writeUInt32LE(dataLength, 40);
  return buffer;
}

describe("Live Meeting audio normalization", () => {
  it("normalizes mobile browser containers but not canonical WAV", () => {
    expect(shouldNormalizeBrowserAudio("audio/webm;codecs=opus")).toBe(true);
    expect(shouldNormalizeBrowserAudio("audio/mp4;codecs=mp4a.40.2")).toBe(true);
    expect(shouldNormalizeBrowserAudio("audio/wav")).toBe(false);
  });

  it("passes a canonical mono WAV through without re-encoding", async () => {
    const input = silentWav();
    const result = await normalizeAudioForTranscription(input, "audio/wav");
    expect(result.normalized).toBe(false);
    expect(result.mimeType).toBe("audio/wav");
    expect(result.audio.equals(input)).toBe(true);
  });
});
