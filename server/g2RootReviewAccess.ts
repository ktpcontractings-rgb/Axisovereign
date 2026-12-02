export const G2_ROOT_REVIEW_ACCESS = {
  id: "AXI-G2-ROOT-REVIEW-20261202",
  authorizationReference: "Chairman instruction 2026-12-02T01:03:59Z: allow Kael and Okafor access for feature criteria, metrology, refinement and G2 review",
  sessionId: 390001,
  agents: ["lattice-engineer", "metrology-qa-engineer"],
  scope: "internal-lattice-G2-criteria-metrology-refinement-review",
  operation: "apply_dynamic_root",
  implementationExecution: "server-side-only",
  reviewerPayload: "bounded-derived-outputs-and-provenance-not-source",
  sourceExportAllowed: false,
  externalImplementationTransmissionAllowed: false,
  masterEvidenceRegisterWritesAllowed: false,
  solverAuthorizationGranted: false,
  manufacturingReleaseGranted: false,
} as const;

/** New access is fail-closed, owner/session-bound and independent of legacy roles. */
export function isG2RootReviewGrantAuthorized(input: {
  agentSlug: string;
  userId: number;
  ownerId: number | null;
  sessionId?: number;
  ownedSession: boolean;
  ownerIsAdmin: boolean;
}) {
  return input.ownerIsAdmin && input.ownerId !== null && input.userId === input.ownerId
    && input.sessionId === G2_ROOT_REVIEW_ACCESS.sessionId && input.ownedSession
    && (G2_ROOT_REVIEW_ACCESS.agents as readonly string[]).includes(input.agentSlug.toLowerCase());
}
