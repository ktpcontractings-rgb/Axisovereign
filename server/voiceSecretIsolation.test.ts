import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
function filesUnder(directory: string): string[] { return readdirSync(directory).flatMap(name => { const full = path.join(directory, name); return statSync(full).isDirectory() ? filesUnder(full) : [full]; }); }
describe("ElevenLabs secret isolation", () => {
  it("never references the server credential from client source", () => {
    const clientRoot = path.resolve(import.meta.dirname, "../client/src");
    const clientSource = filesUnder(clientRoot).filter(file => /\.(ts|tsx|css)$/.test(file)).map(file => readFileSync(file, "utf8")).join("\n");
    expect(clientSource).not.toContain("ELEVENLABS_API_KEY");
    expect(clientSource).not.toMatch(/sk_[A-Za-z0-9_-]{20,}/);
  });
});
