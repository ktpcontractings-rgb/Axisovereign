import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("original 42-agent roster restoration", () => {
  it("preserves original Neon identity, hash, source, and timestamp provenance without replacing local primary keys", () => {
    const schema = read("drizzle/schema.ts");
    expect(schema).toContain('originalAgentId: int("originalAgentId")');
    expect(schema).toContain('cryptoHash: varchar("cryptoHash", { length: 64 })');
    expect(schema).toContain('sourceRef: varchar("sourceRef", { length: 512 })');
    expect(schema).toContain('originalCreatedAt: timestamp("originalCreatedAt")');
    expect(schema).toContain('originalUpdatedAt: timestamp("originalUpdatedAt")');
  });

  it("requires the checksum-verified 42-record Neon COPY export and upserts by slug rather than importing historical primary keys", () => {
    const importer = read("scripts/import-original-neon-agents.ts");
    expect(importer).toContain('expectedSourceSha256 = "154718865832602628ba17928ae7e5b3ca417c6cc47f00807f403fe08473fd60"');
    expect(importer).toContain('if (records.length !== 42)');
    expect(importer).toContain('where(eq(agents.slug, record.slug))');
    expect(importer).not.toContain('id: originalAgentId,');
  });

  it("serves only provenance-backed original profiles after the 42-profile restore is present", () => {
    const db = read("server/db.ts");
    expect(db).toContain('restoredOriginalRows.length >= 42');
    expect(db).toContain('where(or(isNotNull(agents.originalAgentId), inArray(agents.slug, syntheticProfiles.map(profile => profile.slug)))');
    expect(db).toContain('orderBy(agents.sortOrder)');
  });

  it("never sends system prompts or internal source references through the authenticated roster endpoint", () => {
    const routers = read("server/routers.ts");
    const start = routers.indexOf("const agentsRouter = router({");
    const end = routers.indexOf("const agentRouter = agentsRouter;", start);
    const agentRoute = routers.slice(start, end);
    expect(agentRoute).toContain("list: protectedProcedure");
    expect(agentRoute).not.toContain("systemPrompt:");
    expect(agentRoute).not.toContain("sourceRef:");
  });

  it("drives the canonical selector and @mentions from authenticated agent metadata rather than client-bundled prompt definitions", () => {
    const boardroom = read("client/src/pages/Boardroom.tsx");
    const mentions = read("shared/originalMentions.ts");
    expect(boardroom).toContain("const agentDefinitions = useMemo<AgentDirectoryEntry[]>");
    expect(boardroom).toContain("extractMentionedSlugs(normalizedText, agentDefinitions)");
    expect(boardroom).toContain("agentDefinitions.map((d) => d.slug)");
    expect(boardroom).not.toContain('from "@shared/originalAgents"');
    expect(mentions).toContain("agentDefinitions: MentionAgentDirectoryEntry[]");
    expect(mentions).not.toContain('from "./originalAgents"');
  });
});
