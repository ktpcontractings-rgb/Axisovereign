import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildOriginalLatticeKnowledgeContext, isLatticeDomainAgent } from "./originalLatticeKnowledge";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("original agent memory restoration", () => {
  it("preserves the checksum-verified knowledge and learning-source counts without memory bodies in the receipt", () => {
    const receipt = JSON.parse(read("docs/original-restoration/ORIGINAL_AGENT_MEMORY_IMPORT_RECEIPT_2026-09-04.json")) as {
      counts: { knowledge: number; learningSource: number; agentDocument: number; unmappedAgents: number };
      dumpSha256: string;
      runtimeUse: string;
      contentBodiesInReceipt: boolean;
    };
    expect(receipt.counts.knowledge).toBe(81);
    expect(receipt.counts.learningSource).toBe(92);
    expect(receipt.counts.agentDocument).toBe(1107);
    expect(receipt.counts.unmappedAgents).toBe(54);
    expect(receipt.dumpSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(receipt.runtimeUse).toContain("server-side historical continuity only");
    expect(receipt.contentBodiesInReceipt).toBe(false);
    expect(Object.keys(receipt)).not.toContain("knowledgeEntries");
    expect(Object.keys(receipt)).not.toContain("memoryBodies");
  });

  it("keeps historical memory separate from active agent prompts and browser roster metadata", () => {
    const schema = read("drizzle/schema.ts");
    const router = read("server/routers.ts");
    const db = read("server/db.ts");
    const stream = read("server/boardroomStream.ts");
    const importer = read("scripts/import-original-neon-agent-memory.ts");
    expect(schema).toContain('export const historicalAgentMemory = mysqlTable("historical_agent_memory"');
    expect(schema).toContain('content: longtext("content")');
    expect(db).toContain("getHistoricalAgentMemory(ownerId: number, agentIds");
    expect(db).toContain("getSharedHistoricalAgentMemory(ownerId: number, query: string");
    expect(db).toContain("not SIGMA-2 personal memory");
    expect(db).toContain("historicalAgentMemory.ownerId");
    expect(router).toContain("memorySummary: protectedProcedure");
    expect(router).not.toContain("memorySummary: publicProcedure");
    expect(stream).toContain("Historical agent memory is restored continuity evidence");
    expect(stream).toContain("getHistoricalAgentMemory(user.id, selected.map(agent => agent.id), memoryLimit)");
    expect(stream).toContain("getSharedHistoricalAgentMemory(user.id, effectiveContent, 12)");
    expect(stream).toContain("Shared historical team memory for SIGMA-2");
    expect(stream).toContain('agent.slug === "drone-uas-specialist"');
    expect(stream).toContain("const systemPrompt = [");
    expect(stream).toContain("Recovered historical memory:");
    expect(stream).toContain("Canonical original-repository lattice knowledge:");
    expect(stream).toContain("protected trade-secret boundary");
    expect(router).toContain("getHistoricalAgentMemory(ctx.user.id");
    expect(router).toContain("buildHistoricalAgentContext");
    expect(router).toContain("getHistoricalAgentMemory(ctx.user.id, selectedAgents.map(agent => agent.id))");
    expect(importer).toContain('memoryType: "knowledge_entry"');
    expect(importer).toContain('memoryType: "learning_source"');
    expect(importer).toContain('memoryType: "agent_document"');
    expect(importer).toContain("onDuplicateKeyUpdate");
  });

  it("restores source-faithful lattice context without exposing protected material", () => {
    const context = buildOriginalLatticeKnowledgeContext("Ti-6Al-4V gyroid LPBF lattice validation");
    const router = read("server/routers.ts");
    const stream = read("server/boardroomStream.ts");
    const knowledgeModule = read("server/originalLatticeKnowledge.ts");
    expect(context).toContain("TPMS");
    expect(context).toContain("Gyroid");
    expect(context).toContain("Historical/source context only");
    expect(context).not.toContain("Dynamic Root");
    expect(isLatticeDomainAgent({ slug: "lattice-engineering-agent", title: "Lattice Engineering Agent", domains: ["additive manufacturing"] })).toBe(true);
    expect(router).toContain("buildOriginalLatticeKnowledgeContext");
    expect(stream).toContain("buildOriginalLatticeKnowledgeContext");
    expect(knowledgeModule).not.toContain("DYNAMIC_ROUTING");
  });

  it("does not make unmapped historical agent records active runtime profiles", () => {
    const importer = read("scripts/import-original-neon-agent-memory.ts");
    const schema = read("drizzle/schema.ts");
    expect(importer).toContain("const mapHistoricalAgentId = (sourceAgentId: string)");
    expect(importer).toContain("agentNameMap");
    expect(importer).toContain("unmappedAgents");
    expect(schema).toContain('isActive: boolean("isActive").default(true).notNull()');
  });
});
