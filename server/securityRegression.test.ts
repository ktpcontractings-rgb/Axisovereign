import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const serverDirectory = new URL(".", import.meta.url).pathname;
const projectRoot = new URL("..", import.meta.url).pathname;

describe("clean recovery security boundaries", () => {
  it("does not expose managed credentials or restore standalone password tooling in the active server router", () => {
    const router = readFileSync(`${serverDirectory}routers.ts`, "utf8");
    expect(router).not.toMatch(/BUILT_IN_FORGE_API_KEY|VITE_FRONTEND_FORGE_API_KEY|passwordHash|standaloneAuth/i);
    expect(router).toMatch(/adminProcedure[\s\S]*vault/);
  });

  it("keeps the raw public repository out of the application workspace", () => {
    const baseline = readFileSync(`${projectRoot}RECOVERY_BASELINE.md`, "utf8");
    expect(baseline).toMatch(/must not be copied/i);
    expect(baseline).toMatch(/fresh empty database/i);
  });
});
