CREATE TABLE `vault_archive_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`vaultDocumentId` int NOT NULL,
	`archivePath` varchar(1024) NOT NULL,
	`sourceType` varchar(64) NOT NULL,
	`channelName` varchar(256),
	`authorName` varchar(256),
	`messageTimestamp` timestamp,
	`externalMessageId` varchar(128),
	`content` longtext NOT NULL,
	`contentHash` varchar(64) NOT NULL,
	`metadata` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `vault_archive_entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `vault_archive_entry_owner_doc_hash` UNIQUE(`ownerId`,`vaultDocumentId`,`contentHash`)
);
