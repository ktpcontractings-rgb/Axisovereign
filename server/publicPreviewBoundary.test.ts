import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SOURCE_BACKED_AGENT_PROFILES } from "../shared/axi";

const previewSource = readFileSync(
  resolve(process.cwd(), "client/src/pages/InvestorPreview.tsx"),
  "utf8",
);
const routerSource = readFileSync(
  resolve(process.cwd(), "server/routers.ts"),
  "utf8",
);

describe("public investor preview evidence boundaries", () => {
  it("keeps the public page bounded to the evidence-review method", () => {
    expect(previewSource).toContain("illustrative packet structure");
    expect(previewSource).toContain("It contains no client data");
    expect(previewSource).not.toMatch(/45\s+Active\s+Operational\s+Profiles/i);
    expect(previewSource).not.toMatch(/Active\s+Operational\s+Profiles/i);
    expect(previewSource).not.toMatch(/interact with all\s+\d+\s+agents/i);
    expect(previewSource).not.toContain("SOURCE_BACKED_AGENT_PROFILES");
    expect(SOURCE_BACKED_AGENT_PROFILES).toHaveLength(20);
  });

  it("does not expose internal agent, lattice, or unsupported performance messaging", () => {
    expect(previewSource).not.toMatch(/Post-Quantum (Secure|Security)/i);
    expect(previewSource).not.toMatch(/VERIFIED\s*[·&]\s*IMMUTABLE/i);
    expect(previewSource).not.toMatch(/15,000\s*PSI|qualified gyroid|FEA passed|clinical safety|implantab/i);
    expect(previewSource).not.toMatch(/Boardroom|Hive|agent summon|lattice/i);
    expect(routerSource).toContain("approvedPublicSlugs");
    expect(routerSource).toContain("SOURCE_BACKED_AGENT_PROFILES.map");
  });
});
