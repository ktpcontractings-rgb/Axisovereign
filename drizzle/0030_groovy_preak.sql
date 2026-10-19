CREATE TABLE `evidence_package_items` (
	`id` int AUTO_INCREMENT NOT NULL,
	`packageId` int NOT NULL,
	`registerRecordId` int NOT NULL,
	`itemRole` varchar(64) NOT NULL,
	`gapStatus` enum('available','metadata_only','authorization_required','unresolved') NOT NULL,
	`note` text NOT NULL,
	`itemHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `evidence_package_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `evidence_package_item_unique` UNIQUE(`packageId`,`registerRecordId`)
);
--> statement-breakpoint
CREATE TABLE `evidence_packages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`packageNumber` varchar(64) NOT NULL,
	`packageType` enum('secure_document_service','pqc_validation','lattice_materials') NOT NULL,
	`title` varchar(256) NOT NULL,
	`version` varchar(32) NOT NULL,
	`productLine` enum('lattice','materials','cryptographic','medical','inspection','secure_documents') NOT NULL,
	`workflowStage` enum('intake','hashing','provenance_review','technical_review','legal_review','acknowledgment','delivery_ready') NOT NULL DEFAULT 'intake',
	`status` enum('draft','review','internal_ready','blocked','superseded') NOT NULL DEFAULT 'draft',
	`purpose` text NOT NULL,
	`evidenceGaps` json NOT NULL,
	`manifest` json NOT NULL,
	`packageHash` varchar(64) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `evidence_packages_id` PRIMARY KEY(`id`),
	CONSTRAINT `evidence_packages_packageNumber_unique` UNIQUE(`packageNumber`)
);
--> statement-breakpoint
CREATE INDEX `evidence_package_item_register` ON `evidence_package_items` (`registerRecordId`);--> statement-breakpoint
CREATE INDEX `evidence_packages_owner_type` ON `evidence_packages` (`ownerId`,`packageType`);--> statement-breakpoint
CREATE INDEX `evidence_packages_owner_status` ON `evidence_packages` (`ownerId`,`status`);