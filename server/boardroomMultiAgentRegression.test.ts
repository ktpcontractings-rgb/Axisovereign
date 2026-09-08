import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("canonical one-room multi-agent behavior", () => {
  it("initializes the active recovered roster instead of silently defaulting to SIGMA", () => {
    const page = read("client/src/pages/Boardroom.tsx");
    expect(page).toContain("initializedRosterRef");
    expect(page).toContain("setSelectedAgents(agentDefinitions.map((agent) => agent.slug))");
    expect(page).not.toContain('const [selectedAgents, setSelectedAgents] = useState<string[]>(["sigma"])');
  });

  it("keeps explicit @mentions higher priority than the room roster", () => {
    const page = read("client/src/pages/Boardroom.tsx");
    expect(page).toContain("const effectiveTargets = mentionedSlugs.length > 0");
    expect(page).toContain("? mentionedSlugs");
  });

  it("does not fabricate Cyrus as an active source-backed profile", () => {
    const source = read("shared/axi.ts");
    expect(source).not.toMatch(/slug:\s*[\"']cyrus[\"']/i);
  });
});
