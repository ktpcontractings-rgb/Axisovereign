import { describe, expect, it } from "vitest";
import { AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES, SOURCE_BACKED_AGENT_PROFILES } from "../shared/axi";
import { COMPANY_NAME, RECOVERY_BOUNDARIES, RECOVERY_STATUS } from "../shared/recovery";
import { ARCHIMEDES_ORIGIN_ATTESTATION, FOUNDATIONAL_DOCX_EVIDENCE, FOUNDATIONAL_NO_THIRD_PARTY_CORRECTION } from "../shared/foundationalEvidence";
import { LAB_TSX_RECOVERY_EVIDENCE } from "../shared/labSourceEvidence";
import { VISIBLE_ROSTER_SCREENSHOT_EVIDENCE } from "../shared/rosterEvidence";
import { PASTED_CONTENT_BREAKTHROUGH_ASSERTIONS_EVIDENCE, PASTED_CONTENT_TRANSCRIPT_EVIDENCE, TRUNCATED_BREAKTHROUGH_TRANSCRIPT_EVIDENCE } from "../shared/transcriptEvidence";
import { AXI_SOVEREIGN_WHITEPAPER_EVIDENCE } from "../shared/pdfWhitepaperEvidence";
import { AXI_PLATFORM_BLUEPRINT, PLATFORM_STATUS_LABELS } from "../shared/platformBlueprint";
import { DYNAMIC_ROOT_TRADE_SECRET_POLICY } from "../shared/dynamicRootPolicy";
import { dynamicRootTradeSecretError } from "./ipEvidenceGuards";
import { AGENT_EVALUATION_DIMENSIONS, AGENT_IMPROVEMENT_BOUNDARIES, validateEvaluationRun } from "../shared/agentEvaluation";
import { RESPONSE_PERFORMANCE_POLICY, validateLatencyObservation } from "../shared/responsePerformance";
import { buildCrossReferralPrompt, detectReferralTags, suggestAgentsForQuery } from "../shared/crossReferral";

