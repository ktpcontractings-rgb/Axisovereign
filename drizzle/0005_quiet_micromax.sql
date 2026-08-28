CREATE TABLE `license_package_artifacts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`packageId` int NOT NULL,
	`vaultDocumentId` int NOT NULL,
	`licenseArtifactRole` enum('design','specification','drawing','gcode','simulation','license_agreement','test_protocol','other') NOT NULL,
	`fileName` varchar(512) NOT NULL,
	`sha256Hash` varchar(64) NOT NULL,
	`version` varchar(32) NOT NULL,
	`artifactReleaseStatus` enum('reference_only','engineering_draft','approved_for_prototype','revoked') NOT NULL DEFAULT 'reference_only',
	`machineProfileRequired` boolean NOT NULL DEFAULT false,
	`addedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `license_package_artifacts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `license_packages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`packageNumber` varchar(48) NOT NULL,
	`title` varchar(256) NOT NULL,
	`licensePurpose` enum('evaluation','prototype_proof','research','commercial_license') NOT NULL,
	`version` varchar(32) NOT NULL,
	`licenseeName` varchar(256) NOT NULL,
	`licenseeOrganization` varchar(256) NOT NULL,
	`licenseeEmail` varchar(320),
	`permittedUse` text NOT NULL,
	`agreementReference` varchar(256),
	`agreementStatus` enum('unreviewed','counsel_reviewed','executed') NOT NULL DEFAULT 'unreviewed',
	`licensePackageStatus` enum('draft','approved','issued','suspended','revoked','superseded') NOT NULL DEFAULT 'draft',
	`packageHash` varchar(64) NOT NULL,
	`supersedesPackageId` int,
	`preparedBy` int NOT NULL,
	`approvedBy` int,
	`expiresAt` timestamp,
	`issuedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `license_packages_id` PRIMARY KEY(`id`),
	CONSTRAINT `license_packages_packageNumber_unique` UNIQUE(`packageNumber`)
);
--> statement-breakpoint
CREATE TABLE `prototype_engagements` (
	`id` int AUTO_INCREMENT NOT NULL,
	`licensePackageId` int NOT NULL,
	`fabricatorOrganization` varchar(256) NOT NULL,
	`fabricatorContact` varchar(256),
	`fabricatorEmail` varchar(320),
	`purpose` text NOT NULL,
	`independentFabricator` boolean NOT NULL DEFAULT true,
	`productionScale` boolean NOT NULL DEFAULT false,
	`prototypeStatus` enum('draft','issued','in_progress','evidence_returned','closed','cancelled') NOT NULL DEFAULT 'draft',
	`termsAcknowledgedAt` timestamp,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `prototype_engagements_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `prototype_evidence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`prototypeEngagementId` int NOT NULL,
	`vaultDocumentId` int,
	`prototypeEvidenceType` enum('machine_profile','material_profile','slicer_profile','gcode','build_report','deviation_report','photograph','inspection','physical_test','simulation','qualification','regulatory','other') NOT NULL,
	`originatorOrganization` varchar(256) NOT NULL,
	`fileName` varchar(512),
	`sha256Hash` varchar(64),
	`summary` text NOT NULL,
	`prototypeEvidenceStatus` enum('submitted','accepted_as_received','requires_review','rejected') NOT NULL DEFAULT 'submitted',
	`submittedBy` int NOT NULL,
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prototype_evidence_id` PRIMARY KEY(`id`)
);
