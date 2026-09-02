import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const packagePath = path.join(root, "docs/technical-packages/AXS-OPP-2026-MTIY6O4U_LPBF_PHYSICAL_VALIDATION_STAGING_v0.1.md");
const advancementPath = path.join(root, "docs/package-reviews/AXS-OPP-2026-MTIY6O4U_advancement.json");
const manifestPath = path.join(root, "docs/technical-packages/AXS-OPP-2026-MTIY6O4U_LPBF_PHYSICAL_VALIDATION_STAGING_v0.1_working_manifest.json");
const migrationPath = path.join(root, "drizzle/migrations/20260901_add_license_package_source_opportunity.sql");

describe("AXS-OPP-2026-MTIY6O4U technical package advancement", () => {
  it("binds the package and engineering-draft artifact to the exact candidate without claiming release", () => {
    const packageBytes = readFileSync(packagePath);
    const advancement = JSON.parse(readFileSync(advancementPath, "utf8"));

    expect(advancement.opportunity).toMatchObject({ id: 30001, opportunityNumber: "AXS-OPP-2026-MTIY6O4U", status: "candidate" });
    expect(advancement.package).toMatchObject({ sourceOpportunityId: 30001, packageNumber: "AXS-LIC-2026-MTIZ8JAN", version: "0.1", status: "draft", manifestStatus: "open", agreementStatus: "unreviewed" });
    expect(advancement.artifact).toMatchObject({ role: "test_protocol", releaseStatus: "engineering_draft" });
    expect(advancement.artifact.sha256Hash).toBe(createHash("sha256").update(packageBytes).digest("hex"));
    expect(advancement.technicalApprovalGranted).toBe(false);
    expect(advancement.prototypeReleaseAuthorized).toBe(false);
    expect(advancement.externalDeliveryAuthorized).toBe(false);
    expect(advancement.externalCommunicationPerformed).toBe(false);
    expect(advancement.dynamicRootSubstanceIncluded).toBe(false);
  });

  it("keeps the immutable approved-artifact manifest open and hashes the non-authoritative working manifest deterministically", () => {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const { workingManifestHash, ...basis } = manifest;

    expect(manifest.manifestType).toBe("open_working_manifest_not_release_authorization");
    expect(manifest.approvedPrototypeArtifactCount).toBe(0);
    expect(manifest.freezeBlocker).toMatch(/Counsel-review|approved/i);
    expect(manifest.technicalApprovalGranted).toBe(false);
    expect(manifest.prototypeReleaseAuthorized).toBe(false);
    expect(workingManifestHash).toBe(createHash("sha256").update(JSON.stringify(basis)).digest("hex"));
  });

  it("uses an additive source-link migration and preserves the explicit engineering and legal blockers in the package", () => {
    const migration = readFileSync(migrationPath, "utf8");
    const packageText = readFileSync(packagePath, "utf8");

    expect(migration).toMatch(/ALTER TABLE `license_packages`/);
    expect(migration).toMatch(/ADD COLUMN `sourceOpportunityId`/);
    expect(migration).not.toMatch(/DROP|TRUNCATE|DELETE/i);
    expect(packageText).toContain("not approved, issued, or ready for prototype release");
    expect(packageText).toContain("Dynamic Root geometry");
    expect(packageText).toContain("Unresolved blocker");
    expect(packageText).toContain("External delivery | Not authorized");
    expect(packageText).not.toMatch(/sk_[a-zA-Z0-9]{20,}/);
  });
});
