type AnyRecord = Record<string, unknown>;
const allowed: Record<string, string[]> = {
  artifact_review: ["not_applicable"], cad: ["not_applicable"], mesh: ["not_applicable"],
  simulation: ["simulation"], slicing: ["not_applicable"], machine_review: ["machine_review"], physical_test: ["physical_test"],
};
export function provenanceClassificationError(input: AnyRecord) {
  return allowed[String(input.receiptType)]?.includes(String(input.resultClassification)) ? null : "The receipt type and result classification do not match.";
}
export function provenanceDocumentEligibilityError(input: AnyRecord) {
  if (input.sourceStatus !== "verified") return "Every provenance input must be a verified Vault document.";
  if (input.resultStatus !== undefined && input.resultStatus !== "verified") return "A returned output must be a verified Vault document.";
  return null;
}
