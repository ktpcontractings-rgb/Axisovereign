export type AgentVoiceMapping = {
  agentSlug: string;
  voiceId: string;
  voiceName: string;
  mappingBasis: "elevenlabs-agent-label" | "exact-owned-voice-name";
};

export const ELEVENLABS_AGENT_VOICE_MAPPINGS: readonly AgentVoiceMapping[] = [
  { agentSlug: "sigma", voiceId: "JmoAGDRrwEBQW7QensGJ", voiceName: "SIGMA - AXI Commander", mappingBasis: "elevenlabs-agent-label" },
  { agentSlug: "archimedes", voiceId: "7y9VRogXap2cgSUQhjkl", voiceName: "Archimedes - AXI Validator", mappingBasis: "elevenlabs-agent-label" },
  { agentSlug: "cassandra-voss", voiceId: "MQbmeCfRiLMF4PATt8B8", voiceName: "Cassandra Voss - AXI Strategist", mappingBasis: "elevenlabs-agent-label" },
  { agentSlug: "elena-vasquez", voiceId: "rXvYWwe7OWq4K0QcMtGK", voiceName: "Elena Vasquez - AXI Physicist", mappingBasis: "elevenlabs-agent-label" },
  { agentSlug: "sarah-mitchell", voiceId: "A8VgSUJkaaqHDh5A3XDS", voiceName: "Sarah Mitchell - AXI Solicitor", mappingBasis: "elevenlabs-agent-label" },
  { agentSlug: "lattice-engineer", voiceId: "xIqmr37wVAGATnW8N45R", voiceName: "Lattice Engineer - AXI Structural Design", mappingBasis: "exact-owned-voice-name" },
  { agentSlug: "lattice-engineering-agent", voiceId: "xIqmr37wVAGATnW8N45R", voiceName: "Lattice Engineer - AXI Structural Design", mappingBasis: "exact-owned-voice-name" },
] as const;

export const ELEVENLABS_AGENT_VOICE_BY_SLUG = Object.fromEntries(
  ELEVENLABS_AGENT_VOICE_MAPPINGS.map(mapping => [mapping.agentSlug, mapping]),
) as Readonly<Record<string, AgentVoiceMapping>>;
