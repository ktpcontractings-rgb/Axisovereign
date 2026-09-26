import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const anonymousContext = (): TrpcContext => ({ user: null, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] });

describe("Boardroom voice routes", () => {
  it("requires authentication for mappings, catalog, and message synthesis", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.voice.mappings()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.voice.catalog()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.voice.synthesizeMessage({ messageId: 1 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("keeps the upload-to-transcription contract fetchable for server-side Whisper", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const routers = fs.readFileSync(path.join(root, "server/routers.ts"), "utf8");
    const storage = fs.readFileSync(path.join(root, "server/storage.ts"), "utf8");
    const hook = fs.readFileSync(path.join(root, "client/src/hooks/useVoiceInput.ts"), "utf8");
    expect(routers).toContain("const downloadable = await storageGet(stored.key);");
    expect(routers).toContain("return { url: downloadable.url, fileKey: stored.key };");
    expect(routers).toContain("audioUrl: z.string().url()");
    expect(storage).toContain('storageUrl("v1/storage/downloadUrl", normalizedKey)');
    expect(storage).toContain("fetchable download URL");
    expect(hook).toContain("audioUrl,");
    expect(hook).toContain("transcribe.mutateAsync");
  });

  it("surfaces bounded transcription diagnostics without exposing bearer values", () => {
    const root = path.resolve(import.meta.dirname, "..");
    const routers = fs.readFileSync(path.join(root, "server/routers.ts"), "utf8");
    expect(routers).toContain(".replace(/Bearer\\s+[^\\s]+/gi, \"Bearer [redacted]\")");
    expect(routers).toContain(".slice(0, 220)");
    expect(routers).toContain("${result.error} (${result.code})${detail ? `: ${detail}` : \"\"}");
  });
});
