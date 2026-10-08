import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formatTeamWorkRegisterContext } from "./teamWorkRegister";

const stream = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const register = readFileSync(new URL("./teamWorkRegister.ts", import.meta.url), "utf8");
const ledger = readFileSync(new URL("./ledgerCapabilities.ts", import.meta.url), "utf8");
const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");

describe("live internal work register and evidence boundaries", () => {
  it("reports a real queued mission as queued and shows no invented work or validation", () => {
    const text = formatTeamWorkRegisterContext([
      { id: 30001, objective: "Review internal evidence, not engineering performance", state: "queued",
        nextAction: "Find supporting records", blocker: null, runCount: 0, sourceSprintId: null,
        updatedAt: new Date("2026-10-07T14:54:29Z") },
    ], { status: "active", cronExpression: "0 */4 * * *", lastRunAt: new Date("2026-08-31T08:02:32Z"), runCount: 4 }, [
      { id: 3150001, relatedDocumentId: 2820001, createdAt: new Date("2026-10-07T15:36:00Z") },
    ]);
    expect(text).toContain("Work order #30001; state=queued; runs=0; linked sprint=not yet opened");
    expect(text).toContain("Ledger #3150001 -> managed Vault document #2820001");
    expect(text).toContain("do NOT establish the documents' factual claims");
    expect(text).toContain("Operations does not gain direct Ledger access");
  });

  it("redacts a credential embedded in an owner objective before it reaches agent prompts", () => {
    const text = formatTeamWorkRegisterContext([
      { id: 1, objective: "Find sk_12345678901234567890 in owner records", state: "review", nextAction: null,
        blocker: null, runCount: 0, sourceSprintId: null, updatedAt: new Date() },
    ]);
    expect(text).toContain("[CREDENTIAL WITHHELD]");
    expect(text).not.toContain("sk_12345678901234567890");
  });

  it("loads owner-scoped database rows once per Boardroom turn and passes them to specialists and all leaders", () => {
    expect(register).toContain("eq(autonomyMissions.ownerId, ownerId)");
    expect(register).toContain("eq(truthLedgerEntries.createdBy, ownerId)");
    expect(stream).toContain("const [memoryRows, workRegisterContext, recentStatementCount] = await Promise.all([");
    expect(stream).toContain("buildTeamWorkRegisterContext(user.id).catch(");
    expect((stream.match(/baseSystemPrompt\((?:agent|sigma), historicalContext, .*workRegisterContext/g) ?? []).length).toBe(3);
    expect(ledger).not.toMatch(/LEDGER_AGENT_SLUGS = \[[^\]]*elena-vasquez/);
    expect(db).toContain("eq(vaultDocuments.uploadedBy, userId)");
  });
});
