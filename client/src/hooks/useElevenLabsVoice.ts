/**
 * ElevenLabs Voice Synthesis Hook for Axi-Sovereign Boardroom
 *
 * Replaces Web Speech API with ElevenLabs premium TTS for SIGMA, Archimedes, and Dr. Cassandra Voss.
 * Accumulates streaming tokens into sentences, then sends each sentence to
 * the server-side /api/tts/stream endpoint which returns streaming MP3 audio.
 *
 * Uses the Web Audio API for playback with a queue system to ensure
 * sentences play in order without overlap.
 *
 * Maintains the same public API as useVoiceSynthesis so the Boardroom
 * integration is a drop-in replacement.
 */
import { useCallback, useEffect, useRef, useState } from "react";

export type AudioContextResumeTarget = {
  state: AudioContextState;
  resume: () => Promise<void>;
};

/** Resume an audio context without turning a rejected browser unlock into a false success. */
export async function tryResumeAudioContext(
  context: AudioContextResumeTarget | null,
): Promise<boolean> {
  if (!context || context.state === "closed") return false;
  if (context.state !== "suspended") return true;
  try {
    await context.resume();
    return context.state !== "suspended" && context.state !== "closed";
  } catch {
    return false;
  }
}

/* --- Types (same interface as useVoiceSynthesis) ------------------------- */
export interface VoiceSynthesisState {
  globalEnabled: boolean;
  agentEnabled: Record<string, boolean>;
  isSpeaking: boolean;
  currentSpeaker: string | null;
  voicesLoaded: boolean;
  voiceUnlocked: boolean;
}

export interface VoiceSynthesisActions {
  toggleGlobal: () => void;
  setGlobalEnabled: (enabled: boolean) => void;
  toggleAgent: (slug: string) => void;
  feedChunk: (agentSlug: string, chunk: string) => void;
  flushAgent: (agentSlug: string) => void;
  stopAll: () => void;
  getProfile: (slug: string) => { slug?: string; rate: number };
  unlockVoice: () => void;
}

/* --- ElevenLabs-enabled agent slugs ------------------------------------- */
const ELEVENLABS_AGENTS = new Set(["sigma", "archimedes", "cassandra-voss", "dr-elena-vasquez", "adaeze-okonkwo"]);

const FREE_BROWSER_VOICE_PROFILES: Record<string, { preferred: string[]; rate: number; pitch: number }> = {
  sigma: { preferred: ["Daniel", "David", "Alex", "Google UK English Male", "Male"], rate: 0.92, pitch: 0.82 },
  archimedes: { preferred: ["Samantha", "Zira", "Karen", "Google UK English Female", "Female"], rate: 0.95, pitch: 1.08 },
  "cassandra-voss": { preferred: ["Samantha", "Zira", "Karen", "Female"], rate: 0.94, pitch: 1.0 },
  "dr-elena-vasquez": { preferred: ["Victoria", "Moira", "Samantha", "Female"], rate: 0.9, pitch: 0.96 },
  "adaeze-okonkwo": { preferred: ["Samantha", "Tessa", "Zira", "Female"], rate: 0.96, pitch: 1.02 },
};

function chooseFreeBrowserVoice(agentSlug: string, voices: SpeechSynthesisVoice[]) {
  const profile = FREE_BROWSER_VOICE_PROFILES[agentSlug] ?? { preferred: ["Alex", "Google US English"], rate: 1, pitch: 1 };
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith("en"));
  for (const preferred of profile.preferred) {
    const match = english.find((voice) => voice.name.toLowerCase().includes(preferred.toLowerCase()));
    if (match) return { voice: match, rate: profile.rate, pitch: profile.pitch };
  }
  return { voice: english[0] ?? voices[0] ?? null, rate: profile.rate, pitch: profile.pitch };
}

/* --- Sentence Splitter (same as original) ------------------------------- */
function splitSentences(text: string): [string[], string] {
  const sentenceRegex = /[^.!?:]+[.!?:]+(?:\s|$)/g;
  const sentences: string[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = sentenceRegex.exec(text)) !== null) {
    sentences.push(match[0].trim());
    lastIndex = match.index + match[0].length;
  }

  const remaining = text.slice(lastIndex).trim();
  return [sentences, remaining];
}

/* --- Audio Queue Item --------------------------------------------------- */
interface AudioQueueItem {
  agentSlug: string;
  text: string;
}

