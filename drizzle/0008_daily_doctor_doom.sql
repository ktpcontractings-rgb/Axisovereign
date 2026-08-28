ALTER TABLE `license_package_deliveries` ADD `packageManifestHash` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `license_packages` ADD `packageManifestStatus` enum('open','frozen') DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE `license_packages` ADD `manifestHash` varchar(64);--> statement-breakpoint
ALTER TABLE `license_packages` ADD `manifestSnapshot` json;--> statement-breakpoint
ALTER TABLE `license_packages` ADD `manifestFrozenBy` int;--> statement-breakpoint
ALTER TABLE `license_packages` ADD `manifestFrozenAt` timestamp;--> statement-breakpoint
ALTER TABLE `prototype_engagements` ADD `packageManifestHash` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_engagements` ADD `approvedArtifactManifest` json NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_evidence` ADD `packageManifestHash` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_evidence` ADD `approvedArtifactManifest` json NOT NULL;