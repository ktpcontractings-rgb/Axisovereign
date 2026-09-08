/**
 * Voice Input Hook for Axi-Sovereign Boardroom
 *
 * Captures audio from the user's microphone using the MediaRecorder API,
 * uploads to S3 via tRPC, then transcribes via Whisper.
 *
 * Flow:
 *   1. User taps/holds mic button → startRecording()
 *   2. User releases → stopRecording()
 *   3. Audio blob is base64-encoded and sent to voice.uploadAudio
 *   4. S3 URL is sent to voice.transcribe (Whisper)
 *   5. Transcribed text is returned via onTranscription callback
 *
 * Supports both push-to-talk (hold) and toggle (tap) modes.
 */
import { useCallback, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";

export type VoiceInputState = {
  /** Whether the microphone is currently recording */
  isRecording: boolean;
  /** Whether audio is being processed (uploading + transcribing) */
  isProcessing: boolean;
  /** Current recording duration in seconds */
  recordingDuration: number;
  /** Error message if something went wrong */
  error: string | null;
  /** Whether microphone permission has been granted */
  permissionGranted: boolean;
};

export type VoiceInputActions = {
  /** Start recording audio from the microphone */
  startRecording: () => Promise<void>;
  /** Stop recording and begin transcription */
  stopRecording: () => void;
  /** Toggle recording on/off */
  toggleRecording: () => void;
  /** Cancel current recording without transcribing */
  cancelRecording: () => void;
  /** Clear any error state */
  clearError: () => void;
};

interface UseVoiceInputOptions {
  /** Called when transcription is complete with the text */
  onTranscription: (text: string) => void;
  /** Called when transcription starts processing */
  onProcessingStart?: () => void;
  /** Called when processing ends (success or error) */
  onProcessingEnd?: () => void;
  /** Maximum recording duration in seconds (default: 120) */
  maxDuration?: number;
}

export function useVoiceInput(
  options: UseVoiceInputOptions
): [VoiceInputState, VoiceInputActions] {
  const { onTranscription, onProcessingStart, onProcessingEnd, maxDuration = 120 } = options;

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  const uploadAudio = trpc.voice.uploadAudio.useMutation();
  const transcribe = trpc.voice.transcribe.useMutation();

  // Clean up recording resources
  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch { /* already stopped */ }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    setRecordingDuration(0);
  }, []);

  // Process recorded audio: upload to S3 → transcribe via Whisper
  const processAudio = useCallback(
    async (audioBlob: Blob) => {
      setIsProcessing(true);
      onProcessingStart?.();
      setError(null);

      try {
        // Convert blob to base64
        const arrayBuffer = await audioBlob.arrayBuffer();
        const base64 = btoa(
          new Uint8Array(arrayBuffer).reduce(
            (data, byte) => data + String.fromCharCode(byte),
            ""
          )
        );

        // Step 1: Upload to S3
        const { url: audioUrl } = await uploadAudio.mutateAsync({
          audioBase64: base64,
          mimeType: audioBlob.type || "audio/webm",
        });

        // Step 2: Transcribe via Whisper
        const result = await transcribe.mutateAsync({
          audioUrl,
          mimeType: audioBlob.type || "audio/webm",
          language: "en",
        });

        if (result.text && result.text.trim()) {
          onTranscription(result.text.trim());
        } else {
          setError("No speech detected. Please try again.");
        }
      } catch (err: any) {
        console.error("[VoiceInput] Processing error:", err);
        setError(err?.message || "Voice transcription failed. Please try again.");
      } finally {
        setIsProcessing(false);
        onProcessingEnd?.();
      }
    },
    [onTranscription, onProcessingStart, onProcessingEnd, uploadAudio, transcribe]
  );

  // Start recording
  const startRecording = useCallback(async () => {
    setError(null);

    try {
      // Request microphone permission. Some browsers/devices reject advanced constraints
      // even when a microphone exists, so retry with browser-selected defaults.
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

      // Determine best supported format
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: mimeType || "audio/webm",
        });
        // Only process if we have meaningful audio (> 0.5s)
        const duration = (Date.now() - startTimeRef.current) / 1000;
        if (duration > 0.5 && blob.size > 1000) {
          processAudio(blob);
        } else {
          setError("Recording too short. Hold the button longer.");
        }
        cleanup();
      };

      recorder.onerror = () => {
        setError("Recording failed. Please try again.");
        cleanup();
      };

      // Start recording with 250ms chunks
      recorder.start(250);
      startTimeRef.current = Date.now();
      setIsRecording(true);

      // Duration timer
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setRecordingDuration(elapsed);

        // Auto-stop at max duration
        if (elapsed >= maxDuration) {
          stopRecording();
        }
      }, 1000);
    } catch (err: any) {
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        setError("Microphone access denied. Please allow microphone access in your browser settings.");
      } else if (err.name === "NotFoundError") {
        setError("No microphone found. Please connect a microphone and try again.");
      } else {
        setError("Could not access microphone. Please check your browser settings.");
      }
      console.error("[VoiceInput] Microphone error:", err);
    }
  }, [cleanup, maxDuration, processAudio]);

  // Stop recording
  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  // Toggle recording
  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  // Cancel recording
  const cancelRecording = useCallback(() => {
    setIsRecording(false);
    cleanup();
  }, [cleanup]);

  // Clear error
  const clearError = useCallback(() => setError(null), []);

  const state: VoiceInputState = {
    isRecording,
    isProcessing,
    recordingDuration,
    error,
    permissionGranted,
  };

  const actions: VoiceInputActions = {
    startRecording,
    stopRecording,
    toggleRecording,
    cancelRecording,
    clearError,
  };

  return [state, actions];
}
