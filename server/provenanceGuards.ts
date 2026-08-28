export type ReceiptType = "artifact_review" | "cad" | "mesh" | "simulation" | "slicing" | "machine_review" | "physical_test";
export type ResultClassification = "not_applicable" | "simulation" | "physical_test" | "machine_review";

export function provenanceClassificationError(input: { receiptType: ReceiptType; resultClassification: ResultClassification }): string | null {
  if (input.receiptType === "simulation" && input.resultClassification !== "simulation") return "Simulation receipts must be classified as simulation, not as physical-test or machine-review evidence.";
  if (input.receiptType === "physical_test" && input.resultClassification !== "physical_test") return "Physical-test receipts must be classified as physical test and attributed to the independent executor.";
  if (input.receiptType === "machine_review" && input.resultClassification !== "machine_review") return "Machine-review receipts must be classified as machine review; this does not make G-code machine-ready.";
  if (["artifact_review", "cad", "mesh", "slicing"].includes(input.receiptType) && input.resultClassification !== "not_applicable") return "This receipt type cannot be represented as a simulation, physical-test, or machine-review result.";
  return null;
}

export function provenanceDocumentEligibilityError(input: { sourceStatus: string; resultStatus?: string }): string | null {
  if (input.sourceStatus !== "verified") return "Every recorded provenance input must be a verified Vault document.";
  if (input.resultStatus && input.resultStatus !== "verified") return "A returned output may be linked only after its Vault document is verified.";
  return null;
}
