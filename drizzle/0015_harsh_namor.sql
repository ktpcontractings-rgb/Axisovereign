ALTER TABLE `ip_evidence_records` MODIFY COLUMN `ipEvidenceStatus` enum('recorded','review_pending','unresolved','qualified_review_recorded','rejected') NOT NULL DEFAULT 'recorded';--> statement-breakpoint
ALTER TABLE `ip_evidence_records` ADD `ipEvidencePublicReleaseStatus` enum('not_authorized','limited_authorization_recorded') DEFAULT 'not_authorized' NOT NULL;--> statement-breakpoint
ALTER TABLE `ip_release_authorizations` ADD `audienceDetail` varchar(512) NOT NULL;--> statement-breakpoint
ALTER TABLE `ip_release_authorizations` ADD `authorizationReference` varchar(512) NOT NULL;