/* --- Hook --------------------------------------------------------------- */
export function useElevenLabsVoice(): [VoiceSynthesisState, VoiceSynthesisActions] {
  const [globalEnabled, setGlobalEnabled] = useState(true);
  const [agentEnabled, setAgentEnabled] = useState<Record<string, boolean>>({
    sigma: true,
    archimedes: true,
    "cassandra-voss": true,
    "dr-elena-vasquez": true,
    "adaeze-okonkwo": true,
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState<string | null>(null);
  const [voiceUnlocked, setVoiceUnlocked] = useState(false);

  // Refs for non-reactive state
  const audioContextRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<Record<string, string>>({});
  const queueRef = useRef<AudioQueueItem[]>([]);
  const processingRef = useRef(false);
  const globalEnabledRef = useRef(globalEnabled);
  const agentEnabledRef = useRef(agentEnabled);
  const voiceUnlockedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const elevenLabsAvailableRef = useRef<boolean | null>(null);
  const browserVoicesRef = useRef<SpeechSynthesisVoice[]>([]);

  // Keep refs in sync
  useEffect(() => { globalEnabledRef.current = globalEnabled; }, [globalEnabled]);
  useEffect(() => { agentEnabledRef.current = agentEnabled; }, [agentEnabled]);
  useEffect(() => { voiceUnlockedRef.current = voiceUnlocked; }, [voiceUnlocked]);

  // Check if ElevenLabs is available on mount
  useEffect(() => {
    fetch("/api/tts/voices")
      .then((r) => r.json())
      .then((data) => {
        elevenLabsAvailableRef.current = data.available === true;
        if (data.available) {
          console.log("[ElevenLabs] Premium TTS available with voices:", data.profiles);
        } else {
          console.log("[ElevenLabs] Not available, will use Web Speech API fallback");
        }
      })
      .catch(() => {
        elevenLabsAvailableRef.current = false;
      });
  }, []);

  useEffect(() => {
    if (!window.speechSynthesis) return;
    const loadBrowserVoices = () => {
      browserVoicesRef.current = window.speechSynthesis.getVoices();
    };
    loadBrowserVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadBrowserVoices);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", loadBrowserVoices);
  }, []);

  // Get or create AudioContext
  const getAudioContext = useCallback((): AudioContext | null => {
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      return audioContextRef.current;
    }
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      audioContextRef.current = new AudioCtx();
      return audioContextRef.current;
    } catch {
      return null;
    }
  }, []);

  // Fetch and play audio from ElevenLabs TTS endpoint
  const playElevenLabsAudio = useCallback(
    async (text: string, agentSlug: string, signal: AbortSignal): Promise<void> => {
      const ctx = getAudioContext();
      if (!ctx) throw new Error("No AudioContext");

      // Resume AudioContext if suspended (required after user gesture)
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const response = await fetch("/api/tts/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text, agentSlug }),
        signal,
      });

      if (!response.ok) {
        throw new Error(`TTS failed: ${response.status}`);
      }

      // Read the full MP3 response as an ArrayBuffer
      const arrayBuffer = await response.arrayBuffer();
      if (signal.aborted) return;

      // Decode the MP3 audio
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      if (signal.aborted) return;

      // Play the audio
      return new Promise<void>((resolve, reject) => {
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        currentSourceRef.current = source;

        source.onended = () => {
          currentSourceRef.current = null;
          resolve();
        };

        if (signal.aborted) {
          reject(new Error("Aborted"));
          return;
        }

        signal.addEventListener("abort", () => {
          try { source.stop(); } catch { /* already stopped */ }
          currentSourceRef.current = null;
          reject(new Error("Aborted"));
        });

        source.start(0);
      });
    },
    [getAudioContext]
  );

  // Web Speech API fallback for non-ElevenLabs agents
  const playWebSpeechFallback = useCallback(
    (text: string, agentSlug: string): Promise<void> => {
      return new Promise<void>((resolve) => {
        if (!window.speechSynthesis) {
          resolve();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        const selected = chooseFreeBrowserVoice(agentSlug, browserVoicesRef.current);
        if (selected.voice) utterance.voice = selected.voice;
        utterance.rate = selected.rate;
        utterance.pitch = selected.pitch;
        utterance.volume = 1.0;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
      });
    },
    []
  );

  // Process the audio queue
  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    if (!globalEnabledRef.current) return;
    if (!voiceUnlockedRef.current) return;

    processingRef.current = true;

    while (queueRef.current.length > 0) {
      const item = queueRef.current.shift();
      if (!item) break;

      // Check if agent voice is still enabled
      if (agentEnabledRef.current[item.agentSlug] === false) continue;
      if (!globalEnabledRef.current) break;

      setIsSpeaking(true);
      setCurrentSpeaker(item.agentSlug);

      // Mobile browsers are more reliable with browser speech after a normal page
      // gesture. Keep ElevenLabs/WebAudio for desktop and restore the prior mobile path.
      const isMobile = /iPhone|iPad|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent
      );
      const useElevenLabs =
        !isMobile &&
        ELEVENLABS_AGENTS.has(item.agentSlug) &&
        elevenLabsAvailableRef.current === true;

      try {
        const controller = new AbortController();
        abortControllerRef.current = controller;

        if (useElevenLabs) {
          await playElevenLabsAudio(item.text, item.agentSlug, controller.signal);
        } else {
          await playWebSpeechFallback(item.text, item.agentSlug);
        }
      } catch (err: any) {
        if (err?.message !== "Aborted") {
          console.warn(`[Voice] Playback error for ${item.agentSlug}:`, err);
          // Try Web Speech fallback if ElevenLabs failed
          if (useElevenLabs) {
            try {
              await playWebSpeechFallback(item.text, item.agentSlug);
            } catch {
              // Give up on this sentence
            }
          }
        }
      } finally {
        abortControllerRef.current = null;
      }
    }

    processingRef.current = false;
    setIsSpeaking(false);
    setCurrentSpeaker(null);
  }, [playElevenLabsAudio, playWebSpeechFallback]);

  // Unlock voice - MUST be called from user gesture
  const unlockVoice = useCallback(() => {
    if (voiceUnlockedRef.current) return;

    // Create and resume AudioContext (requires user gesture on mobile). Do not
    // mark the queue unlocked until the browser confirms that playback can run.
    const ctx = getAudioContext();

    // Also unlock Web Speech API as fallback
    if (window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
        window.speechSynthesis.resume();
        const silent = new SpeechSynthesisUtterance(".");
        silent.volume = 0.01;
        silent.rate = 10;
        silent.onend = () => {};
        silent.onerror = () => {};
        window.speechSynthesis.speak(silent);
      } catch { /* ignore */ }
    }

    void tryResumeAudioContext(ctx).then((audioReady) => {
      const speechReady = Boolean(window.speechSynthesis);
      const unlocked = audioReady || speechReady;
      voiceUnlockedRef.current = unlocked;
      setVoiceUnlocked(unlocked);

      // Process any queued items after a real playback path is available.
      if (unlocked && queueRef.current.length > 0) processQueue();
    });
  }, [getAudioContext, processQueue]);

  // Auto-unlock on desktop
  useEffect(() => {
    const isMobile = /iPhone|iPad|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
    if (!isMobile) {
      // Desktop: auto-unlock
      const ctx = getAudioContext();
      if (ctx) {
        void tryResumeAudioContext(ctx).then((audioReady) => {
          if (audioReady) {
            voiceUnlockedRef.current = true;
            setVoiceUnlocked(true);
          }
        });
      } else if (window.speechSynthesis) {
        voiceUnlockedRef.current = true;
        setVoiceUnlocked(true);
      }
    }
  }, [getAudioContext]);

  // Feed streaming chunk
  const feedChunk = useCallback(
    (agentSlug: string, chunk: string) => {
      if (!globalEnabledRef.current) return;
      if (agentEnabledRef.current[agentSlug] === false) return;

      const current = bufferRef.current[agentSlug] ?? "";
      const updated = current + chunk;

      const [sentences, remaining] = splitSentences(updated);
      bufferRef.current[agentSlug] = remaining;

      for (const sentence of sentences) {
        if (sentence.length > 2) {
          queueRef.current.push({ agentSlug, text: sentence });
        }
      }

      if (!processingRef.current && sentences.length > 0 && voiceUnlockedRef.current) {
        processQueue();
      }
    },
    [processQueue]
  );

  // Flush remaining buffer
  const flushAgent = useCallback(
    (agentSlug: string) => {
      const remaining = bufferRef.current[agentSlug];
      if (remaining && remaining.trim().length > 2) {
        queueRef.current.push({ agentSlug, text: remaining.trim() });
        if (!processingRef.current && voiceUnlockedRef.current) {
          processQueue();
        }
      }
      bufferRef.current[agentSlug] = "";
    },
    [processQueue]
  );

  // Stop all
  const stopAll = useCallback(() => {
    // Abort current fetch
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    // Stop current audio source
    if (currentSourceRef.current) {
      try { currentSourceRef.current.stop(); } catch { /* already stopped */ }
      currentSourceRef.current = null;
    }
    // Stop Web Speech API
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    // Clear queue and buffers
    queueRef.current = [];
    bufferRef.current = {};
    processingRef.current = false;
    setIsSpeaking(false);
    setCurrentSpeaker(null);
  }, []);

  // Toggle global
  const toggleGlobal = useCallback(() => {
    setGlobalEnabled((prev) => {
      const next = !prev;
      if (next) {
        // Turning on - also unlock if needed
        if (!voiceUnlockedRef.current) {
          unlockVoice();
        }
      } else {
        // Turning off - stop everything
        stopAll();
      }
      return next;
    });
  }, [stopAll, unlockVoice]);

  // Toggle per-agent
  const toggleAgent = useCallback((slug: string) => {
    setAgentEnabled((prev) => ({ ...prev, [slug]: !(prev[slug] ?? true) }));
  }, []);

  // Dummy getProfile for interface compatibility
  const getProfile = useCallback((slug: string) => {
    if (slug === "sigma") return { slug: "sigma", rate: 0.92 };
    if (slug === "archimedes") return { slug: "archimedes", rate: 0.95 };
    return { rate: 1.0 };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (currentSourceRef.current) {
        try { currentSourceRef.current.stop(); } catch { /* */ }
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close();
      }
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const state: VoiceSynthesisState = {
    globalEnabled,
    agentEnabled,
    isSpeaking,
    currentSpeaker,
    voicesLoaded: true, // ElevenLabs doesn't need browser voice loading
    voiceUnlocked,
  };

  const actions: VoiceSynthesisActions = {
    toggleGlobal,
    setGlobalEnabled,
    toggleAgent,
    feedChunk,
    flushAgent,
    stopAll,
    getProfile,
    unlockVoice,
  };

  return [state, actions];
}
