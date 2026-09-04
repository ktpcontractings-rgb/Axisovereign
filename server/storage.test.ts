import { afterEach, describe, expect, it, vi } from "vitest";
import { storageGet, storagePut } from "./storage";

describe("managed storage adapter", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("uses the multipart upload contract without placing the credential in the URL or body", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ url: "/manus-storage/owner/package.md" }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await storagePut("/owner/package.md", Buffer.from("internal package"), "text/markdown");
    const [requestUrl, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];

    expect(requestUrl.pathname).toBe("/v1/storage/upload");
    expect(requestUrl.searchParams.get("path")).toBe("owner/package.md");
    expect(requestUrl.toString()).not.toContain(process.env.BUILT_IN_FORGE_API_KEY ?? "not-present");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.headers as Record<string, string>).Authorization).toMatch(/^Bearer /);
    expect(result).toEqual({ key: "owner/package.md", url: "/manus-storage/owner/package.md" });
  });

  it("resolves a stored key through the authenticated download-URL contract", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ url: "https://storage.example.test/presigned/audio.webm" }), { status: 200, headers: { "content-type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await storageGet("/owner/voice/audio.webm");
    const [requestUrl, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];

    expect(requestUrl.pathname).toBe("/v1/storage/downloadUrl");
    expect(requestUrl.searchParams.get("path")).toBe("owner/voice/audio.webm");
    expect(init.method).toBe("GET");
    expect((init.headers as Record<string, string>).Authorization).toMatch(/^Bearer /);
    expect(result).toEqual({ key: "owner/voice/audio.webm", url: "https://storage.example.test/presigned/audio.webm" });
  });
});
