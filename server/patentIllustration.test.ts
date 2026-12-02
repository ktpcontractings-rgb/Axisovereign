import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
const h = vi.hoisted(() => ({ getDb: vi.fn(), getUserByOpenId: vi.fn(), getOwnedSession: vi.fn(), createAgentCollaborationHandoff: vi.fn(), render: vi.fn() }));
vi.mock("./db", () => h);
vi.mock("./patentVectorRenderer", () => ({ renderPatentVectorDraft: h.render }));
import { createOwnedPatentDraft, exportOwnedPatentDraft, registerOwnerPatentIllustrator, requirePatentOwnerSession } from "./patentIllustration";
import { AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILE_LOOKUP } from "../shared/axi";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const scene = { figureNumber: 2, title: "Task Lifecycle", revision: "r1" };
const rendered = { scene, sceneSha256: "1".repeat(64), svgSha256: "2".repeat(64), pdfSha256: "3".repeat(64), svg: "<svg/>", pdfBase64: "JVBERg==", preflight: { status: "draft", semanticApproval: false } };
const query = (rows: unknown[]) => {
  const q: any = { from: vi.fn(() => q), where: vi.fn(() => q), limit: vi.fn().mockResolvedValue(rows) };
  return q;
};
let db: any;
beforeEach(() => {
  vi.clearAllMocks();
  h.getUserByOpenId.mockResolvedValue({ id: 1, role: "admin" });
  h.getOwnedSession.mockResolvedValue({ id: 360001, userId: 1, isActive: true });
  h.createAgentCollaborationHandoff.mockResolvedValue(987);
  h.render.mockReturnValue(rendered);
  db = { select: vi.fn(() => query([])), insert: vi.fn(() => ({ values: vi.fn().mockResolvedValue([{ insertId: 56 }]) })) };
  h.getDb.mockResolvedValue(db);
});
describe("owner/session bound patent specialist", () => {
  it("rejects a different owner before any DB registration", async () => {
    await expect(registerOwnerPatentIllustrator(2, 360001, "a".repeat(64))).rejects.toThrow("owner-admin");
    expect(db.insert).not.toHaveBeenCalled();
  });
  it("rejects a non-admin owner", async () => {
    h.getUserByOpenId.mockResolvedValue({ id: 1, role: "user" });
    await expect(requirePatentOwnerSession(1, 360001)).rejects.toThrow("owner-admin");
  });
  it("rejects an absent or inactive owned session", async () => {
    h.getOwnedSession.mockResolvedValue({ isActive: false });
    await expect(requirePatentOwnerSession(1, 360001)).rejects.toThrow("active owner-scoped");
    await expect(requirePatentOwnerSession(1)).rejects.toThrow("active owner-scoped");
  });
  it("rejects incomplete source hashes", async () => {
    await expect(registerOwnerPatentIllustrator(1, 360001, "abc")).rejects.toThrow("SHA-256");
    expect(db.insert).not.toHaveBeenCalled();
  });
  it("does not overwrite a conflicting existing profile", async () => {
    db.select.mockReturnValue(query([{ name: "Someone Else", systemPrompt: "different", status: "active" }]));
    await expect(registerOwnerPatentIllustrator(1, 360001, "a".repeat(64))).rejects.toThrow("overwrite");
    expect(db.insert).not.toHaveBeenCalled();
  });
  it("idempotently reuses an identical active profile without any writes", async () => {
    const p = RECOVERED_AGENT_PROFILE_LOOKUP["patent-illustrator"];
    db.select.mockReturnValue(query([{ id: 56, name: p.name, systemPrompt: `${AXI_SYSTEM_GUARDRAILS}\n\n${p.instruction}`, status: "active" }]));
    expect((await registerOwnerPatentIllustrator(1, 360001, "a".repeat(64))).id).toBe(56);
    expect(db.insert).not.toHaveBeenCalled();
  });
});
describe("private vector-draft pipeline", () => {
  it("rejects drawing execution by other agents", async () => {
    await expect(createOwnedPatentDraft("sigma", 1, 360001, scene)).rejects.toThrow("restricted");
    expect(h.render).not.toHaveBeenCalled();
  });
  it("rejects an inactive or unregistered illustrator", async () => {
    await expect(createOwnedPatentDraft("patent-illustrator", 1, 360001, scene)).rejects.toThrow("not registered");
    expect(h.createAgentCollaborationHandoff).not.toHaveBeenCalled();
  });
  it("stores only typed source and receipts, returning a private handoff", async () => {
    db.select.mockReturnValue(query([{ id: 56 }]));
    const result = await createOwnedPatentDraft("patent-illustrator", 1, 360001, scene);
    expect(result.handoffId).toBe(987);
    const packet = JSON.parse(h.createAgentCollaborationHandoff.mock.calls[0][0].packet);
    expect(packet.scene).toEqual(scene);
    expect(packet).not.toHaveProperty("svg");
    expect(packet).not.toHaveProperty("pdfBase64");
    expect(result.independentMeaningReviewComplete).toBe(false);
  });
  it("rejects a different owner’s export before retrieval", async () => {
    await expect(exportOwnedPatentDraft(2, 360001, 987, "svg")).rejects.toThrow("owner-admin");
    expect(db.select).not.toHaveBeenCalled();
  });
  it("rejects a handoff outside the exact owned query", async () => {
    await expect(exportOwnedPatentDraft(1, 360001, 987, "svg")).rejects.toThrow("not found");
  });
  it("rejects a modified stored packet", async () => {
    db.select.mockReturnValue(query([{ sourceRef: "axi-patent-vector:v1:" + rendered.sceneSha256, packet: "{}", handoffHash: "bad" }]));
    await expect(exportOwnedPatentDraft(1, 360001, 987, "svg")).rejects.toThrow("integrity mismatch");
  });
  it("re-renders and exports a byte-hash-bound private draft", async () => {
    const packet = JSON.stringify({ kind: "patent-vector-draft-v1", scene, sceneSha256: rendered.sceneSha256, svgSha256: rendered.svgSha256, pdfSha256: rendered.pdfSha256 });
    db.select.mockReturnValue(query([{ sourceRef: "axi-patent-vector:v1:" + rendered.sceneSha256, packet, handoffHash: sha(packet) }]));
    const out = await exportOwnedPatentDraft(1, 360001, 987, "svg");
    expect(Buffer.from(out.base64, "base64").toString()).toBe("<svg/>");
    expect(out.sha256).toBe(rendered.svgSha256);
    expect(out).not.toHaveProperty("url");
    expect(out.draftOnly).toBe(true);
  });
  it("rejects a changed renderer output hash", async () => {
    const packet = JSON.stringify({ kind: "patent-vector-draft-v1", scene, sceneSha256: rendered.sceneSha256, svgSha256: "wrong", pdfSha256: rendered.pdfSha256 });
    db.select.mockReturnValue(query([{ sourceRef: "axi-patent-vector:v1:" + rendered.sceneSha256, packet, handoffHash: sha(packet) }]));
    await expect(exportOwnedPatentDraft(1, 360001, 987, "pdf")).rejects.toThrow("does not match");
  });
});

