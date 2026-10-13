import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { APPROVED_AGENT_TOOLS } from "./agentTools";

const tools = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");
const db = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
const boardroom = readFileSync(new URL("./boardroomStream.ts", import.meta.url), "utf8");
const hive = readFileSync(new URL("./hiveWorker.ts", import.meta.url), "utf8");

describe("reciprocal agent to Rocky file-search handoff", () => {
  it("exposes an explicit constrained request distinct from Rocky's private direct-search tools", () => {
    const tool = APPROVED_AGENT_TOOLS.find(entry => entry.function.name === "request_rocky_file_search");
    expect(tool).toBeDefined();
    expect(tool?.function.parameters.required).toEqual(["keyword", "source", "reason"]);
    expect(tool?.function.parameters.additionalProperties).toBe(false);
    expect(JSON.stringify(tool)).toContain('"source":{"type":"string","enum":["vault","phone"]}');
    expect(tools).toContain('agentSlug === "research-retrieval-agent"');
  });
  it("binds requests to the active owner's session and persists a completed or blocked reciprocal handoff", () => {
    expect(tools).toContain("getOwnedSession(sessionId!, userId)");
    expect(tools).toContain('toAgentSlug: "research-retrieval-agent"');
    expect(tools).toContain('fromAgentSlug: "research-retrieval-agent", toAgentSlug: agentSlug');
    expect(tools).toContain("completeRockyFileHandoff(userId, requestId, status)");
    expect(db).toContain('eq(agentCollaborationHandoffs.ownerId, ownerId)');
    expect(tools).toContain('operation: "research.file.handoff.search"');
  });
  it("shares only file locations and does not mistake offline phones or stored hashes for file validation", () => {
    expect(tools).toContain('record.source === "vault_document" || record.source === "archive_entry" || record.source === "historical_agent_memory"');
    expect(tools).toContain('"historical-title-lead-no-file-retrieved"');
    expect(tools).toContain('status = findings.some(hit => hit.source === "vault_document" && hit.availability === "managed") ? "completed" : "blocked"');
    expect(tools).toContain('"metadata-only-no-managed-bytes"');
    expect(tools).toContain('documentId: Number(record.ref.slice("vault:".length))');
    expect(tools).toContain('"historical-or-archive-leads-only-no-managed-file"');
    expect(tools).toContain('reply.status === "answered" ? "completed" : "blocked"');
    expect(boardroom).toContain("request_rocky_file_search");
    expect(boardroom).toContain("Do not ask the Chairman for a filename already known to memory");
    expect(boardroom).toContain("request_rocky_artifact_review");
    expect(hive).toContain("request_rocky_file_search");
    expect(hive).toContain("request_rocky_artifact_review");
  });
});
