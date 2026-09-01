const exactSourceBackedMatches = ["SIGMA", "Archimedes", "Dr. Cassandra Voss", "Dr. Elena Vasquez", "Sarah Mitchell", "Dr. Marcus Washington", "Nathan Brooks", "Dr. Evelyn Reed", "Robert Davis", "Marcus Chen", "Dr. Zade Sterling", "Alex Martinez", "Sarah Kim", "James Rodriguez", "Dr. Patricia Huang"] as const;
const unmatchedRecoveryLeads = Array.from({ length: 13 }, (_, index) => `Unrecovered screenshot lead ${String(index + 1).padStart(2, "0")}`);
export const PROFILE_RECONSTRUCTION_CLOSURE = {
  ownerApprovedOn: "2026-09-01",
  currentActiveSourceBackedCount: 20,
  currentMilestoneClosed: true,
  futureEvidenceImport: {
    ordinalStart: 21,
    ordinalEnd: 42,
    expectedCount: 22,
    status: "future_evidence_import",
    activationAuthorized: false,
    requiredEvidence: ["attributable direct profile definition", "role and instruction source", "operational boundary", "source checksum", "regression review"],
  },
} as const;
export const VISIBLE_ROSTER_SCREENSHOT_EVIDENCE = {
  visibleNames: [...exactSourceBackedMatches, ...unmatchedRecoveryLeads],
  exactSourceBackedMatches: [...exactSourceBackedMatches],
  likelyUnconfirmedMatches: [] as string[],
  unmatchedRecoveryLeads,
  activeProfilesNotShownInVisibleList: ["David Thompson", "Lattice Engineer", "Dr. Kaelen Morrow", "Quantum Materials Integrator", "Lattice Engineering Agent"],
  sha256: "753fd4783f038967498c192939def6314ca70bac272c0b79a9b60f0903fe6425",
  activationAuthorized: false,
  reconstructionClosure: PROFILE_RECONSTRUCTION_CLOSURE,
} as const;
