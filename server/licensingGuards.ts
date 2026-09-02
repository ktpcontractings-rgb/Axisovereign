type AnyRecord = Record<string, unknown>;
const expired = (value: unknown) => value instanceof Date ? value.getTime() <= Date.now() : typeof value === "string" && new Date(value).getTime() <= Date.now();
export function packageRestrictionError(input: AnyRecord) {
  if (["suspended", "revoked", "superseded"].includes(String(input.packageStatus))) return "The license package is restricted and cannot be used for this action.";
  if (expired(input.expiresAt)) return "The license package has expired.";
  return null;
}
export function packageManifestMutationError(status: unknown) { return status === "frozen" ? "The package manifest is frozen; create a superseding package for changes." : null; }
export function frozenManifestError(input: AnyRecord) { return input.manifestStatus === "frozen" && typeof input.manifestHash === "string" && input.manifestHash.length === 64 ? null : "A frozen, hash-identified package manifest is required."; }
export function sourceOpportunityPackageEligibilityError(status: unknown) {
  return ["candidate", "counsel_review", "package_ready"].includes(String(status)) ? null : "The source opportunity must be advanced to candidate review before a technical package is created.";
}
export function artifactEligibilityError(input: AnyRecord) {
  if (input.documentStatus !== "verified") return "Only a verified Vault document may be added to a license package.";
  if (input.artifactRole === "gcode" && input.releaseStatus === "approved_for_prototype") return "G-code requires a machine-specific review before prototype release.";
  return null;
}
export function manifestFreezeEligibilityError(input: AnyRecord) {
  const restricted = packageRestrictionError(input); if (restricted) return restricted;
  if (!["counsel_reviewed", "executed"].includes(String(input.agreementStatus))) return "Counsel-review or executed-agreement metadata is required before freezing a manifest.";
  if (Number(input.approvedArtifactCount) < 1) return "At least one approved, verified artifact is required before freezing a manifest.";
  return null;
}
export function prototypePackageEligibilityError(input: AnyRecord) {
  if (!["prototype_proof", "research", "commercial_license"].includes(String(input.packagePurpose))) return "The package purpose does not authorize an independent prototype engagement.";
  if (!["counsel_reviewed", "executed"].includes(String(input.agreementStatus))) return "Counsel-review or executed-agreement metadata is required.";
  if (Number(input.verifiedPrototypeArtifactCount) < 1) return "At least one verified prototype artifact is required.";
  return null;
}
export function deliveryRecordEligibilityError(input: AnyRecord) {
  const restricted = packageRestrictionError(input); if (restricted) return restricted;
  if (input.agreementStatus !== "executed") return "Executed-agreement metadata is required before recording delivery.";
  if (Number(input.verifiedDeliverableArtifactCount) < 1) return "At least one verified deliverable artifact is required.";
  return null;
}
