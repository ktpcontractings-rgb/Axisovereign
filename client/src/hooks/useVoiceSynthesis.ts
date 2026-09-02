/**
 * Voice Synthesis Engine for Axi-Sovereign Boardroom
 *
 * Provides distinct voice profiles for SIGMA and Archimedes (and extensible to all agents).
 * Uses the Web Speech API (SpeechSynthesis) for zero-dependency TTS.
 * Queues sentences from streaming tokens and speaks them in real-time.
 *
 * MOBILE FIX: Web Speech API requires a user gesture to unlock audio on mobile
 * browsers (Safari, Chrome). This hook tracks an "unlocked" state and provides
 * an unlock() function that must be called from a user tap/click handler.
 * Once unlocked, subsequent calls from WebSocket callbacks work normally.
 *
 * Architecture is designed for future upgrade to premium TTS (ElevenLabs, etc.)
 * by swapping the speak() implementation while keeping the same public API.
 */
import { useCallback, useEffect, useRef, useState } from "react";

/* --- Voice Profile Types ------------------------------------------------- */
export interface VoiceProfile {
  /** Agent slug for matching */
  slug: string;
  /** Preferred voice name substring (matched against available browser voices) */
  preferredVoiceNames: string[];
  /** Speech rate: 0.1-10, default 1 */
  rate: number;
  /** Pitch: 0-2, default 1 */
  pitch: number;
  /** Volume: 0-1, default 1 */
  volume: number;
  /** Preferred language */
  lang: string;
  /** Whether this agent's voice is enabled by default */
  enabledByDefault: boolean;
}

/* --- Agent Voice Profiles ------------------------------------------------ */
export const AGENT_VOICE_PROFILES: VoiceProfile[] = [
  {
    slug: "sigma",
    // Deep, authoritative - prefer male English voices
    preferredVoiceNames: [
      "Google UK English Male",
      "Daniel",
      "Microsoft David",
      "Alex",
      "Google US English",
      "Male",
    ],
    rate: 0.92,
    pitch: 0.85,
    volume: 1.0,
    lang: "en-US",
    enabledByDefault: true,
  },
  {
    slug: "archimedes",
    // Precise, measured, slightly higher - prefer a distinct voice
    preferredVoiceNames: [
      "Google UK English Female",
      "Samantha",
      "Microsoft Zira",
      "Google US English",
      "Karen",
      "Female",
    ],
    rate: 0.95,
    pitch: 1.1,
    volume: 1.0,
    lang: "en-US",
    enabledByDefault: true,
  },
  {
    slug: "cassandra-voss",
    // Measured, analytical female voice for geopolitical risk analysis
    preferredVoiceNames: [
      "Google UK English Female",
      "Samantha",
      "Microsoft Zira",
      "Karen",
      "Female",
    ],
    rate: 0.94,
    pitch: 0.95,
    volume: 1.0,
    lang: "en-US",
    enabledByDefault: true,
  },
  {
    slug: "dr-elena-vasquez",
    // Precise, scientific female voice for materials forensics
    preferredVoiceNames: [
      "Google UK English Female",
      "Victoria",
      "Microsoft Hazel",
      "Moira",
      "Female",
    ],
    rate: 0.88,
    pitch: 0.90,
    volume: 1.0,
    lang: "en-US",
    enabledByDefault: true,
  },
  {
    slug: "adaeze-okonkwo",
    // Warm, authoritative female voice for human rights advocacy
    preferredVoiceNames: [
      "Samantha",
      "Google US English",
      "Microsoft Zira",
      "Tessa",
      "Female",
    ],
    rate: 0.95,
    pitch: 1.0,
    volume: 1.0,
    lang: "en-US",
    enabledByDefault: true,
  },
];

/** Default profile for agents without a custom voice */
const DEFAULT_VOICE_PROFILE: Omit<VoiceProfile, "slug"> = {
  preferredVoiceNames: ["Google US English", "Samantha", "Alex"],
  rate: 1.0,
  pitch: 1.0,
  volume: 0.9,
  lang: "en-US",
  enabledByDefault: false,
};

/* --- Sentence Splitter --------------------------------------------------- */
/**
 * Splits accumulated text into speakable sentences.
 * Returns [completeSentences[], remainingFragment].
 */
