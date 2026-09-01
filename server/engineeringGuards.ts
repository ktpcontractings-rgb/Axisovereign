type AnyRecord = Record<string, unknown>;
const requiredReceiptType: Record<string, string> = { stl_generation: "cad", stl_inspection: "artifact_review", mesh_analysis: "mesh", physics_simulation: "simulation", slicing: "slicing", post_processing: "artifact_review", gcode_machine_review: "machine_review" };
const sameNumbers = (a: unknown, b: unknown) => Array.isArray(a) && Array.isArray(b) && [...a].map(Number).sort((x,y)=>x-y).join(",") === [...b].map(Number).sort((x,y)=>x-y).join(",");
export function engineeringJobEligibilityError(input: AnyRecord) {
  if (input.sourceStatus !== "verified") return "The primary engineering source must be verified.";
  if (!Array.isArray(input.inputStatuses) || input.inputStatuses.some(status => status !== "verified")) return "Every engineering input must be a verified Vault document.";
  return null;
}
export function engineeringReceiptAttachmentError(input: AnyRecord) {
  if (input.existingReceiptId) return "The engineering job already has an attached external-tool receipt.";
  if (input.receiptStatus !== "completed") return "Only a completed external-tool receipt may be attached.";
  if (requiredReceiptType[String(input.jobType)] !== String(input.receiptType)) return "The receipt type does not match the engineering job type.";
  if (String(input.expectedToolName) !== String(input.receiptToolName) || String(input.expectedToolVersion) !== String(input.receiptToolVersion)) return "The receipt tool identity does not match the engineering job contract.";
  if (!sameNumbers(input.jobInputVaultDocumentIds, input.receiptInputVaultDocumentIds)) return "The receipt input manifest does not match the engineering job contract.";
  if (!input.receiptResultVaultDocumentId) return "A completed engineering receipt requires a returned-output Vault document.";
  return null;
}
export function engineeringOutputReviewEligibilityError(input: AnyRecord) {
  if (input.receiptStatus !== "completed") return "A completed external-tool receipt is required for output review.";
  if (!input.resultVaultDocumentId) return "The receipt must identify a returned-output Vault document.";
  if (input.outputStatus !== "verified") return "The returned output must be a verified Vault document.";
  return null;
}
export function simulationModelIdentityError(input: AnyRecord) {
  for (const key of ["modelName", "modelVersion", "modelRevision"]) if (typeof input[key] !== "string" || !String(input[key]).trim()) return "Simulation records require explicit model name, version, and revision.";
  return null;
}
export function simulationRecordEligibilityError(input: AnyRecord) {
  if (input.jobType !== "physics_simulation" || ((input.receipt as AnyRecord | undefined)?.receiptType) !== "simulation" || ((input.receipt as AnyRecord | undefined)?.resultClassification) !== "simulation") return "A physics-simulation job and matching simulation receipt are required.";
  if (((input.receipt as AnyRecord | undefined)?.status) !== "completed") return "The simulation receipt must be completed.";
  if (String(input.expectedToolName) !== String(((input.receipt as AnyRecord | undefined)?.toolName)) || String(input.expectedToolVersion) !== String(((input.receipt as AnyRecord | undefined)?.toolVersion))) return "The simulation tool identity does not match the job contract.";
  if ([input.geometryStatus, input.materialStatus, input.outputStatus].some(status => status !== "verified")) return "Geometry, material, and output documents must be verified.";
  if (Number(((input.receipt as AnyRecord | undefined)?.resultVaultDocumentId)) !== Number(input.outputVaultDocumentId)) return "The simulation output does not match the receipt result document.";
  return null;
}
export function machineSpecificGcodeReviewEligibilityError(input: AnyRecord) {
  if (input.jobType !== "gcode_machine_review" || ((input.receipt as AnyRecord | undefined)?.receiptType) !== "machine_review" || ((input.receipt as AnyRecord | undefined)?.resultClassification) !== "machine_review") return "A machine-review job and matching receipt are required.";
  if (((input.receipt as AnyRecord | undefined)?.status) !== "completed") return "The machine-review receipt must be completed.";
  if ([input.gcodeStatus, input.machineProfileStatus, input.outputStatus].some(status => status !== "verified")) return "G-code, machine-profile, and review-output documents must be verified.";
  return null;
}
