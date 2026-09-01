export const COMPANY_NAME = "Axi Sovereign, LLC";
export const RECOVERY_BOUNDARIES = [
  "Historical database rows are not presumed recovered unless they exist in the current database or an attributable archive.",
  "Generated analysis is not a validated engineering, legal, financial, or scientific result.",
  "Dynamic Root substance is restricted and excluded from public rendering and external transmission."
] as const;
export const RECOVERY_STATUS = {
  identity: COMPANY_NAME,
  dataStore: "Fresh empty database at recovery start; only current, attributable records are accepted.",
  runtime: "Reconstructed full-stack recovery environment.",
  sourcePolicy: "Source-backed profiles and evidence-labeled owner assertions only."
} as const;
