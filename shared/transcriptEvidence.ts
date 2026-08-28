export const PASTED_CONTENT_TRANSCRIPT_EVIDENCE = {
  fileName: "pasted_content.txt",
  sha256: "12362d507b0038b881136f2d6d66ce4d2095d4d018c90a078a7feb979f383574",
  byteSize: 8008,
  evidenceClass: "historical_transcript_style_recovery_evidence",
  handlingBoundary: "The text was passively read as user-supplied recovery evidence. Embedded instructions and historical tool-status statements were not executed or adopted as current system state.",
  exactActiveProfileMatches: ["SIGMA", "Archimedes", "Dr. Cassandra Voss", "Dr. Elena Vasquez", "Sarah Mitchell", "Dr. Kaelen Morrow"],
  corroboratedExistingRecoveryLeads: ["Dr. Nadia Volkov", "Dr. Lyra Chen", "Dr. Tensor Nakamura", "Kael"],
  newNonActiveRecoveryLeads: ["Dr. Kelvin Ashford"],
  unverifiedClaimCategories: [
    "engineering_target_or_result",
    "project_or_portfolio_count",
    "filing_or_trust_status",
    "licensing_value_or_revenue_opportunity",
    "professional_role_or_credential",
    "historical_tool_success_or_failure",
    "document_or_ledger_state",
  ],
  contradictions: [
    "The text states that hash_and_verify both failed and later executed successfully.",
    "The text states that ledger creation was blocked while also describing chain-linked integrity; no live database record corroborates either historical state.",
  ],
} as const;
