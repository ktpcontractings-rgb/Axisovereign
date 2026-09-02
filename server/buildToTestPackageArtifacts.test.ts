import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

const root = "docs/technical-packages/AXS-LIC-2026-MTIZ8JAN_OPERATIONS_PACKAGE_v0.2";

describe("AXS-LIC-2026-MTIZ8JAN operational package", () => {
  it("contains the complete controlled workbook and machine-readable evidence templates", async () => {
    const [readme, workbook, artifactManifest, claimMatrix, traveler, testSchema] = await Promise.all([
      readFile(`${root}/README.md`, "utf8"),
      readFile(`${root}/PACKAGE_WORKBOOK.md`, "utf8"),
      readFile(`${root}/ARTIFACT_MANIFEST_TEMPLATE.csv`, "utf8"),
      readFile(`${root}/CLAIM_EVIDENCE_MATRIX.csv`, "utf8"),
      readFile(`${root}/BUILD_TRAVELER_TEMPLATE.csv`, "utf8"),
      readFile(`${root}/PHYSICAL_TEST_DATA_SCHEMA.csv`, "utf8"),
    ]);
    expect(readme).toContain("AXS-BTT-1.0");
    for (let index = 1; index <= 12; index += 1) expect(workbook).toContain(`BTT-${String(index).padStart(2, "0")}`);
    expect(workbook).toContain("15,000 PSI");
    expect(workbook).toContain("22,500 PSI");
    expect(workbook).toMatch(/historical[\s\S]{0,80}Boardroom reference/i);
    expect(workbook).toMatch(/No section may contain Dynamic Root substance/i);
    expect(workbook).not.toMatch(/Siemens (approved|validated|partnered)/i);
    expect(artifactManifest).toContain("sha256");
    expect(claimMatrix).toContain("evidence_class");
    expect(traveler).toContain("actual_value");
    expect(testSchema).toContain("uncertainty");
    expect(createHash("sha256").update(workbook).digest("hex")).toHaveLength(64);
  });
});
