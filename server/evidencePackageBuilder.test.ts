import { describe, expect, it } from "vitest";
import { classifyEvidencePackageGap, classifyEvidencePackageItemRole } from "./db";

describe("evidence package classification", () => {
  it("keeps managed bytes distinct from authorization and unresolved gaps", () => {
    expect(classifyEvidencePackageGap("managed_bytes_available")).toBe("available");
    expect(classifyEvidencePackageGap("authorization_required_metadata")).toBe("authorization_required");
    expect(classifyEvidencePackageGap("metadata_only")).toBe("metadata_only");
    expect(classifyEvidencePackageGap("unresolved_source")).toBe("unresolved");
  });

  it("routes package items to stable evidence roles without making technical claims", () => {
    expect(classifyEvidencePackageItemRole("axi_lattice_coupon_v0_3.stl", "vault_document")).toBe("geometry");
    expect(classifyEvidencePackageItemRole("Ti-6Al-4V material card", "engineering_job_contract")).toBe("material");
    expect(classifyEvidencePackageItemRole("PQC parameter manifest", "vault_document")).toBe("specification");
    expect(classifyEvidencePackageItemRole("Bridge LiDAR RTK defect scan notes", "historical_boardroom_message")).toBe("inspection_evidence");
    expect(classifyEvidencePackageItemRole("unclassified note", "vault_document")).toBe("document");
  });
});
