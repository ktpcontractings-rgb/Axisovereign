export const COMPANY_NAME = "Axi Sovereign, LLC";
export const RECOVERY_STATUS = {
  baseline: "Sanitized source archive verified",
  dataStore: "Fresh empty database — historical records and uploads are not imported",
  deployment: "Temporary Manus validation required before custom-domain cutover",
} as const;

export const RECOVERY_BOUNDARIES = [
  "Recovered source architecture and feature intent are preserved.",
  "Historical database rows, object-storage files, session transcripts, and credentials are intentionally excluded.",
  "All integrations require new credentials, validation, and explicit enablement.",
] as const;
