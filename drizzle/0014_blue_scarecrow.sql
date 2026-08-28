CREATE TABLE `ip_evidence_records` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ipEvidenceSubjectCategory` enum('dynamic_root','filing_reference','corporate_or_trust_record','technical_ip','other') NOT NULL,
	`ipEvidenceRecordType` enum('supplied_original','owner_attestation','corporate_record','qualified_review','other') NOT NULL,
	`title` varchar(256) NOT NULL,
	`opaqueReference` varchar(256) NOT NULL,
	`sourceOrganization` varchar(256) NOT NULL,
	`vaultDocumentId` int,
	`sha256Hash` varchar(64),
	`ipEvidenceClassification` enum('confidential','restricted') NOT NULL DEFAULT 'confidential',
	`ipEvidenceStatus` enum('recorded','review_pending','qualified_review_recorded','rejected') NOT NULL DEFAULT 'recorded',
	`scopeStatement` text NOT NULL,
	`qualifiedReviewerRole` varchar(256),
	`qualifiedReviewReference` varchar(256),
	`qualifiedReviewNote` text,
	`reviewedBy` int,
	`reviewedAt` timestamp,
	`recordHash` varchar(64) NOT NULL,
	`recordedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ip_evidence_records_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ip_release_authorizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ipEvidenceRecordId` int NOT NULL,
	`ipReleaseAudience` enum('internal','named_recipient','public_statement') NOT NULL,
	`permittedStatement` text NOT NULL,
	`expiresAt` timestamp,
	`ipReleaseAuthorizationStatus` enum('recorded','revoked') NOT NULL DEFAULT 'recorded',
	`authorizationHash` varchar(64) NOT NULL,
	`authorizedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`revokedAt` timestamp,
	CONSTRAINT `ip_release_authorizations_id` PRIMARY KEY(`id`)
);
