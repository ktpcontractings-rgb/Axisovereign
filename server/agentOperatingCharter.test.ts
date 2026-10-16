import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { AGENT_OPERATING_CHARTER } from "./agentOperatingCharter";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("owner white-paper operating charter", () => {
  it("corrects the historic 25 count without confusing 42 recovered agents with three synthetic profiles", () => {
    expect(AGENT_OPERATING_CHARTER).toContain("25 specialized agents");
    expect(AGENT_OPERATING_CHARTER).toContain("42 active original identities");
    expect(AGENT_OPERATING_CHARTER).toContain("three additional active synthetic profiles");
    expect(AGENT_OPERATING_CHARTER).toContain("five department leaders");
  });

  it("teaches independent autonomous internal work and distinguishes blueprint targets from actual execution", () => {
    expect(AGENT_OPERATING_CHARTER).toContain("Agents operate autonomously for internal R&D decisions");
    expect(AGENT_OPERATING_CHARTER).toContain("initiate referrals and handoffs");
    expect(AGENT_OPERATING_CHARTER).toContain("Some are target architecture, not fully implemented software");
    expect(AGENT_OPERATING_CHARTER).toContain("not proof of its engineering, patent, market, or revenue claims");
    expect(AGENT_OPERATING_CHARTER).toContain("explicit Chairman approval");
  });

  it("injects the internal guidance into every agent, including autonomous worker and silent specialists", () => {
    const boardroom = read("./boardroomStream.ts");
    const worker = read("./hiveWorker.ts");
    const routes = read("./routers.ts");
    expect(boardroom).toContain("agent.systemPrompt,\n    AGENT_OPERATING_CHARTER");
    expect(worker).toContain("agent.systemPrompt,\n    AGENT_OPERATING_CHARTER");
    expect(routes.match(/\$\{AGENT_OPERATING_CHARTER\}/g)).toHaveLength(4);
    expect(boardroom).toContain("persistSpecialistHandoff");
    expect(worker).toContain("saveHandoff");
  });

  it("preserves the original PDF SHA and labels the current addendum rather than rewriting evidence", () => {
    const document = read("../docs/internal-agent-operating-charter.md");
    expect(document).toContain("4b93ebc6cc3e8a74fedcdaf4e34ad5d901811c2352e5b47f5c3010b094712a0f");
    expect(document).toContain("current addendum");
    expect(document).toContain("original restricted PDF remains owner-accessible");
    expect(document).not.toContain("15,000 PSI sustained compressive resistance is verified");
  });
});
