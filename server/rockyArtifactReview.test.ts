import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  session: vi.fn(), document: vi.fn(), getDb: vi.fn(), storageGet: vi.fn(), rate: vi.fn(() => true), audit: vi.fn(),
}));
vi.mock("./db", () => ({ getDb: mocks.getDb, getOwnedSession: mocks.session, getOwnedVaultDocument: mocks.document }));
vi.mock("./storage", () => ({ storageGet: mocks.storageGet }));
vi.mock("./ledgerCapabilities", () => ({ consumeLedgerRateLimit: mocks.rate }));

import { boundedArtifactChunk, boundedArtifactPage, extractArtifactText, reviewOwnedVaultArtifact, verifiedArtifactBytes } from "./rockyArtifactReview";

const digest = (buffer: Buffer) => createHash("sha256").update(buffer).digest("hex");
const request = { ownerId: 7, sessionId: 9, agentSlug: "research-retrieval-agent", documentId: 34 };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rate.mockReturnValue(true);
  mocks.getDb.mockResolvedValue({ insert: () => ({ values: mocks.audit }) });
  mocks.audit.mockResolvedValue(undefined);
  mocks.session.mockResolvedValue({ id: 9, userId: 7, isActive: true });
  mocks.document.mockResolvedValue(undefined);
  mocks.storageGet.mockResolvedValue({ url: "https://storage.example.test/object" });
});

