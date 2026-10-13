CREATE TABLE `client_intake_evaluations` (
	`id` varchar(36) NOT NULL,
	`ownerId` int NOT NULL,
	`submissionId` varchar(36) NOT NULL,
	`reviewerSlug` varchar(64) NOT NULL,
	`sessionId` int NOT NULL,
	`handoffId` int NOT NULL,
	`intakeEvaluationState` enum('running','completed','failed') NOT NULL,
	`leaseToken` varchar(36) NOT NULL,
	`leaseExpiresAtMs` bigint NOT NULL,
	`result` json,
	`responseSha256` varchar(64),
	`failureCode` varchar(64),
	`createdAtMs` bigint NOT NULL,
	`completedAtMs` bigint,
	CONSTRAINT `client_intake_evaluations_id` PRIMARY KEY(`id`),
	CONSTRAINT `client_intake_evaluation_owner_recipient` UNIQUE(`ownerId`,`submissionId`,`reviewerSlug`)
);
