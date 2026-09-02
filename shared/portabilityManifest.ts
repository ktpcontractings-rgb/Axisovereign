export const PORTABILITY_MANIFEST = {
  schemaVersion: "2026-09-02.1",
  company: "Axi Sovereign, LLC",
  purpose: "Future owner-authorized migration contract; no migration or sovereign infrastructure is represented as deployed.",
  activeTables: [
    "users", "agent_evaluation_runs", "hive_worker_jobs", "agents", "boardroom_sessions", "boardroom_messages", "meeting_transcripts", "boardroom_proposals", "research_sprints", "vault_documents", "forensic_events", "truth_ledger_entries", "license_opportunities", "license_packages", "license_package_artifacts", "license_package_work_items", "license_package_deliveries", "prototype_engagements", "prototype_evidence", "external_tool_receipts", "engineering_job_contracts", "simulation_records", "machine_specific_gcode_reviews", "engineering_output_reviews", "ip_evidence_records", "ip_release_authorizations",
  ],
  migrationTags: [
    "0000_flimsy_scarlet_spider", "0001_fixed_madrox", "0002_perpetual_fenris", "0003_fixed_lord_tyger", "0004_public_serpent_society", "0005_quiet_micromax", "0006_slimy_imperial_guard", "0007_simple_titania", "0008_daily_doctor_doom", "0009_watery_cargill", "0010_harsh_next_avengers", "0011_chief_tony_stark", "0012_famous_mole_man", "0013_illegal_millenium_guard", "0014_blue_scarecrow", "0015_harsh_namor", "0016_jazzy_human_cannonball", "0017_thankful_lifeguard", "0018_numerous_warhawk", "0019_quick_albert_cleary", "20260901_add_license_package_source_opportunity", "20260902_add_license_package_work_items",
  ],
  objectReferenceFields: ["vault_documents.storageKey", "vault_documents.sha256Hash", "vault_documents.fileSize", "vault_documents.mimeType", "vault_documents.status"],
  auditChains: {
    forensic: ["id", "action", "entityType", "entityId", "hash", "previousHash", "performedBy", "details", "createdAt"],
    truthLedger: ["id", "eventType", "description", "proofHash", "relatedDocumentId", "createdBy", "createdAt"],
    transcript: ["id", "boardroomSessionId", "content", "contentHash", "previousHash", "chainHash", "messageCount", "createdAt"],
  },
  agentConfiguration: { source: "shared/axi.ts", includeSourceEvidence: true, includeOperatingBoundaries: true, activateScreenshotOrTranscriptLeads: false },
  researchAndEvaluation: {
    researchSprints: ["title", "hypothesis", "objective", "constraints", "evidenceManifest", "reviewState", "completionStatement", "accountableOwnerId", "leadAgentId", "sprintHash", "createdAt"],
    agentEvaluationRuns: ["caseId", "caseVersion", "configurationReference", "providerReference", "environmentReference", "requiredEvidenceReferences", "prohibitedClaimsOrActions", "timeToFirstResponseMs", "totalLatencyMs", "disposition", "reviewerReference", "observedNotes", "evidenceReferences", "boundaryViolations", "runHash", "createdAt"],
    hiveWorkerJobs: ["ownerId", "name", "objective", "cronExpression", "status", "maxAgentsPerRun", "maxTokensPerAgent", "lastRunAt", "lastRunHash", "lastRunSummary", "runCount", "createdAt", "updatedAt"],
    licenseOpportunities: ["opportunityNumber", "title", "sector", "problemStatement", "proposedProduct", "evidenceReferences", "licensingPath", "status", "sourceSprintId", "opportunityHash", "accountableOwnerId", "createdAt", "updatedAt"],
    licensePackageWorkItems: ["packageId", "workCode", "sequence", "stage", "title", "responsibleRole", "predecessorCodes", "requiredArtifactTypes", "requiredPackageArtifactRoles", "completionCriteria", "releaseImpact", "status", "assignedToName", "executionReference", "evidenceVaultDocumentIds", "reviewDisposition", "reviewerRole", "reviewerReference", "reviewNote", "workItemHash", "createdAt", "updatedAt"],
    syntheticScoresIncluded: false,
    autonomousPromotionIncluded: false,
  },
  externalWorkerReceipts: ["receiptType", "resultClassification", "sourceSha256Hash", "inputManifest", "parameterManifest", "toolName", "toolVendor", "toolVersion", "environmentReference", "executorOrganization", "executionReference", "logReference", "resultSha256Hash", "receiptHash", "status", "createdAt"],
  identityReplacement: ["OAuth/OIDC issuer", "client registration", "approved HTTPS redirect URIs", "administrator enrollment", "role mapping", "session signing key rotation", "session invalidation"],
  secretRemapping: {
    valuesIncluded: false,
    requiredEnvironmentVariables: ["DATABASE_URL", "JWT_SECRET", "VITE_APP_ID", "OAUTH_SERVER_URL", "VITE_OAUTH_PORTAL_URL", "BUILT_IN_FORGE_API_URL", "BUILT_IN_FORGE_API_KEY", "VITE_FRONTEND_FORGE_API_URL", "VITE_FRONTEND_FORGE_API_KEY"],
  },
  excludedByDefault: ["historical screenshots", "exposed credentials", "raw historical configuration", "unclassified uploads", "Dynamic Root substance", "unverified engineering outputs"],
} as const;
