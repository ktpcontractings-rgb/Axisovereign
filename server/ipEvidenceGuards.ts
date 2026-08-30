export function ipEvidenceCreationError(input: { recordType: string; vaultDocumentId?: number; vaultStatus?: string }): string | null {
  if (input.vaultDocumentId && input.vaultStatus !== "verified") return "Any linked IP evidence source must be a verified Vault document.";
  if (input.recordType === "supplied_original" && (!input.vaultDocumentId || input.vaultStatus !== "verified")) return "A supplied-original record requires a verified Vault source.";
  return null;
}

export function dynamicRootTradeSecretError(input: { subjectCategory: string; classification?: string; audience?: string }): string | null {
  if (input.subjectCategory !== "dynamic_root") return null;
  if (input.classification && input.classification !== "restricted") return "Dynamic Root evidence must use restricted classification.";
  if (input.audience === "public_statement") return "Dynamic Root substance cannot be authorized for public release by the application.";
  return null;
}

export function ipInitialEvidenceStatus(recordType: string): "recorded" | "review_pending" | "unresolved" {
  if (["supplied_original", "corporate_record", "qualified_review"].includes(recordType)) return "review_pending";
  if (recordType === "other") return "unresolved";
  return "recorded";
}

export function ipQualifiedReviewError(input: { currentStatus: string; reviewerRole: string; reviewReference: string; reviewNote: string }): string | null {
  if (["qualified_review_recorded", "rejected"].includes(input.currentStatus)) return "The qualified-review disposition is immutable; create a new evidence record for a later review.";
  if (input.reviewerRole.trim().length < 3 || input.reviewReference.trim().length < 3 || input.reviewNote.trim().length < 20) return "Qualified review requires reviewer role, reference, and a substantive review note.";
  return null;
}

export function ipReleaseAuthorizationError(input: { evidenceStatus: string; qualifiedReviewReference?: string | null; audienceDetail: string; authorizationReference: string; permittedStatement: string; expiresAt?: Date | null }): string | null {
  if (input.evidenceStatus !== "qualified_review_recorded" || !input.qualifiedReviewReference) return "Limited release authorization requires a recorded qualified review.";
  if (input.audienceDetail.trim().length < 3) return "Exact audience or named-recipient detail is required.";
  if (input.authorizationReference.trim().length < 3) return "A dedicated authorization reference is required.";
  if (input.permittedStatement.trim().length < 20) return "The exact permitted statement or metadata scope is required.";
  if (input.expiresAt && input.expiresAt.getTime() <= Date.now()) return "A release authorization expiration must be in the future.";
  return null;
}
