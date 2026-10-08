import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { phoneHash, sanitizedPhoneHits, validPhoneKeyword } from "./phoneRelay";
import { phoneRouter } from "./phoneRouter";

const source = readFileSync(new URL("./phoneRelay.ts", import.meta.url), "utf8");
const routes = readFileSync(new URL("./phoneRoutes.ts", import.meta.url), "utf8");
const tools = readFileSync(new URL("./agentTools.ts", import.meta.url), "utf8");
const android = readFileSync(new URL("../android-companion/app/src/main/java/com/axisovereign/rocky/MainActivity.java", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../android-companion/app/src/main/AndroidManifest.xml", import.meta.url), "utf8");
const phoneFiles = readFileSync(new URL("../client/src/pages/PhoneFiles.tsx", import.meta.url), "utf8");

describe("Rocky local-only Android phone relay", () => {
  it("requires a bounded specific keyword and only metadata in results", () => {
    expect(validPhoneKeyword(" weld ")).toBe("weld");
    expect(() => validPhoneKeyword("a")).toThrow();
    expect(() => validPhoneKeyword("w".repeat(161))).toThrow();
    expect(sanitizedPhoneHits([{ name: "weld.pdf", relativePath: "Documents/weld.pdf", sizeBytes: 123, modifiedAt: 1 }])).toEqual([
      { name: "weld.pdf", relativePath: "Documents/weld.pdf", sizeBytes: 123, modifiedAt: 1 },
    ]);
    expect(() => sanitizedPhoneHits(Array(21).fill({ name: "file", relativePath: "file", sizeBytes: 1, modifiedAt: 1 }))).toThrow();
    expect(() => sanitizedPhoneHits([{ name: "secret", relativePath: "/x", sizeBytes: 1, modifiedAt: 1, content: "sentinel" }])).not.toThrow();
    expect(sanitizedPhoneHits([{ name: "secret", relativePath: "/x", sizeBytes: 1, modifiedAt: 1, content: "sentinel" }])[0]).not.toHaveProperty("content");
    expect(phoneHash("code")).toMatch(/^[a-f0-9]{64}$/);
  });

  it("keeps the index on the phone and stores only short-lived bounded results", () => {
    expect(source).toContain("phoneHash(code)");
    expect(source).toContain("randomBytes(32).toString(\"base64url\")");
    expect(source).toContain("gt(phoneSearchRequests.expiresAt, now)");
    expect(source).toContain("await db.delete(phoneSearchRequests).where(eq(phoneSearchRequests.id, request.id))");
    expect(source).toContain("ONLINE_WINDOW_MS = 20_000");
    expect(source).not.toContain("storagePut");
    expect(android).toContain("index.rebuild()");
    expect(android).toContain("index.search(job.getString(\"keyword\"))");
    expect(android).not.toContain("uploadFile");
    expect(manifest).toContain("MANAGE_EXTERNAL_STORAGE");
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:usesCleartextTraffic="false"');
  });

  it("rejects unpaired requests and limits phone API body size", () => {
    expect(routes).toContain('express.json({ limit: "20kb" })');
    expect(routes).toContain("authenticatedPhone(header.slice(7))");
    expect(routes).toContain('fail(res, 401, "Phone pairing is invalid or revoked.")');
    expect(tools).toContain('agentSlug !== "research-retrieval-agent"');
    expect(tools).toContain("getOwnedSession(sessionId!, userId)");
    expect(tools).toContain("appendLedgerAccessAudit({ ...auditBase, decision: \"denied\"");
    expect(phoneRouter._def.record.createPairing).toBeDefined();
  });

  it("keeps polling while visible but unfocused in split-screen and stops when hidden", () => {
    expect(android).toContain("@Override protected void onStart()");
    expect(android).toContain("@Override protected void onStop() { active = false; ++pollGeneration;");
    expect(android).not.toContain("@Override protected void onPause() { active = false;");
    expect(android).toContain("if (!active || generation != pollGeneration) return;");
    expect(android).toContain("schedulePoll(3_000, generation)");
    expect(android).toContain("Last successful poll:");
    expect(android).toContain("Website heartbeat failed");
    expect(android).toContain("Local pairing token: ");
    expect(phoneFiles).toContain("Phone connected since that search. Tap Search again for a fresh result.");
    expect(phoneFiles).toContain("devicesBeforePairing.current.has(phone.id)");
    expect(phoneFiles).toContain("new Date(pairing.data.expiresAt)");
    expect(phoneFiles).toContain("Too large for one-file import (5 MB maximum)");
  });
});
