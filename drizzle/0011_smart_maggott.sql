CREATE TABLE `agent_continuity_settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`recentStatementCount` int NOT NULL DEFAULT 4,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_continuity_settings_id` PRIMARY KEY(`id`),
	CONSTRAINT `agent_continuity_settings_ownerId_unique` UNIQUE(`ownerId`)
);
