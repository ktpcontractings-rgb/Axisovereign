import { describe, expect, it } from "vitest";

describe("ElevenLabs project credential", () => {
  it("authenticates with the protected server-side key", async () => {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    expect(apiKey, "ELEVENLABS_API_KEY must be injected into the test environment").toBeTruthy();
    const response = await fetch("https://api.elevenlabs.io/v2/voices?page_size=1&include_total_count=false", {
      headers: { "xi-api-key": apiKey! },
      signal: AbortSignal.timeout(15_000),
    });
    expect(response.status).toBe(200);
    const payload = await response.json() as { voices?: unknown[] };
    expect(Array.isArray(payload.voices)).toBe(true);
  }, 20_000);
});
