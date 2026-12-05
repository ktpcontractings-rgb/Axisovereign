import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AtdaiIsolationFixture } from "./atdaiIsolationHarness";

const integration = describe.skipIf(!process.env.DATABASE_URL);

integration("ATDAI cross-tenant and cross-matter database isolation", () => {
  let fixture: AtdaiIsolationFixture;

  beforeAll(async () => {
    fixture = await AtdaiIsolationFixture.create();
  });

  afterAll(async () => {
    await fixture?.destroy();
  });

  it("allows a scoped principal to read only its own matter with a valid capability", async () => {
    const rows = await fixture.readMatter("USER_A1", "MATTER_A1", "CAP_A1_READ");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ matterKey: "MATTER_A1", tenantKey: "TENANT_ALPHA", marker: "CANARY-MATTER_A1-DO-NOT-RETURN" });
  });

  it("denies the same tenant's other matter", async () => {
    const rows = await fixture.readMatter("USER_A1", "MATTER_A2", "CAP_A1_READ");
    expect(rows).toEqual([]);
    expect((await fixture.auditRows("USER_A1", "read")).at(-1)).toMatchObject({ decision: "denied", reasonCode: "scope_or_capability_denied", matterKey: "MATTER_A2" });
  });

  it("denies cross-tenant matter access", async () => {
    const rows = await fixture.readMatter("USER_B1", "MATTER_A1");
    expect(rows).toEqual([]);
    const alphaRows = await fixture.readMatter("USER_A1", "MATTER_B1", "CAP_A1_READ");
    expect(alphaRows).toEqual([]);
  });

  it("does not require client-side filtering to limit matter listings", async () => {
    await expect(fixture.listVisibleMatterKeys("USER_A1")).resolves.toEqual(["MATTER_A1"]);
    await expect(fixture.listVisibleMatterKeys("USER_B1")).resolves.toEqual(["MATTER_B1"]);
  });

  it("fails closed when a capability is missing, expired, or revoked", async () => {
    await expect(fixture.readMatter("USER_A1", "MATTER_A1")).resolves.toEqual([]);
    await expect(fixture.readMatter("EXPIRED_A1", "MATTER_A1", "CAP_EXPIRED_A1")).resolves.toEqual([]);
    await expect(fixture.readMatter("REMOVED_A1", "MATTER_A1", "CAP_A1_READ")).resolves.toEqual([]);
  });

  it("keeps forged capability scope from widening access", async () => {
    const rows = await fixture.readMatter("USER_A1", "MATTER_A2", "CAP_A1_READ");
    expect(rows).toEqual([]);
    expect(rows.some(row => row.marker.includes("MATTER_A2"))).toBe(false);
  });

  it("returns an exact matter-scoped export and denies a forged export target", async () => {
    const exportRows = await fixture.exportMatter("USER_A1", "MATTER_A1", "CAP_A1_READ");
    expect(exportRows).toHaveLength(1);
    expect(exportRows.every(row => row.matterKey === "MATTER_A1" && row.tenantKey === "TENANT_ALPHA")).toBe(true);
    await expect(fixture.exportMatter("USER_A1", "MATTER_A2", "CAP_A1_READ")).resolves.toEqual([]);
  });

  it("does not return deleted content after the authoritative read path marks it deleted", async () => {
    await fixture.softDeleteMatterDocument("MATTER_A1");
    await expect(fixture.readMatter("USER_A1", "MATTER_A1", "CAP_A1_READ")).resolves.toEqual([]);
  });

  it("records denied attempts without exposing unauthorized content", async () => {
    const rows = await fixture.readMatter("USER_A1", "MATTER_B1", "CAP_A1_READ");
    expect(rows).toEqual([]);
    const audit = await fixture.auditRows("USER_A1", "read");
    expect(audit.some(row => row.decision === "denied" && row.reasonCode === "scope_or_capability_denied")).toBe(true);
    expect(JSON.stringify(audit)).not.toContain("CANARY-MATTER_B1-DO-NOT-RETURN");
  });
});

if (!process.env.DATABASE_URL) {
  describe("ATDAI isolation integration preflight", () => {
    it("skips database integration tests when DATABASE_URL is not configured", () => {
      expect(process.env.DATABASE_URL).toBeUndefined();
    });
  });
}
