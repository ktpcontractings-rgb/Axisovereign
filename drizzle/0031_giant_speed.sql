CREATE TABLE `stl_generation_receipts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`ownerId` int NOT NULL,
	`sessionId` int NOT NULL,
	`artifactFileName` varchar(512) NOT NULL,
	`artifactSha256Hash` varchar(64) NOT NULL,
	`receiptFileName` varchar(512) NOT NULL,
	`receiptSha256Hash` varchar(64) NOT NULL,
	`generatedAt` timestamp NOT NULL,
	`metadata` json NOT NULL,
	`generationHash` varchar(64) NOT NULL,
	`stlGenerationReceiptStatus` enum('recorded','superseded') NOT NULL DEFAULT 'recorded',
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `stl_generation_receipts_id` PRIMARY KEY(`id`),
	CONSTRAINT `stl_generation_receipt_owner_hashes` UNIQUE(`ownerId`,`artifactSha256Hash`,`receiptSha256Hash`)
);