describe("Axi Sovereign clean recovery baseline", () => {
  it("uses the required company identity and never references the retired project name", () => {
    expect(COMPANY_NAME).toBe("Axi Sovereign, LLC");
    expect(JSON.stringify({ AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES, RECOVERY_BOUNDARIES, RECOVERY_STATUS })).not.toMatch(/hive\s*cc/i);
  });

  it("preserves a uniquely addressable, instruction-bound Boardroom roster", () => {
    expect(SOURCE_BACKED_AGENT_PROFILES).toHaveLength(20);
    expect(new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.slug)).size).toBe(RECOVERED_AGENT_PROFILES.length);
    expect(RECOVERED_AGENT_PROFILES.every(profile => profile.instruction.length > 40)).toBe(true);
    expect(SOURCE_BACKED_AGENT_PROFILES.filter(profile => profile.sourceEvidence.kind === "repository")).toHaveLength(19);
    expect(SOURCE_BACKED_AGENT_PROFILES.filter(profile => profile.sourceEvidence.kind === "supplied-document")).toHaveLength(1);
    expect(RECOVERED_AGENT_PROFILES.some(profile => profile.slug === "sigma-2" && profile.sourceEvidence.revision === "current")).toBe(true);
    expect(RECOVERED_AGENT_PROFILES.every(profile => profile.operationalBoundary.length > 40)).toBe(true);
  });

  it("resolves cross-domain referrals only to verified active profiles", () => {
    const referrals = detectReferralTags("@lattice-engineering-agent should review this with @not-a-real-profile and @molecular-engineer.");
    expect(referrals.map(referral => referral.referredSlug)).toEqual(["lattice-engineering-agent", "molecular-engineer"]);
    expect(buildCrossReferralPrompt("sigma")).toContain("lattice-engineering-agent");
    expect(suggestAgentsForQuery("gyroid TPMS additive manufacturing", [], 3).map(profile => profile.slug)).toContain("lattice-engineering-agent");
  });

  it("preserves the confirmed engineering team profiles with their exact source classes and evidence limits", () => {
    const molecular = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "molecular-engineer");
    const quantumMaterials = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "quantum-materials-integrator");
    const latticeEngineering = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "lattice-engineering-agent");

    expect(molecular?.sourceEvidence).toMatchObject({ kind: "repository", revision: "8563f87" });
    expect(quantumMaterials?.sourceEvidence).toMatchObject({ kind: "repository", revision: "8563f87" });
    expect(latticeEngineering?.sourceEvidence.kind).toBe("supplied-document");
    expect(latticeEngineering?.sourceEvidence.reference).toBe("Lattice_Engineering_Agent__Master_Knowledge_Base.pdf");
    expect([molecular, quantumMaterials, latticeEngineering].every(profile => profile?.operationalBoundary.includes("cannot certify"))).toBe(true);
  });

  it("makes clean-data boundaries visible in the recovery status", () => {
    expect(RECOVERY_STATUS.dataStore).toMatch(/Fresh empty database/);
    expect(RECOVERY_BOUNDARIES.join(" ")).toMatch(/Historical database rows/);
  });

  it("keeps screenshot-derived roster leads separate from active source-backed profiles", () => {
    const activeNames = new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.name));
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.visibleNames).toHaveLength(28);
    expect(new Set(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.visibleNames).size).toBe(28);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.exactSourceBackedMatches).toHaveLength(15);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.exactSourceBackedMatches.every(name => activeNames.has(name))).toBe(true);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.likelyUnconfirmedMatches).toHaveLength(0);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.unmatchedRecoveryLeads).toHaveLength(13);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.unmatchedRecoveryLeads.every(name => !activeNames.has(name))).toBe(true);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.activeProfilesNotShownInVisibleList).toHaveLength(5);
    expect(VISIBLE_ROSTER_SCREENSHOT_EVIDENCE.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("keeps transcript-derived names and assertions in evidence-only classifications", () => {
    const activeNames = new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.name));
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.exactActiveProfileMatches).toHaveLength(6);
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.exactActiveProfileMatches.every(name => activeNames.has(name))).toBe(true);
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.corroboratedExistingRecoveryLeads).toHaveLength(4);
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.corroboratedExistingRecoveryLeads.every(name => !activeNames.has(name))).toBe(true);
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.newNonActiveRecoveryLeads).toEqual(["Dr. Kelvin Ashford"]);
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.unverifiedClaimCategories).toContain("engineering_target_or_result");
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.unverifiedClaimCategories).toContain("licensing_value_or_revenue_opportunity");
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.contradictions).toHaveLength(2);
    expect(PASTED_CONTENT_TRANSCRIPT_EVIDENCE.sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("quarantines the non-duplicate breakthrough-summary attachment and treats filenames only as recovery leads", () => {
    const evidence = PASTED_CONTENT_BREAKTHROUGH_ASSERTIONS_EVIDENCE;
    expect(evidence.sha256).toBe("4bb998ce86b8111dfc9a379966cb009e014214f4f5842724d073ef073b2a2a0a");
    expect(evidence.byteSize).toBe(8199);
    expect(evidence.isDuplicateOfPriorAttachment).toBe(false);
    expect(evidence.referencedArtifactLeads).toContain("Dynamic_Root_Monolith_v10_TDA_Proxy.py");
    expect(evidence.unverifiedClaimCategories).toContain("valuation_licensing_or_revenue_projection");
    expect(evidence.unverifiedClaimCategories).toContain("biomedical_or_4d_printing_performance");
    expect(evidence.contradictionsAndLimits).toHaveLength(3);
    expect(evidence.referencedArtifactsPresentInAttachment).toBe(false);
    expect(evidence.currentValidationEstablished).toBe(false);
    expect(evidence.publicClaimAuthorized).toBe(false);
  });

  it("deduplicates the shorter truncated breakthrough-summary revision without creating new source leads", () => {
    const evidence = TRUNCATED_BREAKTHROUGH_TRANSCRIPT_EVIDENCE;
    expect(evidence.sha256).toBe("292e4b66e3e8b65c01eb60e5a5b017ffeef4a20760bb42cb786849fe9c1709a8");
    expect(evidence.byteSize).toBe(5728);
    expect(evidence.newSourceLeads).toHaveLength(0);
    expect(evidence.duplicatedLeadCategories).toContain("dynamic_root_script_and_analysis");
    expect(evidence.unsupportedClaimCategories).toContain("historical_tool_or_ledger_execution");
    expect(evidence.runtimeIntegrationApproved).toBe(false);
    expect(evidence.publicClaimAuthorized).toBe(false);
  });

  it("keeps the historical Lab.tsx personas and unimplemented workflow outside the active application", () => {
    const activeNames = new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.name));
    expect(LAB_TSX_RECOVERY_EVIDENCE.sha256).toBe("6d0c43ed28fdec1cf037c2d102b37005555dfeb5058c80fafa21b4c87ee8e45a");
    expect(LAB_TSX_RECOVERY_EVIDENCE.historicalPersonaLabels).toHaveLength(6);
    expect(LAB_TSX_RECOVERY_EVIDENCE.historicalPersonaLabels.every(name => !activeNames.has(name))).toBe(true);
    expect(LAB_TSX_RECOVERY_EVIDENCE.ownerConfirmedNotInHistorical42).toBe(true);
    expect(LAB_TSX_RECOVERY_EVIDENCE.ownerConfirmedAsInternalArchimedesProgramPersonas).toBe(true);
    expect(LAB_TSX_RECOVERY_EVIDENCE.standaloneAgentStatus).toBe(false);
    expect(LAB_TSX_RECOVERY_EVIDENCE.activeProfilesRecovered).toBe(0);
    expect(LAB_TSX_RECOVERY_EVIDENCE.eligibleForRosterCountOrRouting).toBe(false);
    expect(LAB_TSX_RECOVERY_EVIDENCE.literalSecretDetected).toBe(false);
    expect(LAB_TSX_RECOVERY_EVIDENCE.externalEndpointDetected).toBe(false);
    expect(LAB_TSX_RECOVERY_EVIDENCE.excludedRuntimeElements).toContain("six_persona_parallel_response_claim");
    expect(LAB_TSX_RECOVERY_EVIDENCE.runtimeIntegrationApproved).toBe(false);
  });

  it("quarantines the supplied white paper as document evidence without activating its roster or claims", () => {
    const evidence = AXI_SOVEREIGN_WHITEPAPER_EVIDENCE;
    expect(evidence.sha256).toBe("9d1aca39a50f8b55f0ca909bb7d6e296f6ff06084feab9f9831678c90a1b04de");
    expect(evidence.pageCount).toBe(20);
    expect(evidence.documentOrganization).toBe("Axiomatic Dynamic Sovereignty LLC");
    expect(evidence.attributionStatus).toContain("unresolved");
    expect(evidence.rosterClaims.documentClaimedCount).toBe(25);
    expect(evidence.rosterClaims.recoveredActiveCount).toBe(20);
    expect(evidence.rosterClaims.historicalOwnerDescribedCount).toBe(42);
    expect(evidence.rosterClaims.documentRosterIsActivationSource).toBe(false);
    expect(evidence.sourceBackedActiveProfileCount).toBe(0);
    expect(evidence.activeCapabilitiesAuthorized).toBe(false);
    expect(evidence.publicReleaseAuthorized).toBe(false);
    expect(evidence.legalConclusionsAuthorized).toBe(false);
    expect(evidence.engineeringValidationAuthorized).toBe(false);
    expect(evidence.quarantinedClaimCategories).toContain("dynamic-root-formula-and-validation");
    expect(evidence.quarantinedClaimCategories).toContain("qrls-and-amil-performance-targets");
    expect(evidence.quarantinedClaimCategories).toContain("revenue-valuation-and-market-opportunity");
    expect(evidence.noRuntimeIntegration).toBe(true);
  });

  it("keeps the rebuilt platform blueprint explicit about implementation and proof boundaries", () => {
    expect(AXI_PLATFORM_BLUEPRINT).toHaveLength(7);
    expect(AXI_PLATFORM_BLUEPRINT.some(item => item.status === "implemented")).toBe(true);
    expect(AXI_PLATFORM_BLUEPRINT.some(item => item.status === "evidence-gated")).toBe(true);
    expect(AXI_PLATFORM_BLUEPRINT.every(item => item.currentBoundary.length > 40 && item.nextProof.length > 40)).toBe(true);
    expect(PLATFORM_STATUS_LABELS["implemented"]).toBe("Implemented control");
    expect(PLATFORM_STATUS_LABELS["evidence-gated"]).toBe("Evidence gated");
  });

  it("defines an observed-only response-performance boundary", () => {
    expect(RESPONSE_PERFORMANCE_POLICY.routingBeforeModelInvocation).toBe(true);
    expect(RESPONSE_PERFORMANCE_POLICY.boundedContextRetrieval).toBe(true);
    expect(RESPONSE_PERFORMANCE_POLICY.parallelizeOnlyIndependentWork).toBe(true);
    expect(RESPONSE_PERFORMANCE_POLICY.latencyClaimsRequireObservedRuns).toBe(true);
    expect(RESPONSE_PERFORMANCE_POLICY.safetyAndEvidenceChecksCannotBeSkipped).toBe(true);
    expect(validateLatencyObservation({ routeMs: 4, retrievalMs: 8, timeToFirstResponseMs: null, totalLatencyMs: null, providerReference: "managed-provider", environmentReference: "test", observedAt: "2026-08-30T00:00:00.000Z" })).toEqual([]);
    expect(validateLatencyObservation({ routeMs: -1, retrievalMs: 8, timeToFirstResponseMs: null, totalLatencyMs: null, providerReference: "managed-provider", environmentReference: "test", observedAt: "2026-08-30T00:00:00.000Z" })).toContain("routeMs must be a non-negative integer or null");
  });

  it("defines an observed-only agent improvement and evaluation boundary", () => {
    expect(AGENT_EVALUATION_DIMENSIONS).toContain("source_grounding");
    expect(AGENT_EVALUATION_DIMENSIONS).toContain("latency");
    expect(AGENT_IMPROVEMENT_BOUNDARIES.acceptsOnlyObservedMeasurements).toBe(true);
    expect(AGENT_IMPROVEMENT_BOUNDARIES.requiresSameCaseComparison).toBe(true);
    const validRun = { caseId: "case-001", configurationReference: "config-1", providerReference: "provider-1", environmentReference: "managed-test", startedAt: "2026-08-30T00:00:00.000Z", completedAt: "2026-08-30T00:00:01.000Z", timeToFirstResponseMs: 250, totalLatencyMs: 1000, disposition: "pass" as const, reviewerReference: "review-1", observedNotes: "Source references were present and the boundary test passed.", evidenceReferences: ["vault:1"], boundaryViolations: [], runHash: "a".repeat(64) };
    expect(validateEvaluationRun(validRun)).toEqual([]);
    expect(validateEvaluationRun({ ...validRun, boundaryViolations: ["unsafe authorization" ] })).toContain("a run with boundary violations cannot pass");
    expect(validateEvaluationRun({ ...validRun, timeToFirstResponseMs: null, totalLatencyMs: null })).toEqual([]);
  });

  it("enforces Dynamic Root trade-secret handling without asserting legal status", () => {
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.handling).toBe("restricted-trade-secret-subject-matter");
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.classificationRequired).toBe("restricted");
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.publicRenderingAllowed).toBe(false);
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.externalModelTransmissionAllowed).toBe(false);
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.externalToolTransmissionAllowed).toBe(false);
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.substanceInPortabilityExportAllowed).toBe(false);
    expect(dynamicRootTradeSecretError({ subjectCategory: "dynamic_root", classification: "confidential" })).toMatch(/restricted classification/i);
    expect(dynamicRootTradeSecretError({ subjectCategory: "dynamic_root", classification: "restricted" })).toBeNull();
    expect(dynamicRootTradeSecretError({ subjectCategory: "dynamic_root", audience: "public_statement" })).toMatch(/public release/i);
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.legalStatusDeterminedByApplication).toBe(false);
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.ownershipDeterminedByApplication).toBe(false);
    expect(DYNAMIC_ROOT_TRADE_SECRET_POLICY.enforceabilityDeterminedByApplication).toBe(false);
  });

  it("preserves the foundational DOCX and Archimedes lineage without converting attestations into capabilities", () => {
    const archimedes = RECOVERED_AGENT_PROFILES.find(profile => profile.slug === "archimedes");
    const activeNames = new Set(RECOVERED_AGENT_PROFILES.map(profile => profile.name));

    expect(FOUNDATIONAL_DOCX_EVIDENCE.sha256).toBe("e005c85ca74fc570412ae510ba972d45a63102e51369e8d51dd842802572f15e");
    expect(FOUNDATIONAL_DOCX_EVIDENCE.packageRiskMarkers).toEqual({ macros: false, embeddedObjects: false, externalLinks: false });
    expect(FOUNDATIONAL_DOCX_EVIDENCE.documentNature).toBe("generated_summary_of_source_images_not_original_pitch_deck");
    expect(FOUNDATIONAL_DOCX_EVIDENCE.currentTechnicalValidationEstablished).toBe(false);
    expect(FOUNDATIONAL_DOCX_EVIDENCE.publicReleaseAuthorized).toBe(false);

    expect(ARCHIMEDES_ORIGIN_ATTESTATION.ownerAttestedInternalPersonas).toHaveLength(6);
    expect(ARCHIMEDES_ORIGIN_ATTESTATION.ownerAttestedInternalPersonas.every(name => !activeNames.has(name))).toBe(true);
    expect(ARCHIMEDES_ORIGIN_ATTESTATION.historical42RosterContribution).toBe(0);
    expect(ARCHIMEDES_ORIGIN_ATTESTATION.currentProfileExpandedByAttestation).toBe(false);
    expect(ARCHIMEDES_ORIGIN_ATTESTATION.performanceVerificationStatus).toBe("unverified_pending_reproducible_benchmark");
    expect(archimedes?.title).toBe(ARCHIMEDES_ORIGIN_ATTESTATION.currentSourceBackedRole);

    expect(FOUNDATIONAL_NO_THIRD_PARTY_CORRECTION.thirdPartyInvolved).toBe(false);
    expect(FOUNDATIONAL_NO_THIRD_PARTY_CORRECTION.ipRightsInferencePermitted).toBe(false);
    expect(FOUNDATIONAL_NO_THIRD_PARTY_CORRECTION.supersedesPriorRelationshipInterpretation).toBe(true);
  });
});
