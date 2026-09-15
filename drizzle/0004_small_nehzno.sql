CREATE TABLE `agent_collaboration_handoffs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`sessionId` int,
	`fromAgentSlug` varchar(64) NOT NULL,
	`toAgentSlug` varchar(64) NOT NULL,
	`collaborationType` enum('handoff','challenge','synthesis','escalation','summon') NOT NULL,
	`objective` text NOT NULL,
	`packet` longtext NOT NULL,
	`handoffStatus` enum('proposed','accepted','completed','declined','blocked') NOT NULL DEFAULT 'proposed',
	`handoffHash` varchar(64) NOT NULL,
	`sourceRef` varchar(512),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `agent_collaboration_handoffs_id` PRIMARY KEY(`id`)
);
