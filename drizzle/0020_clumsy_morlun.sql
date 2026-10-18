CREATE TABLE `master_evidence_exports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`registerVersion` varchar(32) NOT NULL,
	`exportFormat` enum('csv','pdf') NOT NULL,
	`filterProductTrack` varchar(32),
	`filterRecordStatus` varchar(32),
	`filterEvidenceLabel` varchar(64),
	`recordCount` int NOT NULL,
	`registerHash` varchar(64) NOT NULL,
	`manifestHash` varchar(64) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`acknowledgedBy` int,
	`acknowledgedAt` timestamp,
	`acknowledgmentNote` varchar(2000),
	CONSTRAINT `master_evidence_exports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `master_evidence_register` ADD `productTrack` enum('lattice','materials','cryptographic','medical','inspection','secure_documents') DEFAULT 'secure_documents' NOT NULL;--> statement-breakpoint
ALTER TABLE `master_evidence_register` ADD `recordStatus` enum('active','superseded','duplicate','withdrawn','pending_review') DEFAULT 'pending_review' NOT NULL;--> statement-breakpoint
CREATE INDEX `master_evidence_export_owner` ON `master_evidence_exports` (`ownerId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `master_evidence_owner_track` ON `master_evidence_register` (`ownerId`,`productTrack`);--> statement-breakpoint
CREATE INDEX `master_evidence_owner_status` ON `master_evidence_register` (`ownerId`,`recordStatus`);