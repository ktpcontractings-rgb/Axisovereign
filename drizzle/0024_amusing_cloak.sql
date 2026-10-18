CREATE TABLE `historical_evidence_artifact_links` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`registerRecordId` int NOT NULL,
	`historicalSourceKey` varchar(160) NOT NULL,
	`historicalOriginalRecordId` varchar(128),
	`artifactVaultDocumentId` int,
	`artifactReference` varchar(512),
	`relationType` enum('attached_artifact','source_reference','digest_reference','duplicate_identity','no_artifact_link') NOT NULL,
	`resolution` enum('managed_bytes_available','authorization_required_metadata','historical_text_preserved','metadata_only','duplicate_identity','unresolved_source','not_applicable') NOT NULL,
	`linkHash` varchar(64) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `historical_evidence_artifact_links_id` PRIMARY KEY(`id`),
	CONSTRAINT `historical_evidence_claim_link` UNIQUE(`ownerId`,`registerRecordId`)
);
--> statement-breakpoint
ALTER TABLE `master_evidence_register` ADD `sourceOriginalRecordId` varchar(128);--> statement-breakpoint
ALTER TABLE `master_evidence_register` ADD `sourceOccurredAt` timestamp;--> statement-breakpoint
ALTER TABLE `master_evidence_register` ADD `artifactResolution` enum('managed_bytes_available','authorization_required_metadata','historical_text_preserved','metadata_only','duplicate_identity','unresolved_source','not_applicable') DEFAULT 'not_applicable' NOT NULL;--> statement-breakpoint
CREATE INDEX `historical_evidence_artifact_lookup` ON `historical_evidence_artifact_links` (`ownerId`,`artifactVaultDocumentId`);--> statement-breakpoint
CREATE INDEX `master_evidence_owner_historical_date` ON `master_evidence_register` (`ownerId`,`sourceOccurredAt`);