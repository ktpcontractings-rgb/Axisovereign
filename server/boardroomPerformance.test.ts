import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const boardroom = readFileSync(new URL("../client/src/pages/Boardroom.tsx", import.meta.url), "utf8");
const sse = readFileSync(new URL("../client/src/hooks/useOriginalBoardroomSSE.ts", import.meta.url), "utf8");

describe("Boardroom background activity controls", () => {
  it("pauses all periodic Boardroom queries while the page is hidden", () => {
    expect(boardroom).toContain("refetchInterval: isStreaming || !pageVisible ? false : 10000");
    expect(boardroom).toContain("refetchInterval: pageVisible ? 5000 : false");
    expect(boardroom).toContain("refetchIntervalInBackground: false");
  });

  it("does not send presence heartbeats while the page is hidden", () => {
    expect(boardroom).toContain("if (!pageVisible || !sessionId || selectedAgents.length === 0) return;");
    expect(boardroom).toContain('document.addEventListener("visibilitychange"');
  });

  it("pauses SSE health polling but performs a health check after returning", () => {
    expect(sse).toContain('document.visibilityState !== "hidden"');
    expect(sse).toContain("if (visible) void checkHealth();");
    expect(sse).toContain("if (!pageVisible)");
    expect(sse).toContain("setInterval(() => void checkHealth(), 30000)");
  });
});
