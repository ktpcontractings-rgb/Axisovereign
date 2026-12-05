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
  it("uses the source-backed active roster rather than a hard-coded public count", () => {
    expect(previewSource).toContain("SOURCE_BACKED_AGENT_PROFILES");
    expect(previewSource).toContain("previewAgents.length");
    expect(routerSource).toContain("approvedPublicSlugs");
    expect(routerSource).toContain("SOURCE_BACKED_AGENT_PROFILES.map");
    expect(previewSource).not.toMatch(/45\s+Active\s+Operational\s+Profiles/i);
    expect(previewSource).not.toMatch(/Active\s+Operational\s+Profiles/i);
    expect(previewSource).not.toMatch(/interact with all\s+\d+\s+agents/i);
    expect(SOURCE_BACKED_AGENT_PROFILES).toHaveLength(20);
  });

  it("labels preview visualizations and sample records as illustrative or archive-reported", () => {
    expect(previewSource).toContain("ILLUSTRATIVE REFERENCE TERMINAL");
    expect(previewSource).toContain("ARCHIVE-REPORTED REFERENCE VALUES");
    expect(previewSource).toContain("ILLUSTRATIVE ONLY · NOT A LIVE RECORD");
    expect(previewSource).not.toMatch(/Post-Quantum (Secure|Security)/i);
    expect(previewSource).not.toMatch(/VERIFIED\s*[·&]\s*IMMUTABLE/i);
  });
});
