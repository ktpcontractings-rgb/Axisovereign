import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_PHONE_ARTIFACT_BYTES, validPhoneRelativePath } from "./phoneArtifactRelay";
import { phoneRouter } from "./phoneRouter";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const relay = read("./phoneArtifactRelay.ts");
const routes = read("./phoneRoutes.ts");
const android = read("../android-companion/app/src/main/java/com/axisovereign/rocky/MainActivity.java");
const index = read("../android-companion/app/src/main/java/com/axisovereign/rocky/LocalIndex.java");
const tools = read("./agentTools.ts");
const ui = read("../client/src/pages/PhoneFiles.tsx");

describe("Rocky on-demand phone artifact imports", () => {
  it("rejects path traversal, private Android folders, or absolute paths before queueing", () => {
    expect(validPhoneRelativePath("Documents/report.pdf")).toBe("Documents/report.pdf");
    for (const path of ["/etc/passwd", "../secrets", "Docs/../secret", "Docs/./file", "Docs//file", "Android/data/app/file", "Android/obb/x", "C:\\bad\\file", "Docs/\0foo", "a".repeat(513)])
      expect(() => validPhoneRelativePath(path)).toThrow();
  });

  it("queues only one owner-bound request per file and claims a single device upload", () => {
    expect(MAX_PHONE_ARTIFACT_BYTES).toBe(5 * 1024 * 1024);
    expect(relay).toContain('eq(phoneDevices.ownerId, ownerId)');
    expect(relay).toContain('eq(phoneArtifactRequests.deviceId, deviceId)');
    expect(relay).toContain('eq(phoneArtifactRequests.status, "dispatched")');
    expect(relay).toContain('status: "receiving"');
    expect(relay).toContain("bytes.length > MAX_PHONE_ARTIFACT_BYTES");
    expect(relay).toContain("await storagePut(key, bytes");
    expect(relay).toContain('classification: RESTRICTED_NAME.test(name) ? "restricted" : "confidential"');
    expect(relay).toContain('await appendForensicEvent');
    expect(relay).toContain('await appendLedgerEntry');
    expect(relay).not.toContain('indexManagedVaultArchive');
  });

  it("uses paired-device authentication and a binary-only, bounded endpoint", () => {
    expect(routes).toContain('express.raw({ type: "application/octet-stream", limit: "5mb" })');
    expect(routes).toContain('withPhone(req, res, deviceId => receivePhoneArtifact');
    expect(routes).toContain('fail(res, 401, "Phone pairing is invalid or revoked.")');
    expect(phoneRouter._def.record.importArtifact).toBeDefined();
    expect(ui).toContain('importArtifact.mutate({ deviceId: hit.deviceId, relativePath: hit.relativePath })');
  });

  it("the phone checks its own index and canonical path before sending exactly one requested file", () => {
    expect(index).toContain('SELECT path FROM files WHERE path=? LIMIT 1');
    expect(index).toContain('new File(root, relativePath).getCanonicalFile()');
    expect(index).toContain('file.length() > 5L * 1024L * 1024L');
    expect(android).toContain('index.indexedFile(job.getString("relativePath"))');
    expect(android).toContain('conn.setFixedLengthStreamingMode(file.length())');
    expect(android).toContain('if ("artifact".equals(job.optString("kind")))');
    expect(tools).toContain('await importPhoneArtifact(userId, deviceId as number, relativePath)');
    expect(tools).toContain('await reviewOwnedVaultArtifact({ ownerId: userId, sessionId: session.id');
  });
});
