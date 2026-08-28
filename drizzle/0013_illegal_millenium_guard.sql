CREATE TABLE `engineering_output_reviews` (
	`id` int AUTO_INCREMENT NOT NULL,
	`engineeringJobContractId` int NOT NULL,
	`externalToolReceiptId` int NOT NULL,
	`jobHash` varchar(64) NOT NULL,
	`receiptHash` varchar(64) NOT NULL,
	`receiptLogReference` varchar(512) NOT NULL,
	`outputVaultDocumentId` int NOT NULL,
	`outputSha256Hash` varchar(64) NOT NULL,
	`reviewerRole` varchar(256) NOT NULL,
	`reviewerReference` varchar(256) NOT NULL,
	`engineeringOutputDisposition` enum('accepted_as_received','requires_revision','rejected') NOT NULL,
	`caveats` text NOT NULL,
	`technicalApprovalGranted` boolean NOT NULL DEFAULT false,
	`reviewHash` varchar(64) NOT NULL,
	`recordedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `engineering_output_reviews_id` PRIMARY KEY(`id`)
);
