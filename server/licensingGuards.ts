export type ControlledArtifactRole = "design" | "specification" | "drawing" | "gcode" | "simulation" | "license_agreement" | "test_protocol" | "other";
export type ControlledReleaseStatus = "reference_only" | "engineering_draft" | "approved_for_prototype";

export function artifactEligibilityError(input: { documentStatus: string; artifactRole: ControlledArtifactRole; releaseStatus: ControlledReleaseStatus }): string | null {
  if (input.documentStatus !== "verified") return "Only a verified Vault document can enter a license package.";
  if (input.artifactRole === "gcode" && input.releaseStatus === "approved_for_prototype") return "G-code requires a machine-specific review record and cannot be approved through the generic artifact route.";
  return null;
}

export function prototypePackageEligibilityError(input: { packagePurpose: string; agreementStatus: string; verifiedPrototypeArtifactCount: number }): string | null {
  if (input.packagePurpose !== "prototype_proof") return "Independent prototype engagements require a prototype-proof license package.";
  if (input.agreementStatus !== "counsel_reviewed") return "Independent prototype engagements require a human-recorded counsel-review reference for the package; this application does not determine legal sufficiency.";
  if (input.verifiedPrototypeArtifactCount < 1) return "Independent prototype engagements require at least one currently verified design, specification, or drawing artifact recorded as approved for prototype.";
  return null;
}

export function manifestFreezeEligibilityError(input: { agreementStatus: string; approvedArtifactCount: number; packageStatus: string; expiresAt: Date | null }): string | null {
  const restrictionError = packageRestrictionError(input);
  if (restrictionError) return restrictionError;
  if (input.agreementStatus !== "counsel_reviewed") return "A human-recorded counsel-review reference is required before freezing a package manifest.";
  if (input.approvedArtifactCount < 1) return "At least one currently verified, prototype-ready design, specification, drawing, simulation, or test-protocol artifact is required before freezing a package manifest.";
  return null;
}

export function frozenManifestError(input: { manifestStatus: string; manifestHash: string | null }): string | null {
  if (input.manifestStatus !== "frozen" || !input.manifestHash) return "A frozen immutable package manifest is required before recording controlled delivery, prototype handoff, or returned evidence.";
  return null;
}

export function packageManifestMutationError(manifestStatus: string): string | null {
  if (manifestStatus === "frozen") return "This package manifest is frozen. Create a new superseding package record for additional or changed artifacts.";
  return null;
}

export function packageRestrictionError(input: { packageStatus: string; expiresAt: Date | null }): string | null {
  if (input.packageStatus === "suspended" || input.packageStatus === "revoked" || input.packageStatus === "superseded") return "This package is restricted and cannot receive new controlled-delivery records.";
  if (input.expiresAt && input.expiresAt.getTime() <= Date.now()) return "This package has reached its recorded expiration and cannot receive new controlled-delivery records.";
  return null;
}

export function deliveryRecordEligibilityError(input: { agreementStatus: string; verifiedDeliverableArtifactCount: number; packageStatus: string; expiresAt: Date | null }): string | null {
  const restrictionError = packageRestrictionError(input);
  if (restrictionError) return restrictionError;
  if (input.agreementStatus !== "counsel_reviewed") return "A human-recorded counsel-review reference is required before recording controlled technical-package delivery metadata.";
  if (input.verifiedDeliverableArtifactCount < 1) return "At least one currently verified, prototype-ready design, specification, drawing, simulation, or test-protocol artifact is required before recording controlled delivery metadata.";
  return null;
}
