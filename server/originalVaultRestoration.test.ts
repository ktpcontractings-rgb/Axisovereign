import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const read = (relativePath: string) => fs.readFileSync(path.join(root, relativePath), "utf8");

describe("original Vault metadata restoration", () => {
  it("records the exact checksum-verified nine-row import without filenames, object paths, or nested metadata in the receipt", () => {
    const receipt = JSON.parse(read("docs/original-restoration/ORIGINAL_VAULT_NEON_IMPORT_RECEIPT_2026-09-03.json")) as {
      sourceSha256: string;
      sourceRows: number;
      verifiedImportedRows: number;
      objectAvailability: Record<string, number>;
      preImportSnapshot: string;
      evidenceBoundary: string;
    };
    expect(receipt.sourceSha256).toBe("acd4004b0440263edb651716ec6e85bb393562fb94442d5ff17b183df6d496fc");
    expect(receipt.sourceRows).toBe(9);
    expect(receipt.verifiedImportedRows).toBe(9);
    expect(receipt.objectAvailability).toEqual({ managed: 0, authorization_required: 9, missing: 0 });
    expect(receipt.preImportSnapshot).toBe("vault_documents_pre_original_import_20260903");
    expect(JSON.stringify(receipt)).not.toContain("fileName");
    expect(JSON.stringify(receipt)).not.toContain("storageUrl");
    expect(JSON.stringify(receipt)).not.toContain("storageKey");
    expect(receipt.evidenceBoundary).toContain("not represented as verified or downloadable");
  });

  it("keeps original storage pointers and provenance server-side and blocks false evidence promotion", () => {
    const schema = read("drizzle/schema.ts");
    const router = read("server/routers.ts");
    const fileManager = read("client/src/components/FileManager.tsx");
    const vaultPage = read("client/src/pages/AxiWorkspace.tsx");
    expect(schema).toContain('originalVaultDocumentId: int("originalVaultDocumentId").unique()');
    expect(schema).toContain('objectAvailability: mysqlEnum("objectAvailability"');
    expect(router).toContain('if (document.objectAvailability !== "managed")');
    expect(router).toContain("Historical metadata cannot be verified as an available Vault document");
    expect(router).toContain("former storage authorization");
    expect(router).toContain("const isHistoricalMetadataOnly");
    expect(router).toContain("no download link can be issued");
    expect(router).toContain("The managed Vault object could not be authorized by storage");
    expect(fileManager).toContain("Historical metadata recovered; original object authorization required");
    expect(vaultPage).toContain('document.status === "pending" && document.objectAvailability === "managed"');
  });
});
