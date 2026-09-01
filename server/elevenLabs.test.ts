import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listElevenLabsVoices, MAX_SPEECH_CHARACTERS, normalizeBoardroomSpeechText, resolveAgentVoice, synthesizeAgentSpeech } from "./elevenLabs";

const originalKey = process.env.ELEVENLABS_API_KEY;
beforeEach(() => { process.env.ELEVENLABS_API_KEY = "test_server_only_key"; });
afterEach(() => { if (originalKey === undefined) delete process.env.ELEVENLABS_API_KEY; else process.env.ELEVENLABS_API_KEY = originalKey; });

describe("ElevenLabs Boardroom voice boundary", () => {
  it("normalizes transcript markup without changing the substantive words", () => {
    const normalized = normalizeBoardroomSpeechText("[restored-roundtable:20260901][sigma] # **Status**\n- Evidence required.");
    expect(normalized).toBe("Status\nEvidence required.");
  });

  it("allows only explicitly mapped Axi agent voices", () => {
    expect(resolveAgentVoice("sigma").voiceName).toContain("SIGMA");
    expect(() => resolveAgentVoice("molecular-engineer")).toThrow(/does not yet have an approved/i);
  });

  it("rejects oversized text before contacting the provider", async () => {
    const fetchSpy = vi.fn();
    await expect(synthesizeAgentSpeech({ agentSlug: "sigma", content: "x".repeat(MAX_SPEECH_CHARACTERS + 1) }, fetchSpy as unknown as typeof fetch)).rejects.toMatchObject({ status: 413 });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends the credential only in the server request and returns audio without the credential", async () => {
    let capturedUrl = "";
    let capturedOptions: RequestInit | undefined;
    const fetchMock = (async (url: string | URL | Request, options?: RequestInit) => {
      capturedUrl = String(url);
      capturedOptions = options;
      return new Response(Uint8Array.from([1, 2, 3]), { status: 200, headers: { "content-type": "audio/mpeg", "character-cost": "12", "request-id": "request-1" } });
    }) as typeof fetch;
    const result = await synthesizeAgentSpeech({ agentSlug: "sigma", content: "**Internal update.**" }, fetchMock);
    expect(capturedUrl).toContain("/v1/text-to-speech/JmoAGDRrwEBQW7QensGJ");
    expect(capturedOptions?.headers).toMatchObject({ "xi-api-key": "test_server_only_key" });
    expect(JSON.stringify(result)).not.toContain("test_server_only_key");
    expect(result.audioBase64).toBe("AQID");
  });

  it("filters the provider catalog to the approved voice IDs", async () => {
    const fetchMock = (async () => new Response(JSON.stringify({ voices: [
      { voice_id: "JmoAGDRrwEBQW7QensGJ", name: "SIGMA - AXI Commander", is_owner: true },
      { voice_id: "unapproved", name: "Unapproved" },
    ] }), { status: 200, headers: { "content-type": "application/json" } })) as typeof fetch;
    const voices = await listElevenLabsVoices(fetchMock);
    expect(voices.map(voice => voice.voiceId)).toEqual(["JmoAGDRrwEBQW7QensGJ"]);
  });
});
