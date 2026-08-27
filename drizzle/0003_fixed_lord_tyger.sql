CREATE TABLE `boardroom_proposals` (
	`id` int AUTO_INCREMENT NOT NULL,
	`sessionId` int NOT NULL,
	`authorId` int NOT NULL,
	`statement` text NOT NULL,
	`context` text,
	`status` enum('recorded','withdrawn','archived') NOT NULL DEFAULT 'recorded',
	`statementHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `boardroom_proposals_id` PRIMARY KEY(`id`)
);
