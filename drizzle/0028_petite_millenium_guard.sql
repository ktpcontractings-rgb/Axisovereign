CREATE TABLE `boardroom_socket_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`sessionId` int NOT NULL,
	`eventType` varchar(64) NOT NULL,
	`label` varchar(128) NOT NULL,
	`detail` text NOT NULL,
	`agentSlug` varchar(64),
	`relatedHandoffId` int,
	`evidenceRef` varchar(512),
	`eventHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `boardroom_socket_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `boardroom_socket_events_owner_session_created` ON `boardroom_socket_events` (`ownerId`,`sessionId`,`createdAt`);