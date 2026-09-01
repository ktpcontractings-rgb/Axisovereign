import { ELEVENLABS_AGENT_VOICE_BY_SLUG, ELEVENLABS_AGENT_VOICE_MAPPINGS } from "../shared/elevenLabsVoices";

const API_BASE = "https://api.elevenlabs.io";
export const MAX_SPEECH_CHARACTERS = 6_000;

type FetchLike = typeof fetch;
type VoicePayload = {
  voices?: Array<{
    voice_id?: string;
    name?: string;
    category?: string;
    description?: string;
    labels?: Record<string, string>;
    preview_url?: string;
    is_owner?: boolean;
  }>;
};

export class ElevenLabsProviderError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

function requireApiKey() {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new ElevenLabsProviderError(503, "Boardroom voice service is not configured.");
  return apiKey;
}

export function normalizeBoardroomSpeechText(content: string) {
  return content
    .replace(/^\[restored-roundtable:[^\]]+\]\s*/i, "")
    .replace(/^\[[a-z0-9-]+\]\s*/i, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function resolveAgentVoice(agentSlug: string) {
  const mapping = ELEVENLABS_AGENT_VOICE_BY_SLUG[agentSlug];
  if (!mapping) throw new ElevenLabsProviderError(412, "This Boardroom agent does not yet have an approved ElevenLabs voice mapping.");
  return mapping;
}

export async function listElevenLabsVoices(fetchImpl: FetchLike = fetch) {
  const response = await fetchImpl(`${API_BASE}/v2/voices?page_size=100&include_total_count=false`, {
    headers: { "xi-api-key": requireApiKey() },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new ElevenLabsProviderError(response.status, `ElevenLabs voice catalog request failed (${response.status}).`);
  const payload = await response.json() as VoicePayload;
  const allowedIds = new Set(ELEVENLABS_AGENT_VOICE_MAPPINGS.map(mapping => mapping.voiceId));
  return (payload.voices ?? [])
    .filter(voice => typeof voice.voice_id === "string" && allowedIds.has(voice.voice_id))
    .map(voice => ({ voiceId: voice.voice_id!, name: voice.name ?? "Unnamed voice", category: voice.category ?? null, description: voice.description ?? null, labels: voice.labels ?? {}, previewUrl: voice.preview_url ?? null, isOwner: voice.is_owner === true }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export async function synthesizeAgentSpeech(input: { agentSlug: string; content: string }, fetchImpl: FetchLike = fetch) {
  const text = normalizeBoardroomSpeechText(input.content);
  if (!text) throw new ElevenLabsProviderError(400, "The Boardroom message has no speakable text.");
  if (text.length > MAX_SPEECH_CHARACTERS) throw new ElevenLabsProviderError(413, `Boardroom speech is limited to ${MAX_SPEECH_CHARACTERS} characters per request.`);
  const mapping = resolveAgentVoice(input.agentSlug);
  const response = await fetchImpl(`${API_BASE}/v1/text-to-speech/${encodeURIComponent(mapping.voiceId)}?output_format=mp3_22050_32`, {
    method: "POST",
    headers: { "xi-api-key": requireApiKey(), "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const safeDetail = detail.slice(0, 300).replace(/sk_[A-Za-z0-9_-]+/g, "[redacted]");
    throw new ElevenLabsProviderError(response.status, `ElevenLabs speech generation failed (${response.status})${safeDetail ? `: ${safeDetail}` : "."}`);
  }
  const audio = Buffer.from(await response.arrayBuffer());
  return { audioBase64: audio.toString("base64"), contentType: response.headers.get("content-type") ?? "audio/mpeg", voiceName: mapping.voiceName, characterCost: response.headers.get("character-cost"), requestId: response.headers.get("request-id") };
}
