/**
 * useLiveMeeting — Continuous listening mode for the Sovereign Boardroom
 *
 * Provides a hands-free, always-on voice interaction experience:
 *   1. Mic stays open continuously (no button pressing)
 *   2. Voice Activity Detection (VAD) detects when user starts/stops speaking
 *   3. Auto-transcribes when silence is detected (user stopped talking)
 *   4. Auto-sends transcribed text to the agents
 *   5. Detects interrupt commands ("stop", "hold on") and aborts agent streams
 *   6. Auto-resumes listening after agents finish speaking
 *
 * Uses the Web Audio API's AudioWorklet/AnalyserNode for VAD.
 * Includes automatic retry logic with exponential backoff for transcription failures.
 */
import { useCallback, useRef, useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { isInterruptCommand } from "@shared/interruptDetection";

export type LiveMeetingState = {
  /** Whether live meeting mode is active */
  isActive: boolean;
  /** Whether the mic is currently picking up speech */
  isSpeaking: boolean;
  /** Whether audio is being transcribed */
  isTranscribing: boolean;
  /** Whether agents are currently responding */
  agentsResponding: boolean;
  /** Current audio level (0-1) for visual feedback */
  audioLevel: number;
  /** Error message */
  error: string | null;
  /** User-facing error title and troubleshooting steps */
  errorGuidance: LiveMeetingErrorGuidance | null;
  /** Whether mic permission is granted */
  permissionGranted: boolean;
};

export type LiveMeetingErrorGuidance = {
  title: string;
  message: string;
  tips: string[];
};

export function getLiveMeetingErrorGuidance(errorMessage: string, phase: "retrying" | "final" | "microphone" = "final"): LiveMeetingErrorGuidance {
  const normalized = errorMessage.toLowerCase();
  if (normalized.includes("transcription service request failed") || normalized.includes("transcription_failed") || normalized.includes("401") || normalized.includes("403") || normalized.includes("429")) {
    return { title: phase === "retrying" ? "Transcription service is retrying" : "Transcription service did not accept the recording", message: "The microphone captured audio, but the speech service could not process this request.", tips: ["Check that the speech service account is active and within its usage limit.", "Keep this page open and try one short sentence after the service is available.", "If it continues, share the status code shown in the technical detail with your administrator."] };
  }
  if (normalized.includes("could not be decoded") || normalized.includes("invalid_format") || normalized.includes("unsupported") || normalized.includes("audio")) {
    return { title: phase === "retrying" ? "Preparing the phone recording" : "Phone recording format was not recognized", message: "The recording reached the server, but its audio container could not be decoded.", tips: ["Use the latest Chrome or Safari and reload the Boardroom once.", "Allow microphone access, then speak for at least one second before pausing.", "If possible, use the keyboard microphone as a temporary fallback."] };
  }
  if (normalized.includes("download audio") || normalized.includes("fetch audio") || normalized.includes("upload") || normalized.includes("storage")) {
    return { title: phase === "retrying" ? "Retrieving the recording" : "The recording could not be retrieved", message: "The audio was captured, but the temporary recording could not be handed to transcription.", tips: ["Check the phone connection and try again on a stable network.", "Keep the Boardroom tab open until transcription finishes.", "A short sentence is less likely to exceed the upload limit."] };
  }
  if (phase === "microphone") {
    return { title: "Microphone access needs attention", message: errorMessage, tips: ["Allow microphone access for this site in the browser address-bar settings.", "Check that another app is not using the microphone.", "Reload the page after changing the permission and try Live Meeting again."] };
  }
  if (normalized.includes("timeout") || normalized.includes("network") || normalized.includes("offline") || normalized.includes("500") || normalized.includes("503")) {
    return { title: phase === "retrying" ? "Connection issue — retrying" : "The transcription connection timed out", message: "Live Meeting could not maintain a reliable connection to the transcription service.", tips: ["Check the phone signal or switch between Wi-Fi and mobile data.", "Wait for the retry to finish before speaking again.", "If the service is unavailable, use keyboard dictation and press Send once."] };
  }
  return { title: phase === "retrying" ? "Transcription is retrying" : "Live Meeting could not transcribe this segment", message: "The speech segment was not converted to text, so nothing was sent to the Boardroom.", tips: ["Speak clearly for at least one second and pause briefly.", "Confirm the browser has microphone permission.", "If it repeats, use keyboard dictation and press Send once."] };
}

export type LiveMeetingActions = {
  /** Start live meeting mode — mic stays open */
  start: () => Promise<void>;
  /** Stop live meeting mode — close mic */
  stop: () => void;
  /** Toggle live meeting mode on/off */
  toggle: () => void;
};

export function shouldFinalizeSpeechSegment(input: {
  isSpeaking: boolean;
  silenceDuration: number;
  speechDuration: number;
  silenceThreshold: number;
  minSpeechDuration: number;
}) {
  return input.isSpeaking
    && input.silenceDuration >= input.silenceThreshold
    && input.speechDuration >= input.minSpeechDuration;
}

interface UseLiveMeetingOptions {
  /** Called when transcription is complete — should send to agents */
  onTranscription: (text: string) => void;
  /** Called when an interrupt command is detected — should abort streams */
  onInterrupt: () => void;
  /** Called when transcription starts processing */
  onProcessingStart?: () => void;
  /** Called when processing ends */
  onProcessingEnd?: () => void;
  /** Whether agents are currently streaming responses */
  isStreaming: boolean;
  /** Silence duration in ms before auto-transcribe (default: 1500ms) */
  silenceThreshold?: number;
  /** Minimum speech duration in ms to trigger transcription (default: 700ms) */
  minSpeechDuration?: number;
  /** Audio level threshold for VAD (0-1, default: 0.02) */
  vadThreshold?: number;
}

export function useLiveMeeting(
  options: UseLiveMeetingOptions
): [LiveMeetingState, LiveMeetingActions] {
  const {
    onTranscription,
    onInterrupt,
    onProcessingStart,
    onProcessingEnd,
    isStreaming,
    silenceThreshold = 2200,
    minSpeechDuration = 700,
    vadThreshold = 0.02,
  } = options;

  const [isActive, setIsActive] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [errorGuidance, setErrorGuidance] = useState<LiveMeetingErrorGuidance | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [agentsResponding, setAgentsResponding] = useState(false);

  // Refs for audio pipeline
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const animFrameRef = useRef<number>(0);

  // VAD state refs
  const speechStartRef = useRef<number>(0);
  const silenceStartRef = useRef<number>(0);
  const isSpeakingRef = useRef(false);
  const isActiveRef = useRef(false);
  const isTranscribingRef = useRef(false);
  const pendingAudioRef = useRef<Blob | null>(null);
  const lastSubmittedTranscriptRef = useRef<{ text: string; at: number } | null>(null);
  const ambientNoiseFloorRef = useRef(0);
  const speechPeakRef = useRef(0);
  const noiseCalibrationFramesRef = useRef(0);
  const speechCandidateFramesRef = useRef(0);
  const isStreamingRef = useRef(false);

  // tRPC mutations
  const uploadAudio = trpc.voice.uploadAudio.useMutation();
  const transcribe = trpc.voice.transcribe.useMutation();

  // Keep refs in sync with props
  useEffect(() => {
    isStreamingRef.current = isStreaming;
    setAgentsResponding(isStreaming);
  }, [isStreaming]);

  // --- Process recorded audio: upload → transcribe → callback (with retry) ---
  const processAudio = useCallback(
    async (audioBlob: Blob) => {
      if (isTranscribingRef.current) {
        // Preserve the next completed segment instead of silently dropping it while Whisper is busy.
        pendingAudioRef.current = audioBlob;
        return;
      }
      isTranscribingRef.current = true;
      setIsTranscribing(true);
      onProcessingStart?.();

      const maxRetries = 3;
      let lastError: any = null;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          // Convert blob to base64
          const arrayBuffer = await audioBlob.arrayBuffer();
          const base64 = btoa(
            new Uint8Array(arrayBuffer).reduce(
              (data, byte) => data + String.fromCharCode(byte),
              ""
            )
          );

          // Upload to S3
          const { url: audioUrl } = await uploadAudio.mutateAsync({
            audioBase64: base64,
            mimeType: audioBlob.type || "audio/webm",
          });

          // Transcribe via Whisper with retry
          const result = await transcribe.mutateAsync({
            audioUrl,
            mimeType: audioBlob.type || "audio/webm",
            language: "en",
          });

          if (result.text && result.text.trim()) {
            const text = result.text.trim();

            // Check if this is an interrupt command
            if (isInterruptCommand(text)) {
              onInterrupt();
            }

            // A VAD boundary can be observed twice around MediaRecorder stop. Do not submit the
            // same recognized phrase twice within one short turn, while allowing intentional repeats later.
            const now = Date.now();
            const previous = lastSubmittedTranscriptRef.current;
            if (!previous || previous.text !== text || now - previous.at > 4000) {
              lastSubmittedTranscriptRef.current = { text, at: now };
              onTranscription(text);
            }
          } else {
            setError("No clear speech detected; continuing to listen.");
            setErrorGuidance(getLiveMeetingErrorGuidance("No clear speech detected", "final"));
            setTimeout(() => setError(null), 2500);
          }
          // Success — exit retry loop
          break;
        } catch (err: any) {
          lastError = err;
          console.error(
            `[LiveMeeting] Transcription error (attempt ${attempt}/${maxRetries}):`,
            err
          );

          // Determine error type for user message
          const errorMsg = err?.message || String(err);
          let userMessage = "Voice transcription failed";

          if (
            errorMsg.includes("offline") ||
            errorMsg.includes("Manus") ||
            errorMsg.includes("503") ||
            errorMsg.includes("500")
          ) {
            userMessage = "Manus API offline. Retrying...";
          } else if (errorMsg.includes("timeout")) {
            userMessage = "Transcription timeout. Retrying...";
          } else if (errorMsg.includes("network")) {
            userMessage = "Network error. Retrying...";
          }

          if (attempt < maxRetries) {
            // Exponential backoff: 500ms, 1000ms, 2000ms
            const backoffMs = 500 * Math.pow(2, attempt - 1);
            setError(`${userMessage} (attempt ${attempt}/${maxRetries})`);
            setErrorGuidance(getLiveMeetingErrorGuidance(errorMsg, "retrying"));
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
          } else {
            // Final attempt failed: retain the provider/stage detail so phone testing can distinguish
            // upload, storage retrieval, MIME, and transcription-service failures.
            const detail = errorMsg.replace(/\s+/g, " ").slice(0, 220);
            setError(`${userMessage}: ${detail}. Continuing to listen...`);
            setErrorGuidance(getLiveMeetingErrorGuidance(errorMsg, "final"));
            setTimeout(() => setError(null), 6000);
          }
        }
      }

      isTranscribingRef.current = false;
      setIsTranscribing(false);
      onProcessingEnd?.();

      const queuedAudio = pendingAudioRef.current;
      pendingAudioRef.current = null;
      if (queuedAudio) void processAudio(queuedAudio);
    },
    [onTranscription, onInterrupt, onProcessingStart, onProcessingEnd, uploadAudio, transcribe]
  );

  // --- Start a new recording segment ---
  const startRecordingSegment = useCallback(() => {
    if (!streamRef.current || !isActiveRef.current) return;

    const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
      ? "audio/webm;codecs=opus"
      : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "";

    try {
      const recorder = new MediaRecorder(
        streamRef.current,
        mimeType ? { mimeType } : undefined
      );
      mediaRecorderRef.current = recorder;
      const segmentChunks: Blob[] = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) segmentChunks.push(e.data);
      };

      recorder.onstop = () => {
        if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
        if (segmentChunks.length === 0) return;
        const blob = new Blob(segmentChunks, { type: mimeType || "audio/webm" });
        segmentChunks.length = 0;
        const speechThreshold = Math.max(vadThreshold * 1.25, ambientNoiseFloorRef.current * 2.2 + 0.006);
        // Discard noise-only segments before upload; this is adaptive energy gating, not speaker identification.
        if (blob.size > 1000 && speechPeakRef.current >= speechThreshold) void processAudio(blob);
        speechPeakRef.current = 0;
      };

      recorder.start(250); // Collect in 250ms chunks
    } catch (err) {
      console.error("[LiveMeeting] MediaRecorder error:", err);
    }
  }, [processAudio]);

  // --- Stop current recording segment ---
  const stopRecordingSegment = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        /* already stopped */
      }
    }
    mediaRecorderRef.current = null;
  }, []);

  // --- Voice Activity Detection loop using AnalyserNode ---
  const runVAD = useCallback(() => {
    if (!analyserRef.current || !isActiveRef.current) return;

    const analyser = analyserRef.current;
    const dataArray = new Float32Array(analyser.fftSize);

    const tick = () => {
      if (!isActiveRef.current) return;

      analyser.getFloatTimeDomainData(dataArray);

      // Calculate RMS audio level
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i] * dataArray[i];
      }
      const rms = Math.sqrt(sum / dataArray.length);
      setAudioLevel(Math.min(1, rms * 10)); // Scale for visual feedback

      const now = Date.now();
      // Do not capture agent playback or overlapping turns. The next VAD frame
      // after streaming ends begins a fresh user turn.
      if (isStreamingRef.current) {
        if (isSpeakingRef.current) {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          stopRecordingSegment();
        }
        speechCandidateFramesRef.current = 0;
        silenceStartRef.current = 0;
        animFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      const wasSpeaking = isSpeakingRef.current;
      if (!wasSpeaking) {
        noiseCalibrationFramesRef.current = Math.min(60, noiseCalibrationFramesRef.current + 1);
        ambientNoiseFloorRef.current = Math.min(
          0.05,
          ambientNoiseFloorRef.current === 0
            ? rms
            : ambientNoiseFloorRef.current * 0.97 + rms * 0.03,
        );
      }
      const dynamicThreshold = Math.max(vadThreshold, ambientNoiseFloorRef.current * 2.8 + 0.008);
      if (wasSpeaking) speechPeakRef.current = Math.max(speechPeakRef.current, rms);

      if (rms > dynamicThreshold) {
        speechCandidateFramesRef.current += 1;
        if (!wasSpeaking && (noiseCalibrationFramesRef.current < 12 || speechCandidateFramesRef.current < 3)) {
          animFrameRef.current = requestAnimationFrame(tick);
          return;
        }
        // Speech detected
        if (!wasSpeaking) {
          // Speech just started
          isSpeakingRef.current = true;
          speechPeakRef.current = rms;
          setIsSpeaking(true);
          speechStartRef.current = now;
          silenceStartRef.current = 0;

          // Start recording this speech segment
          startRecordingSegment();
        }
        // Reset silence timer while speaking
        silenceStartRef.current = 0;
      } else {
        speechCandidateFramesRef.current = 0;
        // Silence
        if (wasSpeaking) {
          if (silenceStartRef.current === 0) {
            silenceStartRef.current = now;
          }

          const silenceDuration = now - silenceStartRef.current;
          const speechDuration = now - speechStartRef.current;

          // If silence exceeds threshold and speech was long enough, finalize
          if (shouldFinalizeSpeechSegment({
            isSpeaking: wasSpeaking,
            silenceDuration,
            speechDuration,
            silenceThreshold,
            minSpeechDuration,
          })) {
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            silenceStartRef.current = 0;

            // Stop recording — triggers onstop → processAudio
            stopRecordingSegment();
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    animFrameRef.current = requestAnimationFrame(tick);
  }, [vadThreshold, silenceThreshold, minSpeechDuration, startRecordingSegment, stopRecordingSegment]);

  // --- Cleanup all resources ---
  const cleanup = useCallback(() => {
    isActiveRef.current = false;

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = 0;
    }

    stopRecordingSegment();

    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch {
        /* already closed */
      }
      audioContextRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    analyserRef.current = null;
    pendingAudioRef.current = null;
    lastSubmittedTranscriptRef.current = null;
    ambientNoiseFloorRef.current = 0;
    speechPeakRef.current = 0;
    noiseCalibrationFramesRef.current = 0;
    speechCandidateFramesRef.current = 0;
    setAudioLevel(0);
    setIsSpeaking(false);
    isSpeakingRef.current = false;
  }, [stopRecordingSegment]);

  // --- Start live meeting mode ---
  const start = useCallback(async () => {
    setError(null);
    setErrorGuidance(null);

    try {
      // Request microphone with echo cancellation. Retry with browser-selected defaults
      // when a real device rejects advanced constraints such as sampleRate.
      if (!navigator.mediaDevices?.getUserMedia) {
        throw Object.assign(new Error("Microphone access is unavailable in this browser."), { name: "NotSupportedError" });
      }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: 16000,
          },
        });
      } catch (constraintError: any) {
        if (!["OverconstrainedError", "NotFoundError"].includes(constraintError?.name)) throw constraintError;
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      setPermissionGranted(true);
      streamRef.current = stream;

      // Set up Web Audio API for VAD
      const AudioContextConstructor =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) {
        throw Object.assign(new Error("Live Meeting audio processing is unavailable in this browser."), { name: "NotSupportedError" });
      }
      const audioContext = new AudioContextConstructor();
      audioContextRef.current = audioContext;
      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }

      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.3;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Activate
      isActiveRef.current = true;
      setIsActive(true);

      // Start VAD loop
      runVAD();
    } catch (err: any) {
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setError("Microphone access denied. Please allow microphone access in your browser settings.");
        setErrorGuidance(getLiveMeetingErrorGuidance("Microphone access denied", "microphone"));
      } else if (err.name === "NotFoundError") {
        setError("No microphone found. Please connect a microphone and try again.");
        setErrorGuidance(getLiveMeetingErrorGuidance("No microphone found", "microphone"));
      } else {
        setError("Could not access microphone. Please check your browser settings.");
        setErrorGuidance(getLiveMeetingErrorGuidance(err?.message || "Could not access microphone", "microphone"));
      }
      console.error("[LiveMeeting] Mic error:", err);
    }
  }, [runVAD]);

  // --- Stop live meeting mode ---
  const stop = useCallback(() => {
    cleanup();
    setIsActive(false);
  }, [cleanup]);

  // --- Toggle ---
  const toggle = useCallback(() => {
    if (isActive) {
      stop();
    } else {
      start();
    }
  }, [isActive, start, stop]);

  // --- Cleanup on unmount ---
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  const state: LiveMeetingState = {
    isActive,
    isSpeaking,
    isTranscribing,
    agentsResponding,
    audioLevel,
    error,
    errorGuidance,
    permissionGranted,
  };

  const actions: LiveMeetingActions = {
    start,
    stop,
    toggle,
  };

  return [state, actions];
}
