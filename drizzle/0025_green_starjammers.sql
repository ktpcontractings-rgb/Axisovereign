CREATE TABLE `master_evidence_resolution_queue` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`registerRecordId` int NOT NULL,
	`sourceKey` varchar(160) NOT NULL,
	`title` varchar(512) NOT NULL,
	`productLine` enum('lattice','materials','cryptographic','medical','inspection','secure_documents') NOT NULL,
	`queueReason` enum('metadata_only','authorization_required') NOT NULL,
	`artifactVaultDocumentId` int,
	`artifactResolution` enum('metadata_only','authorization_required_metadata') NOT NULL,
	`resolutionQueueStatus` enum('queued','in_progress','resolved','blocked') NOT NULL DEFAULT 'queued',
	`queueHash` varchar(64) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `master_evidence_resolution_queue_id` PRIMARY KEY(`id`),
	CONSTRAINT `master_evidence_resolution_owner_record` UNIQUE(`ownerId`,`registerRecordId`)
);
--> statement-breakpoint
CREATE INDEX `master_evidence_resolution_owner_status` ON `master_evidence_resolution_queue` (`ownerId`,`resolutionQueueStatus`);--> statement-breakpoint
CREATE INDEX `master_evidence_resolution_owner_reason` ON `master_evidence_resolution_queue` (`ownerId`,`queueReason`);