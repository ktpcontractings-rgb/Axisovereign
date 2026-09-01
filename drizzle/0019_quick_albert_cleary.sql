CREATE TABLE `license_opportunities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`opportunityNumber` varchar(48) NOT NULL,
	`title` varchar(256) NOT NULL,
	`opportunitySector` enum('space','materials','manufacturing','biomedical','cryptology','other') NOT NULL,
	`problemStatement` text NOT NULL,
	`proposedProduct` text NOT NULL,
	`evidenceReferences` json NOT NULL,
	`licenseOpportunityStatus` enum('idea','research','candidate','counsel_review','package_ready','archived') NOT NULL DEFAULT 'idea',
	`licenseOpportunityPath` enum('evaluation','prototype_proof','research','commercial_license') NOT NULL DEFAULT 'research',
	`opportunityHash` varchar(64) NOT NULL,
	`accountableOwnerId` int NOT NULL,
	`sourceSprintId` int,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `license_opportunities_id` PRIMARY KEY(`id`),
	CONSTRAINT `license_opportunities_opportunityNumber_unique` UNIQUE(`opportunityNumber`)
);
