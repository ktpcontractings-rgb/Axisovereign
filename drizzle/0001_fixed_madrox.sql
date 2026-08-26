CREATE TABLE `agents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`slug` varchar(64) NOT NULL,
	`name` varchar(128) NOT NULL,
	`title` varchar(256) NOT NULL,
	`division` enum('command','assurance','infrastructure','engineering') NOT NULL,
	`specialty` text NOT NULL,
	`systemPrompt` text NOT NULL,
	`accent` varchar(16) NOT NULL,
	`status` enum('active','standby','offline') NOT NULL DEFAULT 'active',
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agents_id` PRIMARY KEY(`id`),
	CONSTRAINT `agents_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `boardroom_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`agentId` int,
	`userId` int,
	`role` enum('user','assistant','system') NOT NULL,
	`content` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `boardroom_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `boardroom_sessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(256) NOT NULL DEFAULT 'Boardroom Session',
	`isActive` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `boardroom_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `forensic_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`action` varchar(128) NOT NULL,
	`entityType` varchar(64) NOT NULL,
	`entityId` int,
	`hash` varchar(64) NOT NULL,
	`previousHash` varchar(64),
	`performedBy` int,
	`details` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `forensic_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `meeting_transcripts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(256) NOT NULL,
	`messageCount` int NOT NULL,
	`transcriptHash` varchar(64) NOT NULL,
	`previousTranscriptHash` varchar(64),
	`storageKey` text,
	`storageUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `meeting_transcripts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `truth_ledger_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`eventType` enum('vault_ingested','transcript_archived','verification','custom') NOT NULL,
	`description` text NOT NULL,
	`proofHash` varchar(64) NOT NULL,
	`relatedDocumentId` int,
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `truth_ledger_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vault_documents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fileName` varchar(512) NOT NULL,
	`fileType` varchar(128) NOT NULL,
	`fileSizeBytes` bigint NOT NULL,
	`sha256Hash` varchar(64) NOT NULL,
	`storageKey` text NOT NULL,
	`storageUrl` text NOT NULL,
	`classification` enum('internal','confidential','restricted') NOT NULL DEFAULT 'internal',
	`status` enum('pending','verified','rejected') NOT NULL DEFAULT 'pending',
	`metadata` json,
	`uploadedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `vault_documents_id` PRIMARY KEY(`id`)
);
