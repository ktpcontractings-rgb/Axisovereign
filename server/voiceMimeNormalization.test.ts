import { describe, expect, it } from "vitest";
import { getFileExtension, normalizeAudioMimeType } from "./_core/voiceTranscription";

describe("mobile voice MIME normalization", () => {
  it("normalizes codec parameters without losing the real container", () => {
    expect(normalizeAudioMimeType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(getFileExtension("audio/webm;codecs=opus")).toBe("webm");
  });

  it("keeps mobile MP4/M4A recordings correctly labeled", () => {
    expect(normalizeAudioMimeType("audio/mp4; codecs=mp4a.40.2")).toBe("audio/mp4");
    expect(getFileExtension("audio/mp4; codecs=mp4a.40.2")).toBe("m4a");
    expect(getFileExtension("audio/x-m4a")).toBe("m4a");
  });

  it("normalizes common WAV aliases", () => {
    expect(normalizeAudioMimeType("audio/x-wav")).toBe("audio/wav");
    expect(getFileExtension("audio/x-wav")).toBe("wav");
  });
});