describe("independent discrepancy-log export", () => {
  const draftRow = () => {
    const packet = JSON.stringify({ kind: "patent-vector-draft-v1", scene, sceneSha256: rendered.sceneSha256, svgSha256: rendered.svgSha256, pdfSha256: rendered.pdfSha256 });
    return { sourceRef: "axi-patent-vector:v1:" + rendered.sceneSha256, packet, handoffHash: sha(packet) };
  };
  it("does not fabricate a log when independent review is absent", async () => {
    db.select.mockReturnValueOnce(query([draftRow()])).mockReturnValueOnce(query([]));
    await expect(exportOwnedPatentDraft(1, 360001, 987, "log")).rejects.toThrow("log unavailable");
  });
  it("exports only the exact independently stored written log", async () => {
    const packet = JSON.stringify({ kind: "patent-discrepancy-log-v1", draftHandoffId: 987, sceneSha256: rendered.sceneSha256, writtenLog: "# Exact private audit\n" });
    db.select.mockReturnValueOnce(query([draftRow()])).mockReturnValueOnce(query([{ packet, handoffHash: sha(packet) }]));
    const file = await exportOwnedPatentDraft(1, 360001, 987, "log");
    expect(file.mimeType).toBe("text/markdown");
    expect(Buffer.from(file.base64, "base64").toString()).toBe("# Exact private audit\n");
    expect(file.sha256).toBe(sha("# Exact private audit\n"));
  });
  it("rejects a review for a different draft ID even with an intact packet", async () => {
    const packet = JSON.stringify({ kind: "patent-discrepancy-log-v1", draftHandoffId: 988, sceneSha256: rendered.sceneSha256, writtenLog: "Not this draft" });
    db.select.mockReturnValueOnce(query([draftRow()])).mockReturnValueOnce(query([{ packet, handoffHash: sha(packet) }]));
    await expect(exportOwnedPatentDraft(1, 360001, 987, "log")).rejects.toThrow("exact draft");
  });
});
