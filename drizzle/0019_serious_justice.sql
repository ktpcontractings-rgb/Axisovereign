CREATE TABLE `master_evidence_register` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`registerVersion` varchar(32) NOT NULL,
	`sourceKind` varchar(64) NOT NULL,
	`sourceId` int NOT NULL,
	`sourceKey` varchar(160) NOT NULL,
	`title` varchar(512) NOT NULL,
	`evidenceLabel` enum('byte_integrity_verified_claim_unvalidated','previously_reviewed_byte_check_pending','source_provided_claim','open_evidence_gap') NOT NULL,
	`artifactVaultDocumentId` int,
	`sha256Hash` varchar(64),
	`sourceRef` varchar(512),
	`classification` varchar(64) NOT NULL,
	`notes` text NOT NULL,
	`entryHash` varchar(64) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `master_evidence_register_id` PRIMARY KEY(`id`),
	CONSTRAINT `master_evidence_source_version` UNIQUE(`ownerId`,`registerVersion`,`sourceKey`)
);
--> statement-breakpoint
CREATE INDEX `master_evidence_owner_version` ON `master_evidence_register` (`ownerId`,`registerVersion`);--> statement-breakpoint
CREATE INDEX `master_evidence_owner_label` ON `master_evidence_register` (`ownerId`,`evidenceLabel`);