function splitSentences(text: string): [string[], string] {
  // Match sentences ending with . ! ? or : followed by space/end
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

/* --- Voice Matching ------------------------------------------------------ */
function findBestVoice(
  voices: SpeechSynthesisVoice[],
  profile: VoiceProfile | Omit<VoiceProfile, "slug">
): SpeechSynthesisVoice | null {
  // Try each preferred name in order
  for (const preferred of profile.preferredVoiceNames) {
    const found = voices.find(
      (v) =>
        v.name.toLowerCase().includes(preferred.toLowerCase()) &&
        v.lang.startsWith(profile.lang.split("-")[0])
    );
    if (found) return found;
  }

  // Fallback: any voice matching the language
  const langMatch = voices.find((v) => v.lang.startsWith(profile.lang.split("-")[0]));
  if (langMatch) return langMatch;

  // Last resort: first available voice
  return voices[0] ?? null;
}

/* --- Hook: useVoiceSynthesis --------------------------------------------- */
export interface VoiceSynthesisState {
  /** Whether voice output is globally enabled */
  globalEnabled: boolean;
  /** Per-agent voice enabled state */
  agentEnabled: Record<string, boolean>;
  /** Whether any agent is currently speaking */
  isSpeaking: boolean;
  /** The slug of the agent currently speaking */
  currentSpeaker: string | null;
  /** Available browser voices loaded */
  voicesLoaded: boolean;
  /** Whether the audio context has been unlocked by a user gesture (required on mobile) */
  voiceUnlocked: boolean;
}

export interface VoiceSynthesisActions {
  /** Toggle global voice on/off */
  toggleGlobal: () => void;
  /** Set global voice state */
  setGlobalEnabled: (enabled: boolean) => void;
  /** Toggle voice for a specific agent */
  toggleAgent: (slug: string) => void;
  /** Feed streaming text chunk for an agent - will queue sentences automatically */
  feedChunk: (agentSlug: string, chunk: string) => void;
  /** Signal that an agent's stream is complete - flush remaining text */
  flushAgent: (agentSlug: string) => void;
  /** Stop all current speech immediately */
  stopAll: () => void;
  /** Get the voice profile for an agent */
  getProfile: (slug: string) => VoiceProfile | Omit<VoiceProfile, "slug">;
  /** Unlock voice on mobile - MUST be called from a user gesture (click/tap) handler */
  unlockVoice: () => void;
}

export function useVoiceSynthesis(): [VoiceSynthesisState, VoiceSynthesisActions] {
  const [globalEnabled, setGlobalEnabled] = useState(true);
  const [agentEnabled, setAgentEnabled] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const profile of AGENT_VOICE_PROFILES) {
      initial[profile.slug] = profile.enabledByDefault;
    }
    return initial;
  });
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState<string | null>(null);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [voiceUnlocked, setVoiceUnlocked] = useState(false);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const bufferRef = useRef<Record<string, string>>({});
  const queueRef = useRef<{ agentSlug: string; text: string }[]>([]);
  const speakingRef = useRef(false);
  const globalEnabledRef = useRef(globalEnabled);
  const agentEnabledRef = useRef(agentEnabled);
  const voiceUnlockedRef = useRef(false);

  // Keep refs in sync
  useEffect(() => {
    globalEnabledRef.current = globalEnabled;
  }, [globalEnabled]);

  useEffect(() => {
    agentEnabledRef.current = agentEnabled;
  }, [agentEnabled]);

  useEffect(() => {
    voiceUnlockedRef.current = voiceUnlocked;
  }, [voiceUnlocked]);

  // Load voices
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices();
      if (available.length > 0) {
        voicesRef.current = available;
        setVoicesLoaded(true);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  // Auto-detect if we are on desktop (less strict about user gesture)
  // On desktop browsers, try to auto-unlock by speaking a silent utterance on first load
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    // Desktop browsers are generally lenient - try auto-unlock
    const isMobile = /iPhone|iPad|iPod|Android|webOS|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    );
    if (!isMobile) {
      // Desktop: auto-unlock with a silent utterance
      try {
        const silent = new SpeechSynthesisUtterance("");
        silent.volume = 0;
        silent.onend = () => {
          voiceUnlockedRef.current = true;
          setVoiceUnlocked(true);
        };
        silent.onerror = () => {
          // Desktop auto-unlock failed - will need user gesture
        };
        window.speechSynthesis.speak(silent);
      } catch {
        // Ignore - will need user gesture
      }
    }
  }, []);

  // Get profile for an agent
  const getProfile = useCallback(
    (slug: string): VoiceProfile | Omit<VoiceProfile, "slug"> => {
      return AGENT_VOICE_PROFILES.find((p) => p.slug === slug) ?? DEFAULT_VOICE_PROFILE;
    },
    []
  );

  // Process the speech queue
  const processQueue = useCallback(() => {
    if (speakingRef.current) return;
    if (!globalEnabledRef.current) return;
    if (!voiceUnlockedRef.current) return; // Do not try to speak if not unlocked

    const next = queueRef.current.shift();
    if (!next) {
      setIsSpeaking(false);
      setCurrentSpeaker(null);
      return;
    }

    // Check if this agent's voice is enabled
    if (agentEnabledRef.current[next.agentSlug] === false) {
      // Skip this item and process next
      processQueue();
      return;
    }

    const synth = window.speechSynthesis;
    if (!synth) return;

    const profile = getProfile(next.agentSlug);
    const voice = findBestVoice(voicesRef.current, profile);

    const utterance = new SpeechSynthesisUtterance(next.text);
    if (voice) utterance.voice = voice;
    utterance.rate = profile.rate;
    utterance.pitch = profile.pitch;
    utterance.volume = profile.volume;
    utterance.lang = profile.lang;

    speakingRef.current = true;
    setIsSpeaking(true);
    setCurrentSpeaker(next.agentSlug);

    // Chrome bug workaround: Chrome pauses speech after ~15 seconds.
    // Resume periodically to prevent this.
    const chromeResumeInterval = setInterval(() => {
      if (synth.speaking && !synth.paused) {
        synth.pause();
        synth.resume();
      }
    }, 10000);

    utterance.onend = () => {
      clearInterval(chromeResumeInterval);
      speakingRef.current = false;
      processQueue();
    };

    utterance.onerror = () => {
      clearInterval(chromeResumeInterval);
      speakingRef.current = false;
      processQueue();
    };

    synth.speak(utterance);
  }, [getProfile]);

  /**
   * Unlock voice synthesis - MUST be called from a user gesture handler (click/tap).
   * Speaks a silent utterance to unlock the audio context on mobile browsers.
   */
  const unlockVoice = useCallback(() => {
    if (voiceUnlockedRef.current) return; // Already unlocked
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    try {
      const synth = window.speechSynthesis;
      // Cancel any pending speech first
      synth.cancel();

      // Speak a silent utterance - this is the "user gesture" that unlocks audio
      const silent = new SpeechSynthesisUtterance(".");
      silent.volume = 0.01; // Nearly silent but not zero (some browsers ignore volume=0)
      silent.rate = 10; // Fastest possible to minimize delay

      silent.onend = () => {
        voiceUnlockedRef.current = true;
        setVoiceUnlocked(true);
        // If there are queued items, start processing them now
        if (queueRef.current.length > 0 && !speakingRef.current) {
          processQueue();
        }
      };

      silent.onerror = () => {
        // Even on error, mark as attempted - some browsers still unlock
        voiceUnlockedRef.current = true;
        setVoiceUnlocked(true);
      };

      synth.speak(silent);
    } catch {
      // Fallback: mark as unlocked anyway
      voiceUnlockedRef.current = true;
      setVoiceUnlocked(true);
    }
  }, [processQueue]);

  // Feed a streaming chunk for an agent
  const feedChunk = useCallback(
    (agentSlug: string, chunk: string) => {
      if (!globalEnabledRef.current) return;
      if (agentEnabledRef.current[agentSlug] === false) return;

      // Accumulate in buffer
      const current = bufferRef.current[agentSlug] ?? "";
      const updated = current + chunk;

      // Split into complete sentences
      const [sentences, remaining] = splitSentences(updated);
      bufferRef.current[agentSlug] = remaining;

      // Queue complete sentences
      for (const sentence of sentences) {
        if (sentence.length > 2) {
          // Skip very short fragments
          queueRef.current.push({ agentSlug, text: sentence });
        }
      }

      // Start processing if not already speaking and voice is unlocked
      if (!speakingRef.current && sentences.length > 0 && voiceUnlockedRef.current) {
        processQueue();
      }
    },
    [processQueue]
  );

  // Flush remaining buffer for an agent (called when stream ends)
  const flushAgent = useCallback(
    (agentSlug: string) => {
      const remaining = bufferRef.current[agentSlug];
      if (remaining && remaining.trim().length > 2) {
        queueRef.current.push({ agentSlug, text: remaining.trim() });
        if (!speakingRef.current && voiceUnlockedRef.current) {
          processQueue();
        }
      }
      bufferRef.current[agentSlug] = "";
    },
    [processQueue]
  );

  // Stop all speech
  const stopAll = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    queueRef.current = [];
    bufferRef.current = {};
    speakingRef.current = false;
    setIsSpeaking(false);
    setCurrentSpeaker(null);
  }, []);

  // Toggle global - also acts as unlock gesture when turning on
  const toggleGlobal = useCallback(() => {
    setGlobalEnabled((prev) => {
      const next = !prev;
      if (next) {
        // Turning on - unlock voice if not already
        if (!voiceUnlockedRef.current) {
          // This is called from a click handler, so it counts as a user gesture
          try {
            const synth = window.speechSynthesis;
            if (synth) {
              synth.cancel();
              const silent = new SpeechSynthesisUtterance(".");
              silent.volume = 0.01;
              silent.rate = 10;
              silent.onend = () => {
                voiceUnlockedRef.current = true;
                setVoiceUnlocked(true);
              };
              silent.onerror = () => {
                voiceUnlockedRef.current = true;
                setVoiceUnlocked(true);
              };
              synth.speak(silent);
            }
          } catch {
            voiceUnlockedRef.current = true;
            setVoiceUnlocked(true);
          }
        }
      } else {
        // Turning off - stop everything
        if (typeof window !== "undefined" && window.speechSynthesis) {
          window.speechSynthesis.cancel();
        }
        queueRef.current = [];
        bufferRef.current = {};
        speakingRef.current = false;
        setIsSpeaking(false);
        setCurrentSpeaker(null);
      }
      return next;
    });
  }, []);

  // Toggle per-agent
  const toggleAgent = useCallback((slug: string) => {
    setAgentEnabled((prev) => {
      const next = { ...prev, [slug]: !(prev[slug] ?? true) };
      return next;
    });
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const state: VoiceSynthesisState = {
    globalEnabled,
    agentEnabled,
    isSpeaking,
    currentSpeaker,
    voicesLoaded,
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
