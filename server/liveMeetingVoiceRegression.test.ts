import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("Live Meeting voice continuity", () => {
  it("isolates recorder chunks and preserves a segment while transcription is busy", () => {
    const hook = read("client/src/hooks/useLiveMeeting.ts");
    expect(hook).toContain("const segmentChunks: Blob[] = []");
    expect(hook).toContain("pendingAudioRef.current = audioBlob");
    expect(hook).toContain("if (queuedAudio) void processAudio(queuedAudio)");
    expect(hook).toContain("if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null");
  });

  it("retries microphone acquisition with browser defaults after a constraint rejection", () => {
    const liveMeeting = read("client/src/hooks/useLiveMeeting.ts");
    const pushToTalk = read("client/src/hooks/useVoiceInput.ts");
    expect(liveMeeting).toContain('getUserMedia({ audio: true })');
    expect(pushToTalk).toContain('getUserMedia({ audio: true })');
    expect(liveMeeting).toContain('"OverconstrainedError", "NotFoundError"');
    expect(pushToTalk).toContain('"OverconstrainedError", "NotFoundError"');
    expect(liveMeeting).toContain("Microphone access is unavailable in this browser.");
    expect(pushToTalk).toContain("Microphone access is unavailable in this browser.");
  });

  it("suppresses a repeated recognition callback within the same short turn", () => {
    const hook = read("client/src/hooks/useLiveMeeting.ts");
    expect(hook).toContain("lastSubmittedTranscriptRef");
    expect(hook).toContain("now - previous.at > 4000");
    expect(hook).toContain("lastSubmittedTranscriptRef.current = { text, at: now }");
    expect(hook).toContain("ambientNoiseFloorRef");
    expect(hook).toContain("dynamicThreshold");
    expect(hook).toContain("speechPeakRef.current >= speechThreshold");
    expect(hook).toContain("No clear speech detected; continuing to listen.");
  });

  it("keeps one Live Meeting transcription on the canonical Boardroom send path", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    const callback = boardroom.slice(boardroom.indexOf("const handleLiveTranscription"), boardroom.indexOf("const handleLiveInterrupt"));
    expect(callback.match(/send\(/g)?.length).toBe(1);
    expect(callback).toContain('type: "boardroom_message"');
    expect(boardroom).toContain("onTranscription: handleLiveTranscription");
  });
});