describe("Rocky owner-scoped managed artifact retrieval", () => {
  it("validates every actual byte against size and stored digest without accepting a stored hash alone", () => {
    const bytes = Buffer.from("verified current bytes");
    expect(verifiedArtifactBytes(bytes, digest(bytes), bytes.length)).toBe(digest(bytes));
    expect(() => verifiedArtifactBytes(Buffer.from("modified current bytes"), digest(bytes), bytes.length)).toThrow();
    expect(() => verifiedArtifactBytes(bytes, digest(bytes), bytes.length + 1)).toThrow();
    expect(() => boundedArtifactPage(0)).toThrow();
    expect(() => boundedArtifactPage(1001)).toThrow();
    expect(boundedArtifactPage(undefined)).toBe(1);
    expect(boundedArtifactChunk(undefined)).toBe(1);
    expect(() => boundedArtifactChunk(65)).toThrow();
  });

  it("extracts a single PDF page locally with a truthful page count, and rejects out-of-range pages", async () => {
    const pdf = readFileSync(new URL("./fixtures/rocky-synthetic-two-page.pdf", import.meta.url));
    const result = await extractArtifactText(pdf, "final.pdf", "application/pdf", 1);
    expect(result.extractionStatus).toBe("pdf-page-text");
    expect(result.pages).toBeGreaterThan(1);
    expect(result.excerpt?.length).toBeLessThanOrEqual(4000);
    const invalid = await extractArtifactText(pdf, "final.pdf", "application/pdf", 999);
    expect(invalid.extractionStatus).toBe("invalid-page");
    expect(invalid.excerpt).toBeNull();
  }, 20_000);

  it("withholds protected text and never treats a metadata-only object as retrieved bytes", async () => {
    const protectedText = Buffer.from("Internal Dynamic Root source code and processing");
    const extracted = await extractArtifactText(protectedText, "notes.txt", "text/plain", 1);
    expect(extracted.excerpt?.toLowerCase()).toContain("withheld");
    await expect(reviewOwnedVaultArtifact(request)).rejects.toThrow("No owner-owned managed bytes");
    expect(mocks.storageGet).not.toHaveBeenCalled();
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ decision: "error", reasonCode: "unavailable", retrievedCount: 0 }));
  });

  it("rejects a foreign agent or inactive owner session before requesting any object", async () => {
    await expect(reviewOwnedVaultArtifact({ ...request, agentSlug: "other-agent" })).rejects.toThrow("Rocky retrieval quota");
    expect(mocks.document).not.toHaveBeenCalled();
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ decision: "denied", reasonCode: "denied" }));
    mocks.session.mockResolvedValueOnce({ id: 9, isActive: false });
    await expect(reviewOwnedVaultArtifact(request)).rejects.toThrow();
    expect(mocks.document).not.toHaveBeenCalled();
  });

  it("returns a bounded source excerpt and audited byte hash only for a managed owner-owned document", async () => {
    const bytes = Buffer.from("A sample archived internal note with observed details.\nNext line.");
    mocks.document.mockResolvedValue({ id: 34, fileName: "note.txt", fileType: "text/plain", fileSizeBytes: bytes.length,
      sha256Hash: digest(bytes), storageKey: "owner/34", objectAvailability: "managed", classification: "internal", status: "pending" });
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => new Response(bytes, { status: 200 })) as typeof fetch;
    try {
      const result = await reviewOwnedVaultArtifact(request);
      expect(result.byteIntegrity).toBe("match");
      expect(result.computedSha256).toBe(digest(bytes));
      expect(result.content.excerpt).toContain("archived internal note");
      expect(JSON.stringify(result)).not.toContain("owner/34");
      expect(JSON.stringify(result)).not.toContain("storage.example.test");
      expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ decision: "allowed", retrievedCount: 1 }));
    } finally { global.fetch = originalFetch; }
  });

  it("keeps restricted content withheld even after a real byte-level match", async () => {
    const bytes = Buffer.from("Sensitive source text");
    mocks.document.mockResolvedValue({ id: 34, fileName: "secret.txt", fileType: "text/plain", fileSizeBytes: bytes.length,
      sha256Hash: digest(bytes), storageKey: "owner/34", objectAvailability: "managed", classification: "restricted", status: "pending" });
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => new Response(bytes, { status: 200 })) as typeof fetch;
    try {
      const result = await reviewOwnedVaultArtifact(request);
      expect(result.content).toMatchObject({ extractionStatus: "restricted-content-withheld", excerpt: null });
      expect(JSON.stringify(result)).not.toContain("Sensitive source text");
    } finally { global.fetch = originalFetch; }
  });

  it("returns repeatable text chunks larger than the legacy 900-character search excerpt", async () => {
    const bytes = Buffer.from(`${"A".repeat(3_500)}SECOND-CHUNK-MARKER`);
    mocks.document.mockResolvedValue({ id: 34, fileName: "contract.md", fileType: "text/markdown", fileSizeBytes: bytes.length,
      sha256Hash: digest(bytes), storageKey: "owner/34", objectAvailability: "managed", classification: "internal", status: "pending" });
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => new Response(bytes, { status: 200 })) as typeof fetch;
    try {
      const first = await reviewOwnedVaultArtifact({ ...request, chunk: 1 });
      const second = await reviewOwnedVaultArtifact({ ...request, chunk: 2 });
      expect(first.content.excerpt?.length).toBeGreaterThan(900);
      expect(first.content).toMatchObject({ chunk: 1, chunkCount: 2, excerptTruncated: true });
      expect(second.content.excerpt).toContain("SECOND-CHUNK-MARKER");
      expect(second.content).toMatchObject({ chunk: 2, chunkCount: 2, excerptTruncated: false });
    } finally { global.fetch = originalFetch; }
  });

  it("returns local STL metrics only after verified bytes and fails closed on mismatch or audit failure", async () => {
    const bytes = Buffer.alloc(134);
    bytes.writeUInt32LE(1, 80);
    bytes.writeFloatLE(1, 108);
    bytes.writeFloatLE(1, 124);
    const doc = { id: 34, fileName: "sample.stl", fileType: "model/stl", fileSizeBytes: bytes.length,
      sha256Hash: digest(bytes), storageKey: "owner/34", objectAvailability: "managed", classification: "internal", status: "pending" };
    mocks.document.mockResolvedValue(doc);
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async () => new Response(bytes, { status: 200 })) as typeof fetch;
    try {
      const result = await reviewOwnedVaultArtifact(request);
      expect(result.content).toMatchObject({ extractionStatus: "stl-geometry-identification", geometry: { triangleCount: 1, units: "unknown" } });
      expect(JSON.stringify(result)).not.toContain('"vertices"');
      mocks.document.mockResolvedValueOnce({ ...doc, sha256Hash: "a".repeat(64) });
      await expect(reviewOwnedVaultArtifact(request)).rejects.toThrow("SHA-256 mismatch");
      mocks.audit.mockRejectedValueOnce(new Error("Audit unavailable"));
      await expect(reviewOwnedVaultArtifact(request)).rejects.toThrow("Audit unavailable");
      mocks.document.mockResolvedValueOnce({ ...doc, classification: "restricted" });
      const withheld = await reviewOwnedVaultArtifact(request);
      expect(withheld.content).toMatchObject({ extractionStatus: "restricted-content-withheld", excerpt: null });
      expect(withheld.content).not.toHaveProperty("geometry");
    } finally { global.fetch = originalFetch; }
  });
});
