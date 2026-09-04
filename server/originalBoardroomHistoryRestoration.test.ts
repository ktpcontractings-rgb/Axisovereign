import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("original Boardroom history restoration", () => {
  it("preserves the exact checksum-verified Neon source counts without message bodies in the receipt", () => {
    const receipt = JSON.parse(read("docs/original-restoration/ORIGINAL_BOARDROOM_NEON_IMPORT_RECEIPT_2026-09-03.json")) as {
      sourceCounts: { sessions: number; messages: number; transcripts: number };
      verifiedImportedCounts: { sessions: number; messages: number; transcripts: number };
      sourceSha256: Record<string, string>;
      ownerMapping: { historicalUserId: number; currentOwnerUserId: number };
      activeStatePolicy: string;
      preImportSnapshots: string[];
    };
    expect(receipt.sourceCounts).toEqual({ sessions: 89, messages: 11507, transcripts: 25 });
    expect(receipt.verifiedImportedCounts).toEqual(receipt.sourceCounts);
    expect(Object.values(receipt.sourceSha256)).toHaveLength(3);
    expect(Object.values(receipt.sourceSha256).every(hash => /^[a-f0-9]{64}$/.test(hash))).toBe(true);
    expect(receipt.ownerMapping).toEqual({ historicalUserId: 1, currentOwnerUserId: 1 });
    expect(receipt.activeStatePolicy).toContain("imported sessions are inactive continuity");
    expect(receipt.preImportSnapshots).toHaveLength(3);
    expect(JSON.stringify(receipt)).not.toContain("content");
  });

  it("uses provenance keys and LONGTEXT so reruns are idempotent and oversized original messages are not truncated", () => {
    const schema = read("drizzle/schema.ts");
    const migration = read("drizzle/migrations/20260902_add_original_boardroom_provenance.sql");
    const importer = read("scripts/import-original-neon-boardroom.ts");
    expect(schema).toContain('content: longtext("content").notNull()');
    expect(schema).toContain('originalMessageId: int("originalMessageId").unique()');
    expect(schema).toContain('originalSessionId: int("originalSessionId").unique()');
    expect(schema).toContain('originalTranscriptId: int("originalTranscriptId").unique()');
    expect(migration).toContain("MODIFY COLUMN `content` longtext NOT NULL");
    expect(importer).toContain('boardroom_messages: { sha256:');
    expect(importer).toContain('rows: 11507');
    expect(importer).toContain('isActive: false');
    expect(importer).toContain('originalIsActive: record.isActive === "t"');
    expect(importer).toContain("existingMessageIds.has(originalMessageId)");
    expect(importer).toContain("Missing local agent mapping");
  });

  it("keeps authorization-gated historical object pointers out of the browser archive contract", () => {
    const router = read("server/routers.ts");
    const boardroom = read("client/src/pages/Boardroom.tsx");
    expect(router).toContain("storageUrl: transcript.originalTranscriptId ? null : transcript.storageUrl");
    expect(router).toContain('? "authorization_required" as const');
    expect(router).toContain("objectAvailability: transcript.originalTranscriptId");
    expect(boardroom).toContain('objectAvailability: "managed" | "authorization_required" | "unavailable"');
    expect(boardroom).toContain("Original archive object is preserved by hash and metadata.");
  });
});
