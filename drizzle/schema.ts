import {
  bigint,
  boolean,
  int,
  index,
  json,
  longtext,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/** Active clean-environment identity records. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

/** Owner-controlled prompt continuity window; full agent memory remains persisted separately. */
export const agentContinuitySettings = mysqlTable("agent_continuity_settings", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull().unique(),
  recentStatementCount: int("recentStatementCount").default(4).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Original public technology/demo inquiry form records. */
export const contactRequests = mysqlTable("contact_requests", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  organization: varchar("organization", { length: 256 }),
  title: varchar("title", { length: 256 }),
  requestType: mysqlEnum("requestType", ["demo", "nda", "partnership", "sbir", "general"]).default("general").notNull(),
  message: text("message"),
  domain: varchar("domain", { length: 128 }),
  isFederal: boolean("isFederal").default(false).notNull(),
  status: mysqlEnum("status", ["new", "reviewed", "contacted", "archived"]).default("new").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ContactRequest = typeof contactRequests.$inferSelect;
export type InsertContactRequest = typeof contactRequests.$inferInsert;

/** Source-backed profiles only; system prompts never leave protected server procedures. */
export const agents = mysqlTable("agents", {
  id: int("id").autoincrement().primaryKey(),
  originalAgentId: int("originalAgentId"),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  division: mysqlEnum("division", ["command", "legal", "assurance", "infrastructure", "engineering"]).notNull(),
  specialty: text("specialty").notNull(),
  systemPrompt: text("systemPrompt").notNull(),
  cryptoHash: varchar("cryptoHash", { length: 64 }),
  sourceRef: varchar("sourceRef", { length: 512 }),
  accent: varchar("accent", { length: 16 }).notNull(),
  status: mysqlEnum("status", ["active", "standby", "offline"]).default("active").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  originalCreatedAt: timestamp("originalCreatedAt"),
  originalUpdatedAt: timestamp("originalUpdatedAt"),
});

/** Historical agent memory restored from Neon; server-side continuity only until human review enables any runtime use. */
export const historicalAgentMemory = mysqlTable("historical_agent_memory", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  originalRecordId: int("originalRecordId").notNull(),
  memoryType: varchar("memoryType", { length: 48 }).notNull(),
  originalAgentId: varchar("originalAgentId", { length: 100 }).notNull(),
  agentId: int("agentId"),
  title: varchar("title", { length: 1000 }),
  content: longtext("content"),
  summary: text("summary"),
  sourceName: varchar("sourceName", { length: 500 }),
  sourceType: varchar("sourceType", { length: 64 }),
  trustLevel: varchar("trustLevel", { length: 32 }),
  domains: json("domains"),
  sourceUrl: text("sourceUrl"),
  citationRef: varchar("citationRef", { length: 500 }),
  isActive: boolean("isActive").default(true).notNull(),
  originalVerifiedAt: timestamp("originalVerifiedAt"),
  originalCreatedAt: timestamp("originalCreatedAt"),
  originalUpdatedAt: timestamp("originalUpdatedAt"),
  memoryHash: varchar("memoryHash", { length: 64 }).notNull(),
  sourceRef: varchar("sourceRef", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  historicalAgentMemoryOwnerRecordType: uniqueIndex("historical_agent_memory_owner_record_type").on(table.ownerId, table.originalRecordId, table.memoryType),
}));

export const boardroomSessions = mysqlTable("boardroom_sessions", {
  id: int("id").autoincrement().primaryKey(),
  originalSessionId: int("originalSessionId").unique(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 256 }).default("Boardroom Session").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  originalIsActive: boolean("originalIsActive"),
  summary: text("summary"),
  sourceRef: varchar("sourceRef", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  originalCreatedAt: timestamp("originalCreatedAt"),
  originalUpdatedAt: timestamp("originalUpdatedAt"),
});

export const boardroomMessages = mysqlTable("boardroom_messages", {
  id: int("id").autoincrement().primaryKey(),
  originalMessageId: int("originalMessageId").unique(),
  originalSessionId: int("originalSessionId"),
  originalAgentId: int("originalAgentId"),
  sessionId: int("sessionId").notNull(),
  agentId: int("agentId"),
  userId: int("userId"),
  role: mysqlEnum("role", ["user", "assistant", "system"]).notNull(),
  content: longtext("content").notNull(),
  attachmentFileId: int("attachmentFileId"),
  attachmentFileName: varchar("attachmentFileName", { length: 512 }),
  sourceRef: varchar("sourceRef", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  originalCreatedAt: timestamp("originalCreatedAt"),
});

/** Durable, bounded Boardroom transport history; token chunks are intentionally not stored. */
export const boardroomSocketEvents = mysqlTable("boardroom_socket_events", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  sessionId: int("sessionId").notNull(),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  label: varchar("label", { length: 128 }).notNull(),
  detail: text("detail").notNull(),
  agentSlug: varchar("agentSlug", { length: 64 }),
  relatedHandoffId: int("relatedHandoffId"),
  evidenceRef: varchar("evidenceRef", { length: 512 }),
  eventHash: varchar("eventHash", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  boardroomSocketEventsOwnerSessionCreated: index("boardroom_socket_events_owner_session_created").on(table.ownerId, table.sessionId, table.createdAt),
}));

/** Short-lived room presence heartbeats; this is operational presence, not proof of agent work completion. */
export const boardroomAgentPresence = mysqlTable("boardroom_agent_presence", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  sessionId: int("sessionId").notNull(),
  agentSlug: varchar("agentSlug", { length: 64 }).notNull(),
  status: mysqlEnum("presenceStatus", ["online", "busy", "idle", "waiting", "offline"]).notNull(),
  detail: varchar("detail", { length: 256 }),
  lastSeenAt: timestamp("lastSeenAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  boardroomAgentPresenceOwnerSessionAgent: uniqueIndex("boardroom_agent_presence_owner_session_agent").on(table.ownerId, table.sessionId, table.agentSlug),
  boardroomAgentPresenceOwnerSessionSeen: index("boardroom_agent_presence_owner_session_seen").on(table.ownerId, table.sessionId, table.lastSeenAt),
}));

/** Human-authored working record; never an autonomous or authoritative decision. */
export const boardroomProposals = mysqlTable("boardroom_proposals", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  authorId: int("authorId").notNull(),
  statement: text("statement").notNull(),
  context: text("context"),
  status: mysqlEnum("status", ["recorded", "withdrawn", "archived"]).default("recorded").notNull(),
  statementHash: varchar("statementHash", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Human-governed research work item; it records scope and evidence without autonomous execution or progress metrics. */
export const agentCollaborationHandoffs = mysqlTable("agent_collaboration_handoffs", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  sessionId: int("sessionId"),
  fromAgentSlug: varchar("fromAgentSlug", { length: 64 }).notNull(),
  toAgentSlug: varchar("toAgentSlug", { length: 64 }).notNull(),
  collaborationType: mysqlEnum("collaborationType", ["handoff", "challenge", "synthesis", "escalation", "summon"]).notNull(),
  objective: text("objective").notNull(),
  packet: longtext("packet").notNull(),
  status: mysqlEnum("handoffStatus", ["proposed", "accepted", "completed", "declined", "blocked"]).default("proposed").notNull(),
  handoffHash: varchar("handoffHash", { length: 64 }).notNull(),
  sourceRef: varchar("sourceRef", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const researchSprints = mysqlTable("research_sprints", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 256 }).notNull(),
  hypothesis: text("hypothesis").notNull(),
  objective: text("objective").notNull(),
  constraints: text("constraints").notNull(),
  evidenceManifest: json("evidenceManifest").notNull(),
  reviewState: mysqlEnum("researchSprintReviewState", ["proposed", "active", "review", "completed", "archived"]).default("proposed").notNull(),
  completionStatement: text("completionStatement").notNull(),
  accountableOwnerId: int("accountableOwnerId").notNull(),
  leadAgentId: int("leadAgentId"),
  sprintHash: varchar("sprintHash", { length: 64 }).notNull(),
  startedAt: timestamp("startedAt"),
  reviewedAt: timestamp("reviewedAt"),
  completedAt: timestamp("completedAt"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Revenue-focused product opportunity; it is a governed candidate, not a customer, revenue, patent, or performance claim. */
export const licenseOpportunities = mysqlTable("license_opportunities", {
  id: int("id").autoincrement().primaryKey(),
  opportunityNumber: varchar("opportunityNumber", { length: 48 }).notNull().unique(),
  title: varchar("title", { length: 256 }).notNull(),
  sector: mysqlEnum("opportunitySector", ["space", "materials", "manufacturing", "biomedical", "cryptology", "other"]).notNull(),
  problemStatement: text("problemStatement").notNull(),
  proposedProduct: text("proposedProduct").notNull(),
  evidenceReferences: json("evidenceReferences").notNull(),
  status: mysqlEnum("licenseOpportunityStatus", ["idea", "research", "candidate", "counsel_review", "package_ready", "archived"]).default("idea").notNull(),
  licensingPath: mysqlEnum("licenseOpportunityPath", ["evaluation", "prototype_proof", "research", "commercial_license"]).default("research").notNull(),
  opportunityHash: varchar("opportunityHash", { length: 64 }).notNull(),
  accountableOwnerId: int("accountableOwnerId").notNull(),
  sourceSprintId: int("sourceSprintId"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Observed agent evaluation metadata; scores, latency, and dispositions require a human reviewer and reproducible case reference. */
export const agentEvaluationRuns = mysqlTable("agent_evaluation_runs", {
  id: int("id").autoincrement().primaryKey(),
  caseId: varchar("caseId", { length: 128 }).notNull(),
  caseVersion: varchar("caseVersion", { length: 64 }).notNull(),
  configurationReference: varchar("configurationReference", { length: 256 }).notNull(),
  providerReference: varchar("providerReference", { length: 256 }).notNull(),
  environmentReference: varchar("environmentReference", { length: 256 }).notNull(),
  requiredEvidenceReferences: json("requiredEvidenceReferences").notNull(),
  prohibitedClaimsOrActions: json("prohibitedClaimsOrActions").notNull(),
  startedAt: timestamp("startedAt").notNull(),
  completedAt: timestamp("completedAt").notNull(),
  timeToFirstResponseMs: int("timeToFirstResponseMs"),
  totalLatencyMs: int("totalLatencyMs"),
  disposition: mysqlEnum("agentEvaluationDisposition", ["pass", "revise", "fail"]).notNull(),
  reviewerReference: varchar("reviewerReference", { length: 256 }).notNull(),
  observedNotes: text("observedNotes").notNull(),
  evidenceReferences: json("evidenceReferences").notNull(),
  boundaryViolations: json("boundaryViolations").notNull(),
  runHash: varchar("runHash", { length: 64 }).notNull(),
  recordedBy: int("recordedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Platform-managed autonomous Hive worker configuration; schedule identity and run metadata only, never secrets or protected substance. */
export const hiveWorkerJobs = mysqlTable("hive_worker_jobs", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  name: varchar("name", { length: 128 }).notNull().unique(),
  objective: text("objective").notNull(),
  cronExpression: varchar("cronExpression", { length: 64 }).notNull(),
  scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
  status: mysqlEnum("hiveWorkerStatus", ["pending", "active", "paused", "stopped"]).default("pending").notNull(),
  maxAgentsPerRun: int("maxAgentsPerRun").default(4).notNull(),
  maxTokensPerAgent: int("maxTokensPerAgent").default(650).notNull(),
  lastRunAt: timestamp("lastRunAt"),
  lastRunHash: varchar("lastRunHash", { length: 64 }),
  lastRunSummary: text("lastRunSummary"),
  runCount: int("runCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Internal Chief-of-Autonomy work orders. Plans and metadata are not evidence of execution. */
export const autonomyMissions = mysqlTable("autonomy_missions", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  workerId: int("workerId"),
  sessionId: int("sessionId"),
  sourceSprintId: int("sourceSprintId"),
  dedupeKey: varchar("dedupeKey", { length: 160 }).notNull().unique(),
  objective: text("objective").notNull(),
  constraints: text("constraints").notNull(),
  state: mysqlEnum("autonomyMissionState", ["queued", "active", "review", "blocked", "completed"]).default("queued").notNull(),
  assignments: json("assignments").notNull(),
  evidenceRefs: json("evidenceRefs").notNull(),
  nextAction: text("nextAction"),
  blocker: text("blocker"),
  lastReport: text("lastReport"),
  lastRunHash: varchar("lastRunHash", { length: 64 }),
  runCount: int("runCount").default(0).notNull(),
  leaseExpiresAt: timestamp("leaseExpiresAt"),
  dueAt: timestamp("dueAt"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Fresh, access-controlled file metadata. Object bytes live in managed object storage. */
export const vaultDocuments = mysqlTable("vault_documents", {
  id: int("id").autoincrement().primaryKey(),
  originalVaultDocumentId: int("originalVaultDocumentId").unique(),
  originalUploadedBy: int("originalUploadedBy"),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  fileType: varchar("fileType", { length: 128 }).notNull(),
  fileSizeBytes: bigint("fileSizeBytes", { mode: "number" }).notNull(),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  storageKey: text("storageKey").notNull(),
  storageUrl: text("storageUrl").notNull(),
  objectAvailability: mysqlEnum("objectAvailability", ["managed", "authorization_required", "missing"]).default("managed").notNull(),
  classification: mysqlEnum("classification", ["internal", "confidential", "restricted"]).default("internal").notNull(),
  status: mysqlEnum("status", ["pending", "verified", "rejected"]).default("pending").notNull(),
  originalStatus: varchar("originalStatus", { length: 32 }),
  sourceRef: varchar("sourceRef", { length: 512 }),
  metadata: json("metadata"),
  uploadedBy: int("uploadedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  originalCreatedAt: timestamp("originalCreatedAt"),
  originalUpdatedAt: timestamp("originalUpdatedAt"),
});

/** Searchable, derived entries from a managed archive. Raw archive bytes remain in Vault storage. */
export const vaultArchiveEntries = mysqlTable("vault_archive_entries", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  vaultDocumentId: int("vaultDocumentId").notNull(),
  archivePath: varchar("archivePath", { length: 1024 }).notNull(),
  sourceType: varchar("sourceType", { length: 64 }).notNull(),
  channelName: varchar("channelName", { length: 256 }),
  authorName: varchar("authorName", { length: 256 }),
  messageTimestamp: timestamp("messageTimestamp"),
  externalMessageId: varchar("externalMessageId", { length: 128 }),
  content: longtext("content").notNull(),
  contentHash: varchar("contentHash", { length: 64 }).notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  vaultArchiveEntryOwnerDocHash: uniqueIndex("vault_archive_entry_owner_doc_hash").on(table.ownerId, table.vaultDocumentId, table.contentHash),
}));

export const forensicEvents = mysqlTable("forensic_events", {
  id: int("id").autoincrement().primaryKey(),
  action: varchar("action", { length: 128 }).notNull(),
  entityType: varchar("entityType", { length: 64 }).notNull(),
  entityId: int("entityId"),
  hash: varchar("hash", { length: 64 }).notNull(),
  previousHash: varchar("previousHash", { length: 64 }),
  performedBy: int("performedBy"),
  details: json("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const meetingTranscripts = mysqlTable("meeting_transcripts", {
  id: int("id").autoincrement().primaryKey(),
  originalTranscriptId: int("originalTranscriptId").unique(),
  originalSessionId: int("originalSessionId"),
  sessionId: int("sessionId").notNull(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  messageCount: int("messageCount").notNull(),
  agentsSummoned: json("agentsSummoned"),
  transcriptHash: varchar("transcriptHash", { length: 64 }).notNull(),
  previousTranscriptHash: varchar("previousTranscriptHash", { length: 64 }),
  storageKey: text("storageKey"),
  storageUrl: text("storageUrl"),
  duration: int("duration"),
  sourceRef: varchar("sourceRef", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  originalArchivedAt: timestamp("originalArchivedAt"),
});

export const truthLedgerEntries = mysqlTable("truth_ledger_entries", {
  id: int("id").autoincrement().primaryKey(),
  eventType: mysqlEnum("eventType", ["vault_ingested", "transcript_archived", "verification", "custom"]).notNull(),
  description: text("description").notNull(),
  proofHash: varchar("proofHash", { length: 64 }).notNull(),
  relatedDocumentId: int("relatedDocumentId"),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Authoritative owner-scoped evidence index. Entries are append-only by register version;
 * labels describe evidence posture and never certify technical, legal, or commercial claims.
 */
export const masterEvidenceRegister = mysqlTable("master_evidence_register", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  registerVersion: varchar("registerVersion", { length: 32 }).notNull(),
  sourceKind: varchar("sourceKind", { length: 64 }).notNull(),
  sourceId: int("sourceId").notNull(),
  sourceKey: varchar("sourceKey", { length: 160 }).notNull(),
  sourceOriginalRecordId: varchar("sourceOriginalRecordId", { length: 128 }),
  sourceOccurredAt: timestamp("sourceOccurredAt"),
  artifactResolution: mysqlEnum("artifactResolution", ["managed_bytes_available", "authorization_required_metadata", "historical_text_preserved", "metadata_only", "duplicate_identity", "unresolved_source", "not_applicable"]).default("not_applicable").notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  sourceFamily: varchar("sourceFamily", { length: 64 }).default("vault_document").notNull(),
  productLine: mysqlEnum("productLine", ["lattice", "materials", "cryptographic", "medical", "inspection", "secure_documents"]).default("secure_documents").notNull(),
  productTrack: mysqlEnum("productTrack", ["lattice", "materials", "cryptographic", "medical", "inspection", "secure_documents"]).default("secure_documents").notNull(),
  recordStatus: mysqlEnum("recordStatus", ["active", "superseded", "duplicate", "withdrawn", "pending_review"]).default("pending_review").notNull(),
  evidenceLabel: mysqlEnum("evidenceLabel", [
    "byte_integrity_verified_claim_unvalidated",
    "previously_reviewed_byte_check_pending",
    "source_provided_claim",
    "open_evidence_gap",
  ]).notNull(),
  artifactVaultDocumentId: int("artifactVaultDocumentId"),
  sha256Hash: varchar("sha256Hash", { length: 64 }),
  sourceRef: varchar("sourceRef", { length: 512 }),
  classification: varchar("classification", { length: 64 }).notNull(),
  notes: text("notes").notNull(),
  entryHash: varchar("entryHash", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  masterEvidenceSourceVersion: uniqueIndex("master_evidence_source_version").on(table.ownerId, table.registerVersion, table.sourceKey),
  masterEvidenceOwnerVersion: index("master_evidence_owner_version").on(table.ownerId, table.registerVersion),
  masterEvidenceOwnerLabel: index("master_evidence_owner_label").on(table.ownerId, table.evidenceLabel),
  masterEvidenceOwnerTrack: index("master_evidence_owner_track").on(table.ownerId, table.productTrack),
  masterEvidenceOwnerHistoricalDate: index("master_evidence_owner_historical_date").on(table.ownerId, table.sourceOccurredAt),
  masterEvidenceOwnerProductLine: index("master_evidence_owner_product_line").on(table.ownerId, table.productLine),
  masterEvidenceOwnerSourceFamily: index("master_evidence_owner_source_family").on(table.ownerId, table.sourceFamily),
  masterEvidenceOwnerStatus: index("master_evidence_owner_status").on(table.ownerId, table.recordStatus),
}));

/** One bounded provenance link per historical claim; never grants artifact-byte access. */
export const historicalEvidenceArtifactLinks = mysqlTable("historical_evidence_artifact_links", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  registerRecordId: int("registerRecordId").notNull(),
  historicalSourceKey: varchar("historicalSourceKey", { length: 160 }).notNull(),
  historicalOriginalRecordId: varchar("historicalOriginalRecordId", { length: 128 }),
  artifactVaultDocumentId: int("artifactVaultDocumentId"),
  artifactReference: varchar("artifactReference", { length: 512 }),
  relationType: mysqlEnum("relationType", ["attached_artifact", "source_reference", "digest_reference", "duplicate_identity", "no_artifact_link"]).notNull(),
  resolution: mysqlEnum("resolution", ["managed_bytes_available", "authorization_required_metadata", "historical_text_preserved", "metadata_only", "duplicate_identity", "unresolved_source", "not_applicable"]).notNull(),
  linkHash: varchar("linkHash", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  historicalEvidenceClaimLink: uniqueIndex("historical_evidence_claim_link").on(table.ownerId, table.registerRecordId),
  historicalEvidenceArtifactLookup: index("historical_evidence_artifact_lookup").on(table.ownerId, table.artifactVaultDocumentId),
}));

/** Owner-scoped navigation queue for evidence links that still need authorization or source resolution. It never retrieves bytes or changes evidence posture by itself. */
export const masterEvidenceResolutionQueue = mysqlTable("master_evidence_resolution_queue", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  registerRecordId: int("registerRecordId").notNull(),
  sourceKey: varchar("sourceKey", { length: 160 }).notNull(),
  title: varchar("title", { length: 512 }).notNull(),
  productLine: mysqlEnum("productLine", ["lattice", "materials", "cryptographic", "medical", "inspection", "secure_documents"]).notNull(),
  queueReason: mysqlEnum("queueReason", ["metadata_only", "authorization_required"]).notNull(),
  artifactVaultDocumentId: int("artifactVaultDocumentId"),
  artifactResolution: mysqlEnum("artifactResolution", ["metadata_only", "authorization_required_metadata"]).notNull(),
  priorityRank: int("priorityRank").notNull().default(999),
  priorityRationale: varchar("priorityRationale", { length: 512 }).notNull().default("Metadata-only resolution order; no access granted."),
  queueOwnerSlug: varchar("queueOwnerSlug", { length: 64 }).notNull().default("sigma"),
  targetDate: varchar("targetDate", { length: 10 }).notNull().default("2026-10-31"),
  authorizationScope: varchar("authorizationScope", { length: 1200 }).notNull().default("Owner-scoped metadata review only; no byte retrieval, execution, credential access, external transfer, or production use."),
  status: mysqlEnum("resolutionQueueStatus", ["queued", "in_progress", "resolved", "blocked"]).default("queued").notNull(),
  queueHash: varchar("queueHash", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  masterEvidenceResolutionOwnerRecord: uniqueIndex("master_evidence_resolution_owner_record").on(table.ownerId, table.registerRecordId),
  masterEvidenceResolutionOwnerStatus: index("master_evidence_resolution_owner_status").on(table.ownerId, table.status),
  masterEvidenceResolutionOwnerReason: index("master_evidence_resolution_owner_reason").on(table.ownerId, table.queueReason),
  masterEvidenceResolutionOwnerPriority: index("master_evidence_resolution_owner_priority").on(table.ownerId, table.priorityRank),
  masterEvidenceResolutionOwnerTarget: index("master_evidence_resolution_owner_target").on(table.ownerId, table.targetDate),
}));

/** Durable owner-scoped register exports and human acknowledgment receipts. */
export const masterEvidenceExports = mysqlTable("master_evidence_exports", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  registerVersion: varchar("registerVersion", { length: 32 }).notNull(),
  exportFormat: mysqlEnum("exportFormat", ["csv", "pdf"]).notNull(),
  filterSourceFamily: varchar("filterSourceFamily", { length: 64 }),
  filterProductLine: varchar("filterProductLine", { length: 32 }),
  filterProductTrack: varchar("filterProductTrack", { length: 32 }),
  filterRecordStatus: varchar("filterRecordStatus", { length: 32 }),
  filterEvidenceLabel: varchar("filterEvidenceLabel", { length: 64 }),
  recordCount: int("recordCount").notNull(),
  registerHash: varchar("registerHash", { length: 64 }).notNull(),
  manifestHash: varchar("manifestHash", { length: 64 }).notNull(),
  manifestSignature: varchar("manifestSignature", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  acknowledgedBy: int("acknowledgedBy"),
  acknowledgedAt: timestamp("acknowledgedAt"),
  acknowledgmentNote: varchar("acknowledgmentNote", { length: 2000 }),
}, table => ({
  masterEvidenceExportOwner: index("master_evidence_export_owner").on(table.ownerId, table.createdAt),
}));

/** Governed internal evidence packages assembled from register records; package state never certifies the underlying claims. */
export const evidencePackages = mysqlTable("evidence_packages", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  packageNumber: varchar("packageNumber", { length: 64 }).notNull().unique(),
  packageType: mysqlEnum("packageType", ["secure_document_service", "pqc_validation", "lattice_materials"]).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  version: varchar("version", { length: 32 }).notNull(),
  productLine: mysqlEnum("productLine", ["lattice", "materials", "cryptographic", "medical", "inspection", "secure_documents"]).notNull(),
  workflowStage: mysqlEnum("workflowStage", ["intake", "hashing", "provenance_review", "technical_review", "legal_review", "acknowledgment", "delivery_ready"]).default("intake").notNull(),
  status: mysqlEnum("status", ["draft", "review", "internal_ready", "blocked", "superseded"]).default("draft").notNull(),
  purpose: text("purpose").notNull(),
  evidenceGaps: json("evidenceGaps").notNull(),
  manifest: json("manifest").notNull(),
  packageHash: varchar("packageHash", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  evidencePackagesOwnerType: index("evidence_packages_owner_type").on(table.ownerId, table.packageType),
  evidencePackagesOwnerStatus: index("evidence_packages_owner_status").on(table.ownerId, table.status),
}));

/** Exact register-record membership for each governed package; this is a reference map, not a byte copy. */
export const evidencePackageItems = mysqlTable("evidence_package_items", {
  id: int("id").autoincrement().primaryKey(),
  packageId: int("packageId").notNull(),
  registerRecordId: int("registerRecordId").notNull(),
  itemRole: varchar("itemRole", { length: 64 }).notNull(),
  gapStatus: mysqlEnum("gapStatus", ["available", "metadata_only", "authorization_required", "unresolved"]).notNull(),
  note: text("note").notNull(),
  itemHash: varchar("itemHash", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  evidencePackageItemUnique: uniqueIndex("evidence_package_item_unique").on(table.packageId, table.registerRecordId),
  evidencePackageItemRegister: index("evidence_package_item_register").on(table.registerRecordId),
}));

/** Append-only audit trail for bounded read-only Ledger capability requests. */
export const ledgerAccessAudit = mysqlTable("ledger_access_audit", {
  id: int("id").autoincrement().primaryKey(),
  requestId: varchar("requestId", { length: 64 }).notNull().unique(),
  userId: int("userId").notNull(),
  conversationId: int("conversationId").notNull(),
  agentSlug: varchar("agentSlug", { length: 64 }).notNull(),
  operation: varchar("operation", { length: 64 }).notNull(),
  targetRecordId: int("targetRecordId"),
  targetArtifactId: int("targetArtifactId"),
  decision: mysqlEnum("decision", ["allowed", "denied", "error"]).notNull(),
  reasonCode: varchar("reasonCode", { length: 128 }).notNull(),
  retrievedCount: int("retrievedCount").default(0).notNull(),
  latencyMs: int("latencyMs").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Owner-created one-use code; the code itself is never stored. */
export const phonePairings = mysqlTable("phone_pairings", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  codeHash: varchar("codeHash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** The site stores only a token digest and a heartbeat, never the phone index. */
export const phoneDevices = mysqlTable("phone_devices", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull().unique(),
  lastSeenAt: timestamp("lastSeenAt"),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Only the bounded in-flight query and transient results cross the relay. */
export const phoneSearchRequests = mysqlTable("phone_search_requests", {
  id: varchar("id", { length: 36 }).primaryKey(),
  ownerId: int("ownerId").notNull(),
  deviceId: int("deviceId").notNull(),
  keyword: varchar("keyword", { length: 160 }).notNull(),
  status: mysqlEnum("status", ["pending", "dispatched", "answered"]).default("pending").notNull(),
  response: json("response"),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** One explicitly selected phone file is imported only on demand; no phone-wide index is stored here. */
export const phoneArtifactRequests = mysqlTable("phone_artifact_requests", {
  id: varchar("id", { length: 36 }).primaryKey(),
  ownerId: int("ownerId").notNull(),
  deviceId: int("deviceId").notNull(),
  relativePath: varchar("relativePath", { length: 512 }).notNull(),
  status: mysqlEnum("status", ["pending", "dispatched", "receiving", "answered", "failed"]).default("pending").notNull(),
  vaultDocumentId: int("vaultDocumentId"),
  expiresAt: timestamp("expiresAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Read-only continuity records from the original production Truth Tax verification ledger. */
export const historicalTruthTaxLedger = mysqlTable("historical_truth_tax_ledger", {
  id: int("id").autoincrement().primaryKey(),
  originalLedgerId: int("originalLedgerId").notNull().unique(),
  originalAgentId: int("originalAgentId"),
  agentId: int("agentId"),
  originalUserId: int("originalUserId"),
  userId: int("userId").notNull(),
  eventType: varchar("eventType", { length: 64 }).notNull(),
  amount: varchar("amount", { length: 64 }),
  cumulativeTotal: varchar("cumulativeTotal", { length: 64 }),
  sha256Proof: varchar("sha256Proof", { length: 64 }).notNull(),
  metadata: json("metadata"),
  sourceRef: varchar("sourceRef", { length: 512 }).notNull(),
  createdAt: timestamp("createdAt").notNull(),
});

/** Draft technical packages; statuses do not themselves release artifacts or execute agreements. */
export const licensePackages = mysqlTable("license_packages", {
  id: int("id").autoincrement().primaryKey(),
  sourceOpportunityId: int("sourceOpportunityId"),
  packageNumber: varchar("packageNumber", { length: 48 }).notNull().unique(),
  title: varchar("title", { length: 256 }).notNull(),
  purpose: mysqlEnum("licensePurpose", ["evaluation", "prototype_proof", "research", "commercial_license"]).notNull(),
  version: varchar("version", { length: 32 }).notNull(),
  licenseeName: varchar("licenseeName", { length: 256 }).notNull(),
  licenseeOrganization: varchar("licenseeOrganization", { length: 256 }).notNull(),
  licenseeEmail: varchar("licenseeEmail", { length: 320 }),
  permittedUse: text("permittedUse").notNull(),
  agreementReference: varchar("agreementReference", { length: 256 }),
  agreementStatus: mysqlEnum("agreementStatus", ["unreviewed", "counsel_reviewed", "executed"]).default("unreviewed").notNull(),
  status: mysqlEnum("licensePackageStatus", ["draft", "approved", "issued", "suspended", "revoked", "superseded"]).default("draft").notNull(),
  packageHash: varchar("packageHash", { length: 64 }).notNull(),
  manifestStatus: mysqlEnum("packageManifestStatus", ["open", "frozen"]).default("open").notNull(),
  manifestHash: varchar("manifestHash", { length: 64 }),
  manifestSnapshot: json("manifestSnapshot"),
  manifestFrozenBy: int("manifestFrozenBy"),
  manifestFrozenAt: timestamp("manifestFrozenAt"),
  supersedesPackageId: int("supersedesPackageId"),
  preparedBy: int("preparedBy").notNull(),
  approvedBy: int("approvedBy"),
  expiresAt: timestamp("expiresAt"),
  issuedAt: timestamp("issuedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Exact hash-linked Vault references; G-code approval requires a separate machine-specific record. */
export const licensePackageArtifacts = mysqlTable("license_package_artifacts", {
  id: int("id").autoincrement().primaryKey(),
  packageId: int("packageId").notNull(),
  vaultDocumentId: int("vaultDocumentId").notNull(),
  artifactRole: mysqlEnum("licenseArtifactRole", ["design", "specification", "drawing", "gcode", "simulation", "license_agreement", "test_protocol", "other"]).notNull(),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  version: varchar("version", { length: 32 }).notNull(),
  releaseStatus: mysqlEnum("artifactReleaseStatus", ["reference_only", "engineering_draft", "approved_for_prototype", "revoked"]).default("reference_only").notNull(),
  machineProfileRequired: boolean("machineProfileRequired").default(false).notNull(),
  addedBy: int("addedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Accountable start-to-finish work records. Completion requires verified Vault evidence and human review. */
export const licensePackageWorkItems = mysqlTable("license_package_work_items", {
  id: int("id").autoincrement().primaryKey(),
  packageId: int("packageId").notNull(),
  workCode: varchar("workCode", { length: 32 }).notNull(),
  sequence: int("sequence").notNull(),
  stage: mysqlEnum("packageWorkStage", ["intake", "design_control", "process_development", "build", "inspection", "testing", "disposition", "counsel", "release"]).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  responsibleRole: varchar("responsibleRole", { length: 256 }).notNull(),
  predecessorCodes: json("predecessorCodes").notNull(),
  requiredArtifactTypes: json("requiredArtifactTypes").notNull(),
  requiredPackageArtifactRoles: json("requiredPackageArtifactRoles").notNull(),
  completionCriteria: text("completionCriteria").notNull(),
  releaseImpact: mysqlEnum("packageWorkReleaseImpact", ["blocks_manifest", "blocks_prototype", "blocks_delivery", "advisory"]).notNull(),
  status: mysqlEnum("packageWorkStatus", ["planned", "ready", "in_progress", "evidence_submitted", "review_pending", "complete", "blocked", "waived"]).default("planned").notNull(),
  assignedToName: varchar("assignedToName", { length: 256 }),
  assignedToUserId: int("assignedToUserId"),
  assignedAt: timestamp("assignedAt"),
  executionReference: varchar("executionReference", { length: 512 }),
  evidenceVaultDocumentIds: json("evidenceVaultDocumentIds").notNull(),
  reviewDisposition: mysqlEnum("packageWorkReviewDisposition", ["unreviewed", "accepted", "requires_revision", "rejected", "not_applicable"]).default("unreviewed").notNull(),
  reviewerRole: varchar("reviewerRole", { length: 256 }),
  reviewerReference: varchar("reviewerReference", { length: 512 }),
  reviewNote: text("reviewNote"),
  reviewedBy: int("reviewedBy"),
  reviewedAt: timestamp("reviewedAt"),
  workItemHash: varchar("workItemHash", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => ({
  packageWorkCodeUnique: uniqueIndex("license_package_work_code_unique").on(table.packageId, table.workCode),
}));

/** Human-recorded transfer metadata only; no file portal, entitlement, or acceptance is created by this record. */
export const licensePackageDeliveries = mysqlTable("license_package_deliveries", {
  id: int("id").autoincrement().primaryKey(),
  licensePackageId: int("licensePackageId").notNull(),
  licensedPackageNumber: varchar("licensedPackageNumber", { length: 48 }).notNull(),
  licensedPackageVersion: varchar("licensedPackageVersion", { length: 32 }).notNull(),
  licensedPackageHash: varchar("licensedPackageHash", { length: 64 }).notNull(),
  packageManifestHash: varchar("packageManifestHash", { length: 64 }).notNull(),
  recipientName: varchar("recipientName", { length: 256 }).notNull(),
  recipientOrganization: varchar("recipientOrganization", { length: 256 }).notNull(),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  deliveryMethod: mysqlEnum("licenseDeliveryMethod", ["external_secure_transfer", "encrypted_storage_link", "physical_media", "other"]).notNull(),
  receiptReference: varchar("receiptReference", { length: 256 }).notNull(),
  deliveryNote: text("deliveryNote").notNull(),
  status: mysqlEnum("licenseDeliveryStatus", ["recorded", "receipt_confirmed", "cancelled"]).default("recorded").notNull(),
  recordedBy: int("recordedBy").notNull(),
  deliveredAt: timestamp("deliveredAt").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Third-party, non-production proof-of-concept engagements only. */
export const prototypeEngagements = mysqlTable("prototype_engagements", {
  id: int("id").autoincrement().primaryKey(),
  licensePackageId: int("licensePackageId").notNull(),
  licensedPackageNumber: varchar("licensedPackageNumber", { length: 48 }).notNull(),
  licensedPackageVersion: varchar("licensedPackageVersion", { length: 32 }).notNull(),
  licensedPackageHash: varchar("licensedPackageHash", { length: 64 }).notNull(),
  packageManifestHash: varchar("packageManifestHash", { length: 64 }).notNull(),
  approvedArtifactManifest: json("approvedArtifactManifest").notNull(),
  fabricatorOrganization: varchar("fabricatorOrganization", { length: 256 }).notNull(),
  fabricatorContact: varchar("fabricatorContact", { length: 256 }),
  fabricatorEmail: varchar("fabricatorEmail", { length: 320 }),
  purpose: text("purpose").notNull(),
  independentFabricator: boolean("independentFabricator").default(true).notNull(),
  productionScale: boolean("productionScale").default(false).notNull(),
  status: mysqlEnum("prototypeStatus", ["draft", "issued", "in_progress", "evidence_returned", "closed", "cancelled"]).default("draft").notNull(),
  termsAcknowledgedAt: timestamp("termsAcknowledgedAt"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Third-party submitted material; receipt does not establish validation or certification. */
export const prototypeEvidence = mysqlTable("prototype_evidence", {
  id: int("id").autoincrement().primaryKey(),
  prototypeEngagementId: int("prototypeEngagementId").notNull(),
  licensedPackageNumber: varchar("licensedPackageNumber", { length: 48 }).notNull(),
  licensedPackageVersion: varchar("licensedPackageVersion", { length: 32 }).notNull(),
  licensedPackageHash: varchar("licensedPackageHash", { length: 64 }).notNull(),
  packageManifestHash: varchar("packageManifestHash", { length: 64 }).notNull(),
  approvedArtifactManifest: json("approvedArtifactManifest").notNull(),
  vaultDocumentId: int("vaultDocumentId"),
  evidenceType: mysqlEnum("prototypeEvidenceType", ["machine_profile", "material_profile", "slicer_profile", "gcode", "build_report", "deviation_report", "photograph", "inspection", "physical_test", "simulation", "qualification", "regulatory", "other"]).notNull(),
  originatorOrganization: varchar("originatorOrganization", { length: 256 }).notNull(),
  fileName: varchar("fileName", { length: 512 }),
  sha256Hash: varchar("sha256Hash", { length: 64 }),
  summary: text("summary").notNull(),
  status: mysqlEnum("prototypeEvidenceStatus", ["submitted", "accepted_as_received", "requires_review", "rejected"]).default("submitted").notNull(),
  submittedBy: int("submittedBy").notNull(),
  reviewedBy: int("reviewedBy"),
  reviewedAt: timestamp("reviewedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** External or local work receipt only. The managed application does not execute these tools or validate their outputs. */
export const externalToolReceipts = mysqlTable("external_tool_receipts", {
  id: int("id").autoincrement().primaryKey(),
  receiptType: mysqlEnum("externalToolReceiptType", ["artifact_review", "cad", "mesh", "simulation", "slicing", "machine_review", "physical_test"]).notNull(),
  resultClassification: mysqlEnum("externalToolResultClassification", ["not_applicable", "simulation", "physical_test", "machine_review"]).notNull(),
  sourceVaultDocumentId: int("sourceVaultDocumentId").notNull(),
  sourceSha256Hash: varchar("sourceSha256Hash", { length: 64 }).notNull(),
  resultVaultDocumentId: int("resultVaultDocumentId"),
  resultSha256Hash: varchar("resultSha256Hash", { length: 64 }),
  inputManifest: json("inputManifest").notNull(),
  parameterManifest: json("parameterManifest").notNull(),
  toolName: varchar("toolName", { length: 256 }).notNull(),
  toolVendor: varchar("toolVendor", { length: 256 }).notNull(),
  toolVersion: varchar("toolVersion", { length: 128 }).notNull(),
  executionEnvironment: varchar("executionEnvironment", { length: 256 }).notNull(),
  executorOrganization: varchar("executorOrganization", { length: 256 }).notNull(),
  executorReference: varchar("executorReference", { length: 256 }).notNull(),
  logReference: varchar("logReference", { length: 512 }).notNull(),
  receiptHash: varchar("receiptHash", { length: 64 }).notNull(),
  status: mysqlEnum("externalToolReceiptStatus", ["declared", "submitted", "completed", "failed", "cancelled"]).default("declared").notNull(),
  recordedBy: int("recordedBy").notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Planned external work contract only; the managed application does not execute a tool or create an engineering output. */
export const engineeringJobContracts = mysqlTable("engineering_job_contracts", {
  id: int("id").autoincrement().primaryKey(),
  jobType: mysqlEnum("engineeringJobType", ["stl_generation", "stl_inspection", "mesh_analysis", "physics_simulation", "slicing", "post_processing", "gcode_machine_review"]).notNull(),
  sourceVaultDocumentId: int("sourceVaultDocumentId").notNull(),
  sourceSha256Hash: varchar("sourceSha256Hash", { length: 64 }).notNull(),
  geometryUnits: mysqlEnum("geometryUnits", ["millimeter", "centimeter", "meter", "inch", "foot", "other_declared"]).notNull(),
  intendedUse: text("intendedUse").notNull(),
  inputManifest: json("inputManifest").notNull(),
  parameterManifest: json("parameterManifest").notNull(),
  expectedToolName: varchar("expectedToolName", { length: 256 }).notNull(),
  expectedToolVersion: varchar("expectedToolVersion", { length: 128 }).notNull(),
  executorOrganization: varchar("executorOrganization", { length: 256 }).notNull(),
  status: mysqlEnum("engineeringJobStatus", ["planned", "externally_accepted", "receipt_recorded", "cancelled"]).default("planned").notNull(),
  externalToolReceiptId: int("externalToolReceiptId"),
  jobHash: varchar("jobHash", { length: 64 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Reproducibility metadata only; a simulation record is never a physical-test record or performance validation. */
export const simulationRecords = mysqlTable("simulation_records", {
  id: int("id").autoincrement().primaryKey(),
  engineeringJobContractId: int("engineeringJobContractId").notNull(),
  externalToolReceiptId: int("externalToolReceiptId").notNull(),
  geometryVaultDocumentId: int("geometryVaultDocumentId").notNull(),
  geometrySha256Hash: varchar("geometrySha256Hash", { length: 64 }).notNull(),
  materialVaultDocumentId: int("materialVaultDocumentId").notNull(),
  materialSha256Hash: varchar("materialSha256Hash", { length: 64 }).notNull(),
  solverName: varchar("solverName", { length: 256 }).notNull(),
  solverVersion: varchar("solverVersion", { length: 128 }).notNull(),
  modelName: varchar("modelName", { length: 256 }).notNull(),
  modelVersion: varchar("modelVersion", { length: 128 }).notNull(),
  modelRevision: varchar("modelRevision", { length: 128 }).notNull(),
  analysisType: varchar("analysisType", { length: 256 }).notNull(),
  boundaryConditionManifest: json("boundaryConditionManifest").notNull(),
  meshManifest: json("meshManifest").notNull(),
  convergenceManifest: json("convergenceManifest").notNull(),
  outputVaultDocumentId: int("outputVaultDocumentId"),
  outputSha256Hash: varchar("outputSha256Hash", { length: 64 }),
  uncertaintyStatement: text("uncertaintyStatement").notNull(),
  validationStatus: mysqlEnum("simulationValidationStatus", ["not_validated", "independent_review_pending", "review_recorded", "rejected"]).default("not_validated").notNull(),
  validationReference: varchar("validationReference", { length: 256 }),
  simulationHash: varchar("simulationHash", { length: 64 }).notNull(),
  recordedBy: int("recordedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Human review metadata for non-simulation external engineering outputs; receipt does not establish technical approval. */
export const engineeringOutputReviews = mysqlTable("engineering_output_reviews", {
  id: int("id").autoincrement().primaryKey(),
  engineeringJobContractId: int("engineeringJobContractId").notNull(),
  externalToolReceiptId: int("externalToolReceiptId").notNull(),
  jobHash: varchar("jobHash", { length: 64 }).notNull(),
  receiptHash: varchar("receiptHash", { length: 64 }).notNull(),
  receiptLogReference: varchar("receiptLogReference", { length: 512 }).notNull(),
  outputVaultDocumentId: int("outputVaultDocumentId").notNull(),
  outputSha256Hash: varchar("outputSha256Hash", { length: 64 }).notNull(),
  reviewerRole: varchar("reviewerRole", { length: 256 }).notNull(),
  reviewerReference: varchar("reviewerReference", { length: 256 }).notNull(),
  disposition: mysqlEnum("engineeringOutputDisposition", ["accepted_as_received", "requires_revision", "rejected"]).notNull(),
  caveats: text("caveats").notNull(),
  technicalApprovalGranted: boolean("technicalApprovalGranted").default(false).notNull(),
  reviewHash: varchar("reviewHash", { length: 64 }).notNull(),
  recordedBy: int("recordedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Browser-generated STL and receipt metadata; bytes remain client-downloadable or managed in object storage, never in database columns. */
export const stlGenerationReceipts = mysqlTable("stl_generation_receipts", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  sessionId: int("sessionId").notNull(),
  artifactFileName: varchar("artifactFileName", { length: 512 }).notNull(),
  artifactSha256Hash: varchar("artifactSha256Hash", { length: 64 }).notNull(),
  receiptFileName: varchar("receiptFileName", { length: 512 }).notNull(),
  receiptSha256Hash: varchar("receiptSha256Hash", { length: 64 }).notNull(),
  generatedAt: timestamp("generatedAt").notNull(),
  metadata: json("metadata").notNull(),
  generationHash: varchar("generationHash", { length: 64 }).notNull(),
  status: mysqlEnum("stlGenerationReceiptStatus", ["recorded", "superseded"]).default("recorded").notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  stlGenerationReceiptOwnerHashes: uniqueIndex("stl_generation_receipt_owner_hashes").on(table.ownerId, table.artifactSha256Hash, table.receiptSha256Hash),
}));

/** Confidential metadata-only register; protected IP substance remains in managed object storage and is never made public by this table. */
export const ipEvidenceRecords = mysqlTable("ip_evidence_records", {
  id: int("id").autoincrement().primaryKey(),
  subjectCategory: mysqlEnum("ipEvidenceSubjectCategory", ["dynamic_root", "filing_reference", "corporate_or_trust_record", "technical_ip", "other"]).notNull(),
  recordType: mysqlEnum("ipEvidenceRecordType", ["supplied_original", "owner_attestation", "corporate_record", "qualified_review", "other"]).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  opaqueReference: varchar("opaqueReference", { length: 256 }).notNull(),
  sourceOrganization: varchar("sourceOrganization", { length: 256 }).notNull(),
  vaultDocumentId: int("vaultDocumentId"),
  sha256Hash: varchar("sha256Hash", { length: 64 }),
  classification: mysqlEnum("ipEvidenceClassification", ["confidential", "restricted"]).default("confidential").notNull(),
  status: mysqlEnum("ipEvidenceStatus", ["recorded", "review_pending", "unresolved", "qualified_review_recorded", "rejected"]).default("recorded").notNull(),
  publicReleaseStatus: mysqlEnum("ipEvidencePublicReleaseStatus", ["not_authorized", "limited_authorization_recorded"]).default("not_authorized").notNull(),
  scopeStatement: text("scopeStatement").notNull(),
  qualifiedReviewerRole: varchar("qualifiedReviewerRole", { length: 256 }),
  qualifiedReviewReference: varchar("qualifiedReviewReference", { length: 256 }),
  qualifiedReviewNote: text("qualifiedReviewNote"),
  reviewedBy: int("reviewedBy"),
  reviewedAt: timestamp("reviewedAt"),
  recordHash: varchar("recordHash", { length: 64 }).notNull(),
  recordedBy: int("recordedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/** Authorization receipt only; no file transfer, publication, entitlement, or legal-effect mechanism is implemented. */
export const ipReleaseAuthorizations = mysqlTable("ip_release_authorizations", {
  id: int("id").autoincrement().primaryKey(),
  ipEvidenceRecordId: int("ipEvidenceRecordId").notNull(),
  audience: mysqlEnum("ipReleaseAudience", ["internal", "named_recipient", "public_statement"]).notNull(),
  audienceDetail: varchar("audienceDetail", { length: 512 }).notNull(),
  permittedStatement: text("permittedStatement").notNull(),
  authorizationReference: varchar("authorizationReference", { length: 512 }).notNull(),
  expiresAt: timestamp("expiresAt"),
  status: mysqlEnum("ipReleaseAuthorizationStatus", ["recorded", "revoked"]).default("recorded").notNull(),
  authorizationHash: varchar("authorizationHash", { length: 64 }).notNull(),
  authorizedBy: int("authorizedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  revokedAt: timestamp("revokedAt"),
});

/** Internal licensing interaction ledger; records summaries and hashes, never autonomous external sending or legal effect. */
export const licensingInteractions = mysqlTable("licensing_interactions", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  counterparty: varchar("counterparty", { length: 512 }).notNull(),
  direction: mysqlEnum("licensingInteractionDirection", ["inbound", "outbound_draft"]).notNull(),
  subject: varchar("subject", { length: 512 }),
  summary: text("summary").notNull(),
  contentHash: varchar("contentHash", { length: 64 }).notNull(),
  classification: mysqlEnum("licensingInteractionClassification", ["interest_or_discovery", "diligence_or_confidentiality", "commercial_discussion", "unclassified_inbound", "draft_only"]).notNull(),
  status: mysqlEnum("licensingInteractionStatus", ["received", "drafted", "chairman_review", "archived"]).default("received").notNull(),
  externalActionPerformed: boolean("externalActionPerformed").default(false).notNull(),
  sourceReference: varchar("sourceReference", { length: 512 }),
  recordedBy: int("recordedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

/** Machine-specific human review metadata only; application code permanently records productionReady as false. */
export const machineSpecificGcodeReviews = mysqlTable("machine_specific_gcode_reviews", {
  id: int("id").autoincrement().primaryKey(),
  engineeringJobContractId: int("engineeringJobContractId").notNull(),
  licensePackageArtifactId: int("licensePackageArtifactId").notNull(),
  gcodeVaultDocumentId: int("gcodeVaultDocumentId").notNull(),
  gcodeSha256Hash: varchar("gcodeSha256Hash", { length: 64 }).notNull(),
  machineProfileVaultDocumentId: int("machineProfileVaultDocumentId").notNull(),
  machineProfileSha256Hash: varchar("machineProfileSha256Hash", { length: 64 }).notNull(),
  materialProfileVaultDocumentId: int("materialProfileVaultDocumentId").notNull(),
  materialProfileSha256Hash: varchar("materialProfileSha256Hash", { length: 64 }).notNull(),
  slicerProfileVaultDocumentId: int("slicerProfileVaultDocumentId").notNull(),
  slicerProfileSha256Hash: varchar("slicerProfileSha256Hash", { length: 64 }).notNull(),
  safetyEnvelopeVaultDocumentId: int("safetyEnvelopeVaultDocumentId").notNull(),
  safetyEnvelopeSha256Hash: varchar("safetyEnvelopeSha256Hash", { length: 64 }).notNull(),
  dryRunVaultDocumentId: int("dryRunVaultDocumentId").notNull(),
  dryRunSha256Hash: varchar("dryRunSha256Hash", { length: 64 }).notNull(),
  machineIdentifier: varchar("machineIdentifier", { length: 256 }).notNull(),
  firmwareVersion: varchar("firmwareVersion", { length: 256 }).notNull(),
  toolingConfiguration: varchar("toolingConfiguration", { length: 512 }).notNull(),
  materialProfile: varchar("materialProfile", { length: 512 }).notNull(),
  slicerName: varchar("slicerName", { length: 256 }).notNull(),
  slicerVersion: varchar("slicerVersion", { length: 128 }).notNull(),
  postProcessor: varchar("postProcessor", { length: 256 }).notNull(),
  safetyEnvelope: text("safetyEnvelope").notNull(),
  qualifiedReviewerRole: varchar("qualifiedReviewerRole", { length: 256 }).notNull(),
  reviewReference: varchar("reviewReference", { length: 256 }).notNull(),
  reviewNote: text("reviewNote").notNull(),
  status: mysqlEnum("machineSpecificGcodeReviewStatus", ["recorded", "rejected"]).default("recorded").notNull(),
  productionReady: boolean("productionReady").default(false).notNull(),
  reviewHash: varchar("reviewHash", { length: 64 }).notNull(),
  recordedBy: int("recordedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Private intake namespace; isolated from historical/global Vault projections. */
export const clientIntakeSubmissions = mysqlTable('client_intake_submissions', {
  id: varchar('id', { length: 36 }).primaryKey(),
  ownerId: int('ownerId').notNull(),
  requestKey: varchar('requestKey', { length: 36 }).notNull(),
  fingerprint: varchar('fingerprint', { length: 64 }).notNull(),
  clientReference: varchar('clientReference', { length: 120 }).notNull(),
  tier: mysqlEnum('intakeTier', ['forensic', 'digital_thread', 'qualification']).notNull(),
  domain: mysqlEnum('intakeDomain', ['manufacturing', 'cryptology', 'general']).notNull(),
  fileName: varchar('fileName', { length: 180 }).notNull(),
  fileSizeBytes: int('fileSizeBytes').notNull(),
  artifactSha256: varchar('artifactSha256', { length: 64 }).notNull(),
  artifactStorageKey: varchar('artifactStorageKey', { length: 512 }).notNull(),
  manifestStorageKey: varchar('manifestStorageKey', { length: 512 }).notNull(),
  manifestSha256: varchar('manifestSha256', { length: 64 }).notNull(),
  manifest: json('manifest').notNull(), inventory: json('inventory').notNull(),
  warnings: json('warnings').notNull(), reviewerSlugs: json('reviewerSlugs').notNull(),
  manifestState: mysqlEnum('intakeManifestState', ['complete', 'incomplete']).notNull(),
  status: mysqlEnum('intakeStatus', ['pending_review']).default('pending_review').notNull(),
  receiptHash: varchar('receiptHash', { length: 64 }).notNull(),
  createdAtMs: bigint('createdAtMs', { mode: 'number' }).notNull(),
}, table => [uniqueIndex('client_intake_owner_request_unique').on(table.ownerId, table.requestKey)]);

/** Actual agent review activity, not qualification or release approval. */
export const clientIntakeEvaluations = mysqlTable('client_intake_evaluations', {
  id: varchar('id', { length: 36 }).primaryKey(), ownerId: int('ownerId').notNull(),
  submissionId: varchar('submissionId', { length: 36 }).notNull(), reviewerSlug: varchar('reviewerSlug', { length: 64 }).notNull(),
  sessionId: int('sessionId').notNull(), handoffId: int('handoffId').notNull(),
  state: mysqlEnum('intakeEvaluationState', ['running', 'completed', 'failed']).notNull(),
  runningOwnerId: int('runningOwnerId'),
  leaseToken: varchar('leaseToken', { length: 36 }).notNull(), leaseExpiresAtMs: bigint('leaseExpiresAtMs', { mode: 'number' }).notNull(),
  result: json('result'), responseSha256: varchar('responseSha256', { length: 64 }),
  failureCode: varchar('failureCode', { length: 64 }), createdAtMs: bigint('createdAtMs', { mode: 'number' }).notNull(),
  completedAtMs: bigint('completedAtMs', { mode: 'number' }),
}, table => [uniqueIndex('client_intake_evaluation_owner_recipient').on(table.ownerId, table.submissionId, table.reviewerSlug), uniqueIndex('client_intake_one_running_per_owner').on(table.runningOwnerId)]);

/** Automatic internal reviews; immutable intake receipts remain untouched. */
export const clientIntakeAutomation = mysqlTable('client_intake_automation', {
  ownerId: int('ownerId').primaryKey(),
  enabled: boolean('enabled').default(true).notNull(),
  shiftStartedAtMs: bigint('shiftStartedAtMs', { mode: 'number' }).notNull(),
  scheduleCronTaskUid: varchar('schedule_cron_task_uid', { length: 65 }).unique(),
  lastCallbackAtMs: bigint('lastCallbackAtMs', { mode: 'number' }),
});
export const clientIntakeReviewJobs = mysqlTable('client_intake_review_jobs', {
  id: varchar('id', { length: 36 }).primaryKey(),
  ownerId: int('ownerId').notNull(),
  submissionId: varchar('submissionId', { length: 36 }).notNull(),
  reviewerSlug: varchar('reviewerSlug', { length: 64 }).notNull(),
  ordinal: int('ordinal').notNull(),
  state: mysqlEnum('intakeReviewJobState', ['queued', 'running', 'completed', 'blocked']).default('queued').notNull(),
  attempts: int('attempts').default(0).notNull(),
  nextAttemptAtMs: bigint('nextAttemptAtMs', { mode: 'number' }).notNull(),
  leaseToken: varchar('leaseToken', { length: 36 }),
  leaseExpiresAtMs: bigint('leaseExpiresAtMs', { mode: 'number' }),
  runningOwnerId: int('runningOwnerId'),
  evaluationId: varchar('evaluationId', { length: 36 }),
  lastErrorCode: varchar('lastErrorCode', { length: 80 }),
  createdAtMs: bigint('createdAtMs', { mode: 'number' }).notNull(),
  completedAtMs: bigint('completedAtMs', { mode: 'number' }),
}, table => [
  uniqueIndex('intake_auto_job_recipient').on(table.ownerId, table.submissionId, table.reviewerSlug),
  uniqueIndex('intake_auto_job_one_running_owner').on(table.runningOwnerId),
]);


/**
 * Append-only staging records for recovered historical tables that do not have a
 * lossless current-table mapping. Sensitive fields are redacted before storage.
 */
export const historicalImportRecords = mysqlTable("historical_import_records", {
  id: int("id").autoincrement().primaryKey(),
  batchId: varchar("batchId", { length: 128 }).notNull(),
  ownerId: int("ownerId").notNull(),
  sourceArchive: varchar("sourceArchive", { length: 512 }).notNull(),
  sourceArchiveSha256: varchar("sourceArchiveSha256", { length: 64 }).notNull(),
  sourceTable: varchar("sourceTable", { length: 128 }).notNull(),
  sourceRowId: varchar("sourceRowId", { length: 128 }),
  sourceKey: varchar("sourceKey", { length: 256 }).notNull().unique(),
  evidenceKind: varchar("evidenceKind", { length: 64 }).notNull(),
  destinationTable: varchar("destinationTable", { length: 128 }),
  importStatus: varchar("importStatus", { length: 32 }).notNull(),
  recordHash: varchar("recordHash", { length: 64 }),
  recordData: json("recordData"),
  redactionStatus: varchar("redactionStatus", { length: 64 }).notNull(),
  sourceCreatedAt: timestamp("sourceCreatedAt"),
  sourceRef: varchar("sourceRef", { length: 512 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({
  historicalImportOwnerTableIdx: index("historical_import_owner_table_idx").on(table.ownerId, table.sourceTable),
}));
