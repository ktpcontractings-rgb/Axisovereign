import { describe, expect, it } from "vitest";
import { PORTABILITY_MANIFEST } from "../shared/portabilityManifest";
import { buildPortabilityExportBundle } from "./portability";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function nonAdminContext(): TrpcContext {
  return { user: { id: 11, openId: "user-11", name: "User", email: null, loginMethod: null, role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() }, req: { protocol: "https", headers: {} } as TrpcContext["req"], res: { clearCookie: () => undefined } as TrpcContext["res"] };
}

describe("Axi Sovereign portability manifest", () => {
  it("is versioned, complete, and contains secret names but no secret values", () => {
    expect(PORTABILITY_MANIFEST.activeTables).toHaveLength(26);
    expect(PORTABILITY_MANIFEST.activeTables).toContain("license_package_work_items");
    expect(PORTABILITY_MANIFEST.migrationTags.at(-1)).toBe("20260902_add_license_package_work_items");
    expect(PORTABILITY_MANIFEST.secretRemapping.valuesIncluded).toBe(false);
    expect(PORTABILITY_MANIFEST.secretRemapping.requiredEnvironmentVariables).toContain("DATABASE_URL");
    const serialized = JSON.stringify(PORTABILITY_MANIFEST);
    expect(serialized).not.toMatch(/mysql:\/\/|postgres(?:ql)?:\/\/|sk-[A-Za-z0-9]|BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/);
    expect(PORTABILITY_MANIFEST.agentConfiguration.activateScreenshotOrTranscriptLeads).toBe(false);
  });

  it("denies portability metadata and snapshots to non-administrators", async () => {
    const caller = appRouter.createCaller(nonAdminContext());
    await expect(caller.portability.manifest()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.portability.snapshot()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.portability.structuredExport()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("exports deterministic manifests for every active family without record bodies, object bytes, secrets, or lead activation", () => {
    const records = { users: [{ id: 1, email: "private@example.test", password: "do-not-export" }], vault_documents: [{ id: 2, storageKey: "vault/example", sha256Hash: "a".repeat(64), fileSize: 10, mimeType: "application/pdf", status: "verified", confidentialBody: "hidden" }] };
    const first = buildPortabilityExportBundle(records);
    const second = buildPortabilityExportBundle(records);
    expect(first.exportDigest).toBe(second.exportDigest);
    expect(first.familyManifests).toHaveLength(PORTABILITY_MANIFEST.activeTables.length);
    expect(first.familyManifests.map(family => family.family)).toEqual(PORTABILITY_MANIFEST.activeTables);
    expect(first.agentConfiguration).toHaveLength(20);
    expect(first.objectBytesIncluded).toBe(false);
    expect(first.secretValuesIncluded).toBe(false);
    expect(first.screenshotOrTranscriptLeadsActivated).toBe(false);
    const serialized = JSON.stringify(first);
    expect(serialized).not.toContain("private@example.test");
    expect(serialized).not.toContain("do-not-export");
    expect(serialized).not.toContain("hidden");
    expect(serialized).toContain("vault/example");
    expect(serialized).toContain("a".repeat(64));
  });
});
