CREATE TABLE `licensing_interactions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`counterparty` varchar(512) NOT NULL,
	`licensingInteractionDirection` enum('inbound','outbound_draft') NOT NULL,
	`subject` varchar(512),
	`summary` text NOT NULL,
	`contentHash` varchar(64) NOT NULL,
	`licensingInteractionClassification` enum('interest_or_discovery','diligence_or_confidentiality','commercial_discussion','unclassified_inbound','draft_only') NOT NULL,
	`licensingInteractionStatus` enum('received','drafted','chairman_review','archived') NOT NULL DEFAULT 'received',
	`externalActionPerformed` boolean NOT NULL DEFAULT false,
	`sourceReference` varchar(512),
	`recordedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `licensing_interactions_id` PRIMARY KEY(`id`)
);
