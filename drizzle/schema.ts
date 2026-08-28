import {
  bigint,
  boolean,
  decimal,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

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

export const agents = mysqlTable("agents", {
  id: int("id").autoincrement().primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 128 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  division: mysqlEnum("division", ["command", "legal", "assurance", "infrastructure", "engineering"]).notNull(),
  specialty: text("specialty").notNull(),
  systemPrompt: text("systemPrompt").notNull(),
  accent: varchar("accent", { length: 16 }).notNull(),
  status: mysqlEnum("status", ["active", "standby", "offline"]).default("active").notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const boardroomSessions = mysqlTable("boardroom_sessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 256 }).default("Boardroom Session").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const boardroomMessages = mysqlTable("boardroom_messages", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  agentId: int("agentId"),
  userId: int("userId"),
  role: mysqlEnum("role", ["user", "assistant", "system"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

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

export const vaultDocuments = mysqlTable("vault_documents", {
  id: int("id").autoincrement().primaryKey(),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  fileType: varchar("fileType", { length: 128 }).notNull(),
  fileSizeBytes: bigint("fileSizeBytes", { mode: "number" }).notNull(),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  storageKey: text("storageKey").notNull(),
  storageUrl: text("storageUrl").notNull(),
  classification: mysqlEnum("classification", ["internal", "confidential", "restricted"]).default("internal").notNull(),
  status: mysqlEnum("status", ["pending", "verified", "rejected"]).default("pending").notNull(),
  metadata: json("metadata"),
  uploadedBy: int("uploadedBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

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
  sessionId: int("sessionId").notNull(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  messageCount: int("messageCount").notNull(),
  transcriptHash: varchar("transcriptHash", { length: 64 }).notNull(),
  previousTranscriptHash: varchar("previousTranscriptHash", { length: 64 }),
  storageKey: text("storageKey"),
  storageUrl: text("storageUrl"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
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

// Recreated compatibility surface from the verified sanitized source archive.
// These tables are intentionally empty and are not seeded with prior users,
// credentials, records, or uploads.
export const truthTaxLedger = mysqlTable("truth_tax_ledger", {
  id: int("id").autoincrement().primaryKey(),
  eventType: mysqlEnum("eventType", ["vecp_savings", "vault_fee", "bridge_license", "design_license", "superbond_unit", "decryption_key", "custom"]).notNull(),
  description: text("description").notNull(),
  grossAmount: decimal("grossAmount", { precision: 12, scale: 2 }).notNull(),
  royaltyRate: decimal("royaltyRate", { precision: 5, scale: 4 }),
  royaltyAmount: decimal("royaltyAmount", { precision: 12, scale: 2 }).notNull(),
  relatedDocumentId: int("relatedDocumentId"),
  validatedByAgentId: int("validatedByAgentId"),
  sha256Proof: varchar("sha256Proof", { length: 64 }).notNull(),
  metadata: json("metadata"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const forensicLog = mysqlTable("forensic_log", {
  id: int("id").autoincrement().primaryKey(),
  action: varchar("action", { length: 128 }).notNull(),
  entityType: varchar("entityType", { length: 64 }).notNull(),
  entityId: int("entityId"),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  previousHash: varchar("previousHash", { length: 64 }),
  performedBy: int("performedBy"),
  agentId: int("agentId"),
  details: json("details"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const invitedUsers = mysqlTable("invited_users", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 256 }).notNull(),
  displayName: varchar("displayName", { length: 128 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  mustChangePassword: boolean("mustChangePassword").default(true).notNull(),
  invitedBy: varchar("invitedBy", { length: 128 }),
  lastLoginAt: timestamp("lastLoginAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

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

export const invoices = mysqlTable("invoices", {
  id: int("id").autoincrement().primaryKey(),
  invoiceNumber: varchar("invoiceNumber", { length: 32 }).notNull().unique(),
  clientName: varchar("clientName", { length: 256 }).notNull(),
  clientOrg: varchar("clientOrg", { length: 256 }),
  clientEmail: varchar("clientEmail", { length: 320 }),
  serviceType: mysqlEnum("serviceType", ["forensic_monitoring", "lattice_analysis", "vibration_audit", "vault_access", "consulting", "custom"]).notNull(),
  description: text("description").notNull(),
  lineItems: json("lineItems").notNull(),
  subtotal: decimal("subtotal", { precision: 12, scale: 2 }).notNull(),
  taxRate: decimal("taxRate", { precision: 5, scale: 4 }).default("0").notNull(),
  taxAmount: decimal("taxAmount", { precision: 12, scale: 2 }).default("0").notNull(),
  total: decimal("total", { precision: 12, scale: 2 }).notNull(),
  status: mysqlEnum("invoiceStatus", ["draft", "sent", "paid", "void"]).default("draft").notNull(),
  notes: text("notes"),
  generatedByAgentId: int("generatedByAgentId"),
  sha256Proof: varchar("sha256Proof", { length: 64 }).notNull(),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const externalApiKeys = mysqlTable("external_api_keys", {
  id: int("id").autoincrement().primaryKey(),
  keyHash: varchar("keyHash", { length: 64 }).notNull().unique(),
  keyPrefix: varchar("keyPrefix", { length: 12 }).notNull(),
  label: varchar("label", { length: 128 }).notNull(),
  displayName: varchar("displayName", { length: 128 }).notNull(),
  permissions: json("permissions"),
  rateLimit: int("rateLimit").default(30).notNull(),
  totalRequests: bigint("totalRequests", { mode: "number" }).default(0).notNull(),
  lastUsedAt: timestamp("lastUsedAt"),
  isActive: boolean("isActive").default(true).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const externalApiAuditLog = mysqlTable("external_api_audit_log", {
  id: int("id").autoincrement().primaryKey(),
  apiKeyId: int("apiKeyId").notNull(),
  action: mysqlEnum("action", ["send_message", "read_messages", "stream_response", "list_agents"]).notNull(),
  sessionId: int("sessionId"),
  requestBody: json("requestBody"),
  responseStatus: int("responseStatus").notNull(),
  ipAddress: varchar("ipAddress", { length: 64 }),
  userAgent: varchar("userAgent", { length: 512 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const userFiles = mysqlTable("user_files", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  fileType: varchar("fileType", { length: 64 }).notNull(),
  fileSizeBytes: bigint("fileSizeBytes", { mode: "number" }).notNull(),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  storageUrl: text("storageUrl").notNull(),
  storageKey: text("storageKey").notNull(),
  description: text("description"),
  tags: json("tags"),
  isPublic: boolean("isPublic").default(false).notNull(),
  downloadCount: int("downloadCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const agentDocuments = mysqlTable("agent_documents", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  agentId: int("agentId").notNull(),
  documentTitle: varchar("documentTitle", { length: 512 }).notNull(),
  documentType: mysqlEnum("documentType", ["report", "analysis", "invoice", "contract", "whitepaper", "proposal", "audit", "certification", "custom"]).notNull(),
  content: text("content").notNull(),
  contentFormat: mysqlEnum("contentFormat", ["markdown", "html", "plain", "json"]).default("markdown").notNull(),
  storageUrl: text("storageUrl"),
  storageKey: text("storageKey"),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  metadata: json("metadata"),
  status: mysqlEnum("docStatus", ["draft", "final", "archived"]).default("draft").notNull(),
  downloadCount: int("downloadCount").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const documentTemplates = mysqlTable("document_templates", {
  id: int("id").autoincrement().primaryKey(),
  agentId: int("agentId").notNull(),
  templateName: varchar("templateName", { length: 256 }).notNull(),
  templateType: varchar("templateType", { length: 128 }).notNull(),
  templateContent: text("templateContent").notNull(),
  description: text("description"),
  placeholders: json("placeholders"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const sessionContext = mysqlTable("session_context", {
  id: int("id").autoincrement().primaryKey(),
  sessionId: int("sessionId").notNull(),
  userId: int("userId").notNull(),
  topic: varchar("topic", { length: 512 }).notNull(),
  context: text("context").notNull(),
  agentIds: json("agentIds"),
  lastMessageId: int("lastMessageId"),
  messageCount: int("messageCount").default(0).notNull(),
  metadata: json("metadata"),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const fileDeliveries = mysqlTable("file_deliveries", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  fileName: varchar("fileName", { length: 512 }).notNull(),
  fileType: varchar("fileType", { length: 64 }).notNull(),
  sha256Hash: varchar("sha256Hash", { length: 64 }).notNull(),
  deliveryToken: varchar("deliveryToken", { length: 256 }).notNull().unique(),
  recipientName: varchar("recipientName", { length: 256 }),
  recipientEmail: varchar("recipientEmail", { length: 320 }),
  primaryAgent: varchar("primaryAgent", { length: 128 }),
  secondaryAgent: varchar("secondaryAgent", { length: 128 }),
  portalUrl: text("portalUrl"),
  qrCodeUrl: text("qrCodeUrl"),
  metadata: json("metadata"),
  isActive: boolean("isActive").default(true).notNull(),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const deliveryEvents = mysqlTable("delivery_events", {
  id: int("id").autoincrement().primaryKey(),
  deliveryId: int("deliveryId").notNull(),
  eventType: mysqlEnum("eventType", ["file_accessed", "hash_verified", "portal_opened", "chat_initiated", "agent_joined", "question_asked", "file_downloaded", "delivery_completed"]).notNull(),
  recipientIp: varchar("recipientIp", { length: 45 }),
  recipientUserAgent: text("recipientUserAgent"),
  details: json("details"),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
});

export const licensePackages = mysqlTable("license_packages", {
  id: int("id").autoincrement().primaryKey(),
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
  supersedesPackageId: int("supersedesPackageId"),
  preparedBy: int("preparedBy").notNull(),
  approvedBy: int("approvedBy"),
  expiresAt: timestamp("expiresAt"),
  issuedAt: timestamp("issuedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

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

export const prototypeEngagements = mysqlTable("prototype_engagements", {
  id: int("id").autoincrement().primaryKey(),
  licensePackageId: int("licensePackageId").notNull(),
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

export const prototypeEvidence = mysqlTable("prototype_evidence", {
  id: int("id").autoincrement().primaryKey(),
  prototypeEngagementId: int("prototypeEngagementId").notNull(),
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

export const agentSelectionPreferences = mysqlTable("agent_selection_preferences", {
  id: int("id").autoincrement().primaryKey(),
  userId: varchar("userId", { length: 255 }).notNull(),
  sessionId: varchar("sessionId", { length: 255 }).notNull(),
  selectedAgents: json("selectedAgents").notNull(),
  selectionMode: mysqlEnum("selectionMode", ["all", "specific", "single"]).default("all").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export const incompleteMessages = mysqlTable("incomplete_messages", {
  id: int("id").autoincrement().primaryKey(),
  userId: varchar("userId", { length: 255 }).notNull(),
  sessionId: varchar("sessionId", { length: 255 }).notNull(),
  agentSlug: varchar("agentSlug", { length: 255 }).notNull(),
  partialMessage: text("partialMessage").notNull(),
  fullPrompt: text("fullPrompt"),
  status: mysqlEnum("status", ["in_progress", "interrupted", "recovered", "abandoned"]).default("interrupted").notNull(),
  attemptCount: int("attemptCount").default(0).notNull(),
  lastAttemptAt: timestamp("lastAttemptAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export const quantumSimulations = mysqlTable("quantum_simulations", {
  id: int("id").autoincrement().primaryKey(),
  agentId: int("agentId").notNull(),
  taskId: int("taskId"),
  simulationType: mysqlEnum("simulationType", ["dft_calculation", "quantum_tunneling", "entanglement_analysis", "defect_evolution", "phase_transition", "self_healing_optimization"]).notNull(),
  materialComposition: text("materialComposition").notNull(),
  operandoConditions: text("operandoConditions").notNull(),
  quantumAlgorithm: varchar("quantumAlgorithm", { length: 128 }).notNull(),
  classicalBenchmark: decimal("classicalBenchmark", { precision: 10, scale: 6 }),
  quantumResult: decimal("quantumResult", { precision: 10, scale: 6 }).notNull(),
  errorMargin: decimal("errorMargin", { precision: 10, scale: 6 }),
  convergenceCriteria: text("convergenceCriteria"),
  simulationOutput: text("simulationOutput"),
  verificationStatus: mysqlEnum("verificationStatus", ["pending", "verified", "failed", "inconclusive"]).default("pending").notNull(),
  archimedesHash: varchar("archimedesHash", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export const algorithmVerifications = mysqlTable("algorithm_verifications", {
  id: int("id").autoincrement().primaryKey(),
  quantumSimulationId: int("quantumSimulationId").notNull(),
  verifiedBy: int("verifiedBy"),
  quantumAlgorithm: varchar("quantumAlgorithm", { length: 128 }).notNull(),
  classicalDFTResult: decimal("classicalDFTResult", { precision: 10, scale: 6 }).notNull(),
  quantumResult: decimal("quantumResult", { precision: 10, scale: 6 }).notNull(),
  accuracyImprovement: decimal("accuracyImprovement", { precision: 10, scale: 2 }),
  computationalSpeedup: decimal("computationalSpeedup", { precision: 10, scale: 2 }),
  errorBars: text("errorBars"),
  convergenceMetrics: text("convergenceMetrics"),
  benchmarkNotes: text("benchmarkNotes"),
  verificationStatus: mysqlEnum("verificationStatus", ["pending", "approved", "rejected", "needs_revision"]).default("pending").notNull(),
  cryptographicHash: varchar("cryptographicHash", { length: 64 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export const agentTaskAssignments = mysqlTable("agent_task_assignments", {
  id: int("id").autoincrement().primaryKey(),
  assignedBy: int("assignedBy").notNull(),
  assignedTo: int("assignedTo").notNull(),
  taskTitle: varchar("taskTitle", { length: 256 }).notNull(),
  taskDescription: text("taskDescription").notNull(),
  taskType: mysqlEnum("taskType", ["predictive_failure_analysis", "adaptive_material_design", "self_healing_optimization", "operando_diagnostics", "quantum_simulation", "research_deliverable"]).notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  status: mysqlEnum("status", ["assigned", "in_progress", "submitted", "verified", "completed", "rejected"]).default("assigned").notNull(),
  dueDate: timestamp("dueDate").notNull(),
  expectedDeliverables: text("expectedDeliverables"),
  submittedDeliverables: text("submittedDeliverables"),
  verificationNotes: text("verificationNotes"),
  verifiedBy: int("verifiedBy"),
  completionPercentage: int("completionPercentage").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export const taskProgressUpdates = mysqlTable("task_progress_updates", {
  id: int("id").autoincrement().primaryKey(),
  taskAssignmentId: int("taskAssignmentId").notNull(),
  agentId: int("agentId").notNull(),
  progressPercentage: int("progressPercentage").notNull(),
  statusMessage: text("statusMessage").notNull(),
  blockers: text("blockers"),
  nextMilestone: varchar("nextMilestone", { length: 256 }),
  estimatedCompletionDate: timestamp("estimatedCompletionDate"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const agentPerformanceMetrics = mysqlTable("agent_performance_metrics", {
  id: int("id").autoincrement().primaryKey(),
  agentId: int("agentId").notNull(),
  totalTasksAssigned: int("totalTasksAssigned").default(0).notNull(),
  totalTasksCompleted: int("totalTasksCompleted").default(0).notNull(),
  totalTasksFailed: int("totalTasksFailed").default(0).notNull(),
  successRate: decimal("successRate", { precision: 5, scale: 2 }).default("0").notNull(),
  averageProcessingTime: decimal("averageProcessingTime", { precision: 10, scale: 2 }),
  averageAccuracy: decimal("averageAccuracy", { precision: 5, scale: 2 }),
  totalVerificationsApproved: int("totalVerificationsApproved").default(0).notNull(),
  totalVerificationsRejected: int("totalVerificationsRejected").default(0).notNull(),
  verificationApprovalRate: decimal("verificationApprovalRate", { precision: 5, scale: 2 }).default("0").notNull(),
  averageQualityScore: decimal("averageQualityScore", { precision: 5, scale: 2 }),
  specialtyFocus: varchar("specialtyFocus", { length: 256 }),
  lastActiveAt: timestamp("lastActiveAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export const agentPerformanceTrends = mysqlTable("agent_performance_trends", {
  id: int("id").autoincrement().primaryKey(),
  agentId: int("agentId").notNull(),
  date: timestamp("date").notNull(),
  tasksCompletedToday: int("tasksCompletedToday").default(0).notNull(),
  tasksFailedToday: int("tasksFailedToday").default(0).notNull(),
  averageAccuracyToday: decimal("averageAccuracyToday", { precision: 5, scale: 2 }),
  averageProcessingTimeToday: decimal("averageProcessingTimeToday", { precision: 10, scale: 2 }),
  verificationApprovalsToday: int("verificationApprovalsToday").default(0).notNull(),
  verificationRejectionsToday: int("verificationRejectionsToday").default(0).notNull(),
  qualityScoreToday: decimal("qualityScoreToday", { precision: 5, scale: 2 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const agentCollaborationMetrics = mysqlTable("agent_collaboration_metrics", {
  id: int("id").autoincrement().primaryKey(),
  agentId1: int("agentId1").notNull(),
  agentId2: int("agentId2").notNull(),
  collaborationCount: int("collaborationCount").default(0).notNull(),
  successfulCollaborations: int("successfulCollaborations").default(0).notNull(),
  failedCollaborations: int("failedCollaborations").default(0).notNull(),
  collaborationSuccessRate: decimal("collaborationSuccessRate", { precision: 5, scale: 2 }).default("0").notNull(),
  averageJointQualityScore: decimal("averageJointQualityScore", { precision: 5, scale: 2 }),
  lastCollaboratedAt: timestamp("lastCollaboratedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").onUpdateNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
