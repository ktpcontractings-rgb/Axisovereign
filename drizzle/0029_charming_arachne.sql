CREATE TABLE `boardroom_agent_presence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`sessionId` int NOT NULL,
	`agentSlug` varchar(64) NOT NULL,
	`presenceStatus` enum('online','busy','idle','waiting','offline') NOT NULL,
	`detail` varchar(256),
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `boardroom_agent_presence_id` PRIMARY KEY(`id`),
	CONSTRAINT `boardroom_agent_presence_owner_session_agent` UNIQUE(`ownerId`,`sessionId`,`agentSlug`)
);
--> statement-breakpoint
CREATE INDEX `boardroom_agent_presence_owner_session_seen` ON `boardroom_agent_presence` (`ownerId`,`sessionId`,`lastSeenAt`);