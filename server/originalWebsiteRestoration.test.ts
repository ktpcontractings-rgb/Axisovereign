import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("original Axi Sovereign website restoration", () => {
  it("routes the primary Boardroom to the canonical original interface and retains the recovery room only as a secondary rollback path", () => {
    const app = read("client/src/App.tsx");
    expect(app).toContain('const OriginalBoardroom = lazy(() => import("./pages/Boardroom"));');
    expect(app).toContain('<Route path="/boardroom" component={RestoredOriginalBoardroom} />');
    expect(app).toContain('<Route path="/recovery-boardroom" component={RestoredOriginalBoardroom} />');
  });

  it("preserves the original one-room dialogue, referral, voice, session, archive, and file controls", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(boardroom).toContain("useOriginalBoardroomSSE");
    expect(boardroom).toContain("originalCrossReferral");
    expect(boardroom).toContain("useElevenLabsVoice");
    expect(boardroom).toContain("useVoiceInput");
    expect(boardroom).toContain("FileManager");
    expect(boardroom).toContain("archiveSession");
    expect(boardroom).toContain("newSession");
    expect(boardroom).toContain("transcripts");
  });

  it("exposes narrow compatibility namespaces over the current authenticated services", () => {
    const routers = read("server/routers.ts");
    expect(routers).toContain("agent: agentRouter");
    expect(routers).toContain("session: sessionRouter");
    expect(routers).toContain("files: filesRouter");
    expect(routers).toContain("BOARDROOM_FILE_UPLOADED");
    expect(routers).toContain("reversibleMetadataRemoval: true");
  });

  it("keeps ElevenLabs credentials server-side while restoring the original TTS endpoints", () => {
    const serverRoutes = read("server/ttsRoutes.ts");
    const serverEntry = read("server/_core/index.ts");
    const clientHook = read("client/src/hooks/useElevenLabsVoice.ts");
    expect(serverEntry).toContain("registerTtsRoutes(app)");
    expect(serverRoutes).toContain('app.get("/api/tts/voices"');
    expect(serverRoutes).toContain('app.post("/api/tts/stream"');
    expect(serverRoutes).toContain("sdk.authenticateRequest(req)");
    expect(clientHook).not.toContain("ELEVENLABS_API_KEY");
    expect(clientHook).not.toContain("xi-api-key");
  });
});
