CREATE TABLE `ledger_access_audit` (
	`id` int AUTO_INCREMENT NOT NULL,
	`requestId` varchar(64) NOT NULL,
	`userId` int NOT NULL,
	`conversationId` int NOT NULL,
	`agentSlug` varchar(64) NOT NULL,
	`operation` varchar(64) NOT NULL,
	`targetRecordId` int,
	`targetArtifactId` int,
	`decision` enum('allowed','denied','error') NOT NULL,
	`reasonCode` varchar(128) NOT NULL,
	`retrievedCount` int NOT NULL DEFAULT 0,
	`latencyMs` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ledger_access_audit_id` PRIMARY KEY(`id`),
	CONSTRAINT `ledger_access_audit_requestId_unique` UNIQUE(`requestId`)
);
