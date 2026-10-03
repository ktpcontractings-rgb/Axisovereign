CREATE TABLE `phone_devices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`name` varchar(80) NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`lastSeenAt` timestamp,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `phone_devices_id` PRIMARY KEY(`id`),
	CONSTRAINT `phone_devices_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `phone_pairings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`codeHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `phone_pairings_id` PRIMARY KEY(`id`),
	CONSTRAINT `phone_pairings_codeHash_unique` UNIQUE(`codeHash`)
);
--> statement-breakpoint
CREATE TABLE `phone_search_requests` (
	`id` varchar(36) NOT NULL,
	`ownerId` int NOT NULL,
	`deviceId` int NOT NULL,
	`keyword` varchar(160) NOT NULL,
	`status` enum('pending','dispatched','answered') NOT NULL DEFAULT 'pending',
	`response` json,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `phone_search_requests_id` PRIMARY KEY(`id`)
);
