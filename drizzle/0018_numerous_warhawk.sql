CREATE TABLE `hive_worker_jobs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`name` varchar(128) NOT NULL,
	`objective` text NOT NULL,
	`cronExpression` varchar(64) NOT NULL,
	`scheduleCronTaskUid` varchar(65),
	`hiveWorkerStatus` enum('pending','active','paused','stopped') NOT NULL DEFAULT 'pending',
	`maxAgentsPerRun` int NOT NULL DEFAULT 4,
	`maxTokensPerAgent` int NOT NULL DEFAULT 650,
	`lastRunAt` timestamp,
	`lastRunHash` varchar(64),
	`lastRunSummary` text,
	`runCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `hive_worker_jobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `hive_worker_jobs_name_unique` UNIQUE(`name`)
);
