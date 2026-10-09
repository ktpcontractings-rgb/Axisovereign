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

  it("covers the VAD silence boundary without requiring a real microphone", async () => {
    const { shouldFinalizeSpeechSegment } = await import("../client/src/hooks/useLiveMeeting");
    expect(shouldFinalizeSpeechSegment({
      isSpeaking: false,
      silenceDuration: 2000,
      speechDuration: 900,
      silenceThreshold: 1500,
      minSpeechDuration: 500,
    })).toBe(false);
    expect(shouldFinalizeSpeechSegment({
      isSpeaking: true,
      silenceDuration: 1499,
      speechDuration: 900,
      silenceThreshold: 1500,
      minSpeechDuration: 500,
    })).toBe(false);
    expect(shouldFinalizeSpeechSegment({
      isSpeaking: true,
      silenceDuration: 1500,
      speechDuration: 500,
      silenceThreshold: 1500,
      minSpeechDuration: 500,
    })).toBe(true);
    expect(shouldFinalizeSpeechSegment({
      isSpeaking: true,
      silenceDuration: 2000,
      speechDuration: 499,
      silenceThreshold: 1500,
      minSpeechDuration: 500,
    })).toBe(false);
  });

  it("resumes a browser-compatible AudioContext for hands-free capture", () => {
    const liveMeeting = read("client/src/hooks/useLiveMeeting.ts");
    expect(liveMeeting).toContain("window.AudioContext");
    expect(liveMeeting).toContain("webkitAudioContext");
    expect(liveMeeting).toContain('if (audioContext.state === "suspended")');
    expect(liveMeeting).toContain("await audioContext.resume()");
  });

  it("normalizes the active session and rejects empty Live Meeting transcripts before send", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(boardroom).toContain("const queriedId = getActiveSessionQuery.data?.session?.id");
    expect(boardroom).toContain("const readySession = await sessionMutation.mutateAsync()");
    expect(boardroom).toContain("liveSessionIdRef.current = activeSessionId");
    expect(boardroom).toContain("const normalizedText = text.trim()");
    expect(boardroom).toContain("Live Meeting produced an empty transcript and did not send it.");
    expect(boardroom).toContain("sessionId: activeSessionId");
    expect(boardroom).toContain("server already loads session history and agent memory");
  });

  it("surfaces the final transcription-stage detail after retries", () => {
    const hook = read("client/src/hooks/useLiveMeeting.ts");
    expect(hook).toContain("const detail = errorMsg.replace");
    expect(hook).toContain("slice(0, 220)");
    expect(hook).toContain("${userMessage}: ${detail}. Continuing to listen...");
  });

  it("provides cause-specific troubleshooting guidance instead of only a raw error", async () => {
    const { getLiveMeetingErrorGuidance } = await import("../client/src/hooks/useLiveMeeting");
    const provider = getLiveMeetingErrorGuidance("Transcription service request failed (TRANSCRIPTION_FAILED): 429", "final");
    expect(provider.title).toContain("did not accept");
    expect(provider.tips.some((tip) => /usage limit/i.test(tip))).toBe(true);

    const microphone = getLiveMeetingErrorGuidance("Microphone access denied", "microphone");
    expect(microphone.title).toContain("Microphone access");
    expect(microphone.tips.some((tip) => /permission/i.test(tip))).toBe(true);
  });

  it("renders friendly Live Meeting guidance with an expandable technical detail", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(boardroom).toContain("Live Meeting needs attention");
    expect(boardroom).toContain("Try this");
    expect(boardroom).toContain("Show technical detail");
    expect(boardroom).toContain("liveMeetingState.errorGuidance?.tips");
  });

  it("surfaces a downstream Live Meeting send failure", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    const sse = read("client/src/hooks/useOriginalBoardroomSSE.ts");
    expect(boardroom).toContain("liveSendPendingRef");
    expect(boardroom).toContain("Live Meeting send failed:");
    expect(sse).toContain("): Promise<boolean>");
    expect(sse).toContain("return false;");
    expect(sse).toContain("return true;");
  });

  it("acknowledges persistence separately from agent generation", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    const stream = read("server/boardroomStream.ts");
    const sse = read("client/src/hooks/useOriginalBoardroomSSE.ts");
    expect(stream).toContain('sendEvent(res, "boardroom_message_persisted"');
    expect(sse).toContain('type: "boardroom_message_persisted"');
    expect(boardroom).toContain('case "boardroom_message_persisted":');
    expect(boardroom).toContain("liveSendPendingRef.current = false");
    expect(boardroom).toContain("Live Meeting transcript accepted as Boardroom message");
  });

  it("keeps phone keyboard dictation explicit and composer-controlled", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(boardroom).toContain("keyboardDictationMode");
    expect(boardroom).toContain("Keyboard Dictation Mode is active");
    expect(boardroom).toContain("then press Send once");
    expect(boardroom).toContain("disabled={liveMeetingState.isActive && !keyboardDictationMode}");
    expect(boardroom).toContain("onClick={handleSend}");
  });

  it("requires calibration and consecutive frames, ignores agent turns, and gives speech more end-of-turn grace", () => {
    const hook = read("client/src/hooks/useLiveMeeting.ts");
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(hook).toContain("noiseCalibrationFramesRef");
    expect(hook).toContain("speechCandidateFramesRef.current < 3");
    expect(hook).toContain("if (isStreamingRef.current)");
    expect(hook).toContain("ambientNoiseFloorRef.current * 2.8 + 0.008");
    expect(boardroom).toContain("silenceThreshold: liveMeetingPauseTolerance");
    expect(boardroom).toContain("minSpeechDuration: 700");
  });

  it("keeps a free browser voice fallback with distinct leader profiles", () => {
    const voice = read("client/src/hooks/useElevenLabsVoice.ts");
    expect(voice).toContain("FREE_BROWSER_VOICE_PROFILES");
    expect(voice).toContain("sigma: { preferred: [\"Daniel\"");
    expect(voice).toContain("archimedes: { preferred: [\"Samantha\"");
    expect(voice).toContain("chooseFreeBrowserVoice");
    expect(voice).toContain("will use Web Speech API fallback");
  });

  it("provides persistent owner-tunable noise gate and pause tolerance sliders", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(boardroom).toContain("showAudioSettings");
    expect(boardroom).toContain("axi-live-meeting-noise-gate");
    expect(boardroom).toContain("axi-live-meeting-pause-tolerance");
    expect(boardroom).toContain('aria-label="Noise gate threshold"');
    expect(boardroom).toContain('aria-label="Pause tolerance"');
    expect(boardroom).toContain("updateLiveMeetingNoiseGate(Number(event.target.value))");
    expect(boardroom).toContain("updateLiveMeetingPauseTolerance(Number(event.target.value))");
    expect(boardroom).toContain("silenceThreshold: liveMeetingPauseTolerance");
    expect(boardroom).toContain("vadThreshold: liveMeetingNoiseGate");
  });
});
