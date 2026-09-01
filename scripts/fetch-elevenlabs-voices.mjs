import { writeFile } from "node:fs/promises";
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) throw new Error("ELEVENLABS_API_KEY is not configured");
const voices = [];
let nextPageToken;
do {
  const url = new URL("https://api.elevenlabs.io/v2/voices");
  url.searchParams.set("page_size", "100");
  url.searchParams.set("include_total_count", "false");
  if (nextPageToken) url.searchParams.set("next_page_token", nextPageToken);
  const response = await fetch(url, { headers: { "xi-api-key": apiKey }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`ElevenLabs voice catalog request failed (${response.status})`);
  const payload = await response.json();
  for (const voice of payload.voices ?? []) {
    voices.push({
      voiceId: voice.voice_id,
      name: voice.name,
      category: voice.category ?? null,
      description: voice.description ?? null,
      labels: voice.labels ?? {},
      previewUrl: voice.preview_url ?? null,
      isOwner: voice.is_owner ?? null,
      verifiedLanguages: (voice.verified_languages ?? []).map(item => ({ language: item.language, locale: item.locale ?? null, accent: item.accent ?? null })),
    });
  }
  nextPageToken = payload.has_more ? payload.next_page_token : undefined;
} while (nextPageToken);
voices.sort((a, b) => String(a.name).localeCompare(String(b.name)) || String(a.voiceId).localeCompare(String(b.voiceId)));
await writeFile("docs/elevenlabs_voice_catalog.json", JSON.stringify({ retrievedAt: new Date().toISOString(), source: "ElevenLabs GET /v2/voices", count: voices.length, voices }, null, 2));
console.log(`Saved ${voices.length} voice metadata records.`);
