CREATE TABLE `phone_artifact_requests` (
	`id` varchar(36) NOT NULL,
	`ownerId` int NOT NULL,
	`deviceId` int NOT NULL,
	`relativePath` varchar(512) NOT NULL,
	`status` enum('pending','dispatched','answered') NOT NULL DEFAULT 'pending',
	`vaultDocumentId` int,
	`expiresAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `phone_artifact_requests_id` PRIMARY KEY(`id`)
);
