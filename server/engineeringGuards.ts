type SimulationReceipt = {
  receiptType: string;
  resultClassification: string;
  status: string;
  toolName: string;
  toolVersion: string;
  inputVaultDocumentIds: number[];
  resultVaultDocumentId?: number | null;
};

export function engineeringJobEligibilityError(input: { sourceStatus: string; inputStatuses: string[] }): string | null {
  if (input.sourceStatus !== "verified") return "The engineering job source must be a verified Vault document.";
  if (input.inputStatuses.some(status => status !== "verified")) return "Every engineering job input must be a verified Vault document.";
  return null;
}

export function simulationModelIdentityError(input: { modelName: string; modelVersion: string; modelRevision: string }): string | null {
  if (!input.modelName.trim() || !input.modelVersion.trim() || !input.modelRevision.trim()) return "Simulation model name, version, and revision are all required.";
  return null;
}

const expectedReceiptTypeForJob: Record<string, string> = {
  stl_generation: "cad",
  stl_inspection: "mesh",
  mesh_analysis: "mesh",
  physics_simulation: "simulation",
  slicing: "slicing",
  post_processing: "slicing",
  gcode_machine_review: "machine_review",
};

export function engineeringReceiptAttachmentError(input: {
  jobType: string;
  expectedToolName: string;
  expectedToolVersion: string;
  jobInputVaultDocumentIds: number[];
  existingReceiptId?: number | null;
  receiptId: number;
  receiptType: string;
  receiptStatus: string;
  receiptToolName: string;
  receiptToolVersion: string;
  receiptInputVaultDocumentIds: number[];
  receiptResultVaultDocumentId?: number | null;
}): string | null {
  if (input.existingReceiptId && input.existingReceiptId !== input.receiptId) return "An engineering job receipt is immutable; create a new job contract for a different external receipt.";
  if (input.receiptType !== expectedReceiptTypeForJob[input.jobType]) return "The external receipt classification does not match the engineering job type.";
  if (input.receiptStatus !== "completed") return "An engineering job can link only a completed external-tool receipt.";
  if (input.receiptToolName !== input.expectedToolName || input.receiptToolVersion !== input.expectedToolVersion) return "The external receipt tool name and version must match the frozen engineering job contract.";
  const expected = [...input.jobInputVaultDocumentIds].sort((left, right) => left - right);
  const received = Array.from(new Set(input.receiptInputVaultDocumentIds)).sort((left, right) => left - right);
  if (expected.length !== received.length || expected.some((id, index) => id !== received[index])) return "The external receipt input set must exactly match the frozen engineering job input manifest.";
  if (!input.receiptResultVaultDocumentId) return "A completed engineering receipt must link a separately verified returned output artifact.";
  return null;
}

export function engineeringOutputReviewEligibilityError(input: {
  jobType: string;
  jobStatus: string;
  jobReceiptId?: number | null;
  receiptId: number;
  receiptStatus: string;
  receiptResultVaultDocumentId?: number | null;
  outputStatus: string;
  existingReview: boolean;
}): string | null {
  if (!["stl_generation", "stl_inspection", "mesh_analysis", "slicing", "post_processing"].includes(input.jobType)) return "General engineering output review is limited to STL, mesh, slicing, and post-processing job contracts.";
  if (input.jobStatus !== "receipt_recorded" || input.jobReceiptId !== input.receiptId) return "The job must already be immutably linked to this completed external receipt.";
  if (input.receiptStatus !== "completed" || !input.receiptResultVaultDocumentId) return "The linked external receipt must be completed and include a returned output artifact.";
  if (input.outputStatus !== "verified") return "The returned engineering output must remain a verified Vault document.";
  if (input.existingReview) return "An engineering output review is immutable; record any later assessment against a new superseding job contract.";
  return null;
}

export function simulationRecordEligibilityError(input: {
  jobType: string;
  expectedToolName: string;
  expectedToolVersion: string;
  receipt: SimulationReceipt;
  geometryVaultDocumentId: number;
  materialVaultDocumentId: number;
  outputVaultDocumentId: number;
  geometryStatus: string;
  materialStatus: string;
  outputStatus: string;
}): string | null {
  if (input.jobType !== "physics_simulation") return "A simulation record requires a physics-simulation engineering job contract.";
  if (input.receipt.receiptType !== "simulation" || input.receipt.resultClassification !== "simulation") return "The external receipt must be explicitly classified as simulation, never physical test or machine review.";
  if (input.receipt.status !== "completed") return "A simulation record requires a completed external-tool receipt.";
  if (input.receipt.toolName !== input.expectedToolName || input.receipt.toolVersion !== input.expectedToolVersion) return "The external solver name and version must match the frozen engineering job contract.";
  if (![input.geometryVaultDocumentId, input.materialVaultDocumentId].every(id => input.receipt.inputVaultDocumentIds.includes(id))) return "The completed external receipt must include both the exact geometry and material input records.";
  if (input.receipt.resultVaultDocumentId !== input.outputVaultDocumentId) return "The simulation output must be the exact verified result artifact linked by the completed external receipt.";
  if ([input.geometryStatus, input.materialStatus, input.outputStatus].some(status => status !== "verified")) return "Geometry, material, and returned simulation output must all be verified Vault documents.";
  return null;
}

export function machineSpecificGcodeReviewEligibilityError(input: {
  jobType: string;
  jobSourceVaultDocumentId: number;
  artifactRole: string;
  artifactVaultDocumentId: number;
  artifactHash: string;
  artifactReleaseStatus: string;
  gcodeVaultDocumentId: number;
  gcodeHash: string;
  documentIds: number[];
  documentStatuses: string[];
  receiptType: string;
  receiptClassification: string;
  receiptStatus: string;
  receiptInputVaultDocumentIds: number[];
  receiptResultVaultDocumentId?: number | null;
  dryRunVaultDocumentId: number;
}): string | null {
  if (input.jobType !== "gcode_machine_review") return "A machine-specific G-code review requires a G-code machine-review engineering job contract.";
  if (input.jobSourceVaultDocumentId !== input.gcodeVaultDocumentId) return "The engineering job source must be the exact G-code Vault document under review.";
  if (input.artifactRole !== "gcode" || input.artifactVaultDocumentId !== input.gcodeVaultDocumentId || input.artifactHash !== input.gcodeHash) return "The package artifact must identify the exact checksum-locked G-code Vault document.";
  if (input.artifactReleaseStatus === "approved_for_prototype") return "Generic G-code cannot be marked approved for prototype; machine-specific review remains a separate evidence record.";
  if (new Set(input.documentIds).size !== input.documentIds.length) return "G-code, machine, material, slicer, safety-envelope, and dry-run evidence must be separate checksum-linked Vault records.";
  if (input.documentStatuses.some(status => status !== "verified")) return "Every machine-specific G-code review artifact must be a verified Vault document.";
  if (input.receiptType !== "machine_review" || input.receiptClassification !== "machine_review" || input.receiptStatus !== "completed") return "A machine-specific G-code review requires a completed external receipt classified only as machine review.";
  const requiredInputs = input.documentIds.filter(id => id !== input.dryRunVaultDocumentId);
  if (!requiredInputs.every(id => input.receiptInputVaultDocumentIds.includes(id))) return "The external machine-review receipt must include the exact G-code, machine, material, slicer, and safety-envelope inputs.";
  if (input.receiptResultVaultDocumentId !== input.dryRunVaultDocumentId) return "The completed external machine-review receipt must link the exact dry-run evidence as its returned result.";
  return null;
}
