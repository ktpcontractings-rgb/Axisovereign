CREATE TABLE `agent_collaboration_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`agentId1` int NOT NULL,
	`agentId2` int NOT NULL,
	`collaborationCount` int NOT NULL DEFAULT 0,
	`successfulCollaborations` int NOT NULL DEFAULT 0,
	`failedCollaborations` int NOT NULL DEFAULT 0,
	`collaborationSuccessRate` decimal(5,2) NOT NULL DEFAULT '0',
	`averageJointQualityScore` decimal(5,2),
	`lastCollaboratedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_collaboration_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`agentId` int NOT NULL,
	`documentTitle` varchar(512) NOT NULL,
	`documentType` enum('report','analysis','invoice','contract','whitepaper','proposal','audit','certification','custom') NOT NULL,
	`content` text NOT NULL,
	`contentFormat` enum('markdown','html','plain','json') NOT NULL DEFAULT 'markdown',
	`storageUrl` text,
	`storageKey` text,
	`sha256Hash` varchar(64) NOT NULL,
	`metadata` json,
	`docStatus` enum('draft','final','archived') NOT NULL DEFAULT 'draft',
	`downloadCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_performance_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`agentId` int NOT NULL,
	`totalTasksAssigned` int NOT NULL DEFAULT 0,
	`totalTasksCompleted` int NOT NULL DEFAULT 0,
	`totalTasksFailed` int NOT NULL DEFAULT 0,
	`successRate` decimal(5,2) NOT NULL DEFAULT '0',
	`averageProcessingTime` decimal(10,2),
	`averageAccuracy` decimal(5,2),
	`totalVerificationsApproved` int NOT NULL DEFAULT 0,
	`totalVerificationsRejected` int NOT NULL DEFAULT 0,
	`verificationApprovalRate` decimal(5,2) NOT NULL DEFAULT '0',
	`averageQualityScore` decimal(5,2),
	`specialtyFocus` varchar(256),
	`lastActiveAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_performance_metrics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_performance_trends` (
	`id` int AUTO_INCREMENT NOT NULL,
	`agentId` int NOT NULL,
	`date` timestamp NOT NULL,
	`tasksCompletedToday` int NOT NULL DEFAULT 0,
	`tasksFailedToday` int NOT NULL DEFAULT 0,
	`averageAccuracyToday` decimal(5,2),
	`averageProcessingTimeToday` decimal(10,2),
	`verificationApprovalsToday` int NOT NULL DEFAULT 0,
	`verificationRejectionsToday` int NOT NULL DEFAULT 0,
	`qualityScoreToday` decimal(5,2),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `agent_performance_trends_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_selection_preferences` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` varchar(255) NOT NULL,
	`sessionId` varchar(255) NOT NULL,
	`selectedAgents` json NOT NULL,
	`selectionMode` enum('all','specific','single') NOT NULL DEFAULT 'all',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_selection_preferences_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `agent_task_assignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`assignedBy` int NOT NULL,
	`assignedTo` int NOT NULL,
	`taskTitle` varchar(256) NOT NULL,
	`taskDescription` text NOT NULL,
	`taskType` enum('predictive_failure_analysis','adaptive_material_design','self_healing_optimization','operando_diagnostics','quantum_simulation','research_deliverable') NOT NULL,
	`priority` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
	`status` enum('assigned','in_progress','submitted','verified','completed','rejected') NOT NULL DEFAULT 'assigned',
	`dueDate` timestamp NOT NULL,
	`expectedDeliverables` text,
	`submittedDeliverables` text,
	`verificationNotes` text,
	`verifiedBy` int,
	`completionPercentage` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_task_assignments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `algorithm_verifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`quantumSimulationId` int NOT NULL,
	`verifiedBy` int,
	`quantumAlgorithm` varchar(128) NOT NULL,
	`classicalDFTResult` decimal(10,6) NOT NULL,
	`quantumResult` decimal(10,6) NOT NULL,
	`accuracyImprovement` decimal(10,2),
	`computationalSpeedup` decimal(10,2),
	`errorBars` text,
	`convergenceMetrics` text,
	`benchmarkNotes` text,
	`verificationStatus` enum('pending','approved','rejected','needs_revision') NOT NULL DEFAULT 'pending',
	`cryptographicHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `algorithm_verifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `contact_requests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(256) NOT NULL,
	`email` varchar(320) NOT NULL,
	`organization` varchar(256),
	`title` varchar(256),
	`requestType` enum('demo','nda','partnership','sbir','general') NOT NULL DEFAULT 'general',
	`message` text,
	`domain` varchar(128),
	`isFederal` boolean NOT NULL DEFAULT false,
	`status` enum('new','reviewed','contacted','archived') NOT NULL DEFAULT 'new',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `contact_requests_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`deliveryId` int NOT NULL,
	`eventType` enum('file_accessed','hash_verified','portal_opened','chat_initiated','agent_joined','question_asked','file_downloaded','delivery_completed') NOT NULL,
	`recipientIp` varchar(45),
	`recipientUserAgent` text,
	`details` json,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `delivery_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `document_templates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`agentId` int NOT NULL,
	`templateName` varchar(256) NOT NULL,
	`templateType` varchar(128) NOT NULL,
	`templateContent` text NOT NULL,
	`description` text,
	`placeholders` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `document_templates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `external_api_audit_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`apiKeyId` int NOT NULL,
	`action` enum('send_message','read_messages','stream_response','list_agents') NOT NULL,
	`sessionId` int,
	`requestBody` json,
	`responseStatus` int NOT NULL,
	`ipAddress` varchar(64),
	`userAgent` varchar(512),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `external_api_audit_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `external_api_keys` (
	`id` int AUTO_INCREMENT NOT NULL,
	`keyHash` varchar(64) NOT NULL,
	`keyPrefix` varchar(12) NOT NULL,
	`label` varchar(128) NOT NULL,
	`displayName` varchar(128) NOT NULL,
	`permissions` json,
	`rateLimit` int NOT NULL DEFAULT 30,
	`totalRequests` bigint NOT NULL DEFAULT 0,
	`lastUsedAt` timestamp,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `external_api_keys_id` PRIMARY KEY(`id`),
	CONSTRAINT `external_api_keys_keyHash_unique` UNIQUE(`keyHash`)
);
--> statement-breakpoint
CREATE TABLE `file_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`fileName` varchar(512) NOT NULL,
	`fileType` varchar(64) NOT NULL,
	`sha256Hash` varchar(64) NOT NULL,
	`deliveryToken` varchar(256) NOT NULL,
	`recipientName` varchar(256),
	`recipientEmail` varchar(320),
	`primaryAgent` varchar(128),
	`secondaryAgent` varchar(128),
	`portalUrl` text,
	`qrCodeUrl` text,
	`metadata` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`expiresAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `file_deliveries_id` PRIMARY KEY(`id`),
	CONSTRAINT `file_deliveries_deliveryToken_unique` UNIQUE(`deliveryToken`)
);
--> statement-breakpoint
CREATE TABLE `forensic_log` (
	`id` int AUTO_INCREMENT NOT NULL,
	`action` varchar(128) NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` int,
	`sha256Hash` varchar(64) NOT NULL,
	`previousHash` varchar(64),
	`performedBy` int,
	`agentId` int,
	`details` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `forensic_log_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `incomplete_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` varchar(255) NOT NULL,
	`sessionId` varchar(255) NOT NULL,
	`agentSlug` varchar(255) NOT NULL,
	`partialMessage` text NOT NULL,
	`fullPrompt` text,
	`status` enum('in_progress','interrupted','recovered','abandoned') NOT NULL DEFAULT 'interrupted',
	`attemptCount` int NOT NULL DEFAULT 0,
	`lastAttemptAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `incomplete_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invited_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`email` varchar(320) NOT NULL,
	`passwordHash` varchar(256) NOT NULL,
	`displayName` varchar(128),
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`isActive` boolean NOT NULL DEFAULT true,
	`mustChangePassword` boolean NOT NULL DEFAULT true,
	`invitedBy` varchar(128),
	`lastLoginAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `invited_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `invited_users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`invoiceNumber` varchar(32) NOT NULL,
	`clientName` varchar(256) NOT NULL,
	`clientOrg` varchar(256),
	`clientEmail` varchar(320),
	`serviceType` enum('forensic_monitoring','lattice_analysis','vibration_audit','vault_access','consulting','custom') NOT NULL,
	`description` text NOT NULL,
	`lineItems` json NOT NULL,
	`subtotal` decimal(12,2) NOT NULL,
	`taxRate` decimal(5,4) NOT NULL DEFAULT '0',
	`taxAmount` decimal(12,2) NOT NULL DEFAULT '0',
	`total` decimal(12,2) NOT NULL,
	`invoiceStatus` enum('draft','sent','paid','void') NOT NULL DEFAULT 'draft',
	`notes` text,
	`generatedByAgentId` int,
	`sha256Proof` varchar(64) NOT NULL,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `invoices_id` PRIMARY KEY(`id`),
	CONSTRAINT `invoices_invoiceNumber_unique` UNIQUE(`invoiceNumber`)
);
--> statement-breakpoint
CREATE TABLE `quantum_simulations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`agentId` int NOT NULL,
	`taskId` int,
	`simulationType` enum('dft_calculation','quantum_tunneling','entanglement_analysis','defect_evolution','phase_transition','self_healing_optimization') NOT NULL,
	`materialComposition` text NOT NULL,
	`operandoConditions` text NOT NULL,
	`quantumAlgorithm` varchar(128) NOT NULL,
	`classicalBenchmark` decimal(10,6),
	`quantumResult` decimal(10,6) NOT NULL,
	`errorMargin` decimal(10,6),
	`convergenceCriteria` text,
	`simulationOutput` text,
	`verificationStatus` enum('pending','verified','failed','inconclusive') NOT NULL DEFAULT 'pending',
	`archimedesHash` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `quantum_simulations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `session_context` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int NOT NULL,
	`topic` varchar(512) NOT NULL,
	`context` text NOT NULL,
	`agentIds` json,
	`lastMessageId` int,
	`messageCount` int NOT NULL DEFAULT 0,
	`metadata` json,
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `session_context_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `task_progress_updates` (
	`id` int AUTO_INCREMENT NOT NULL,
	`taskAssignmentId` int NOT NULL,
	`agentId` int NOT NULL,
	`progressPercentage` int NOT NULL,
	`statusMessage` text NOT NULL,
	`blockers` text,
	`nextMilestone` varchar(256),
	`estimatedCompletionDate` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `task_progress_updates_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `truth_tax_ledger` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventType` enum('vecp_savings','vault_fee','bridge_license','design_license','superbond_unit','decryption_key','custom') NOT NULL,
	`description` text NOT NULL,
	`grossAmount` decimal(12,2) NOT NULL,
	`royaltyRate` decimal(5,4),
	`royaltyAmount` decimal(12,2) NOT NULL,
	`relatedDocumentId` int,
	`validatedByAgentId` int,
	`sha256Proof` varchar(64) NOT NULL,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `truth_tax_ledger_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_files` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`fileName` varchar(512) NOT NULL,
	`fileType` varchar(64) NOT NULL,
	`fileSizeBytes` bigint NOT NULL,
	`sha256Hash` varchar(64) NOT NULL,
	`storageUrl` text NOT NULL,
	`storageKey` text NOT NULL,
	`description` text,
	`tags` json,
	`isPublic` boolean NOT NULL DEFAULT false,
	`downloadCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `user_files_id` PRIMARY KEY(`id`)
);
