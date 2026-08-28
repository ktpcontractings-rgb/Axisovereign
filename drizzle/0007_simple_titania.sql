CREATE TABLE `license_package_deliveries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`licensePackageId` int NOT NULL,
	`licensedPackageNumber` varchar(48) NOT NULL,
	`licensedPackageVersion` varchar(32) NOT NULL,
	`licensedPackageHash` varchar(64) NOT NULL,
	`recipientName` varchar(256) NOT NULL,
	`recipientOrganization` varchar(256) NOT NULL,
	`recipientEmail` varchar(320),
	`licenseDeliveryMethod` enum('external_secure_transfer','encrypted_storage_link','physical_media','other') NOT NULL,
	`receiptReference` varchar(256) NOT NULL,
	`deliveryNote` text NOT NULL,
	`licenseDeliveryStatus` enum('recorded','receipt_confirmed','cancelled') NOT NULL DEFAULT 'recorded',
	`recordedBy` int NOT NULL,
	`deliveredAt` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `license_package_deliveries_id` PRIMARY KEY(`id`)
);
