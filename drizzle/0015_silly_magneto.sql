CREATE TABLE `client_intake_automation` (
	`ownerId` int NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`schedule_cron_task_uid` varchar(65),
	`lastCallbackAtMs` bigint,
	CONSTRAINT `client_intake_automation_ownerId` PRIMARY KEY(`ownerId`),
	CONSTRAINT `client_intake_automation_schedule_cron_task_uid_unique` UNIQUE(`schedule_cron_task_uid`)
);
--> statement-breakpoint
CREATE TABLE `client_intake_review_jobs` (
	`id` varchar(36) NOT NULL,
	`ownerId` int NOT NULL,
	`submissionId` varchar(36) NOT NULL,
	`reviewerSlug` varchar(64) NOT NULL,
	`ordinal` int NOT NULL,
	`intakeReviewJobState` enum('queued','running','completed','blocked') NOT NULL DEFAULT 'queued',
	`attempts` int NOT NULL DEFAULT 0,
	`nextAttemptAtMs` bigint NOT NULL,
	`leaseToken` varchar(36),
	`leaseExpiresAtMs` bigint,
	`runningOwnerId` int,
	`evaluationId` varchar(36),
	`lastErrorCode` varchar(80),
	`createdAtMs` bigint NOT NULL,
	`completedAtMs` bigint,
	CONSTRAINT `client_intake_review_jobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `intake_auto_job_recipient` UNIQUE(`ownerId`,`submissionId`,`reviewerSlug`),
	CONSTRAINT `intake_auto_job_one_running_owner` UNIQUE(`runningOwnerId`)
);
