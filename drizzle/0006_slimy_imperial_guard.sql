ALTER TABLE `prototype_engagements` ADD `licensedPackageNumber` varchar(48) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_engagements` ADD `licensedPackageVersion` varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_engagements` ADD `licensedPackageHash` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_evidence` ADD `licensedPackageNumber` varchar(48) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_evidence` ADD `licensedPackageVersion` varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE `prototype_evidence` ADD `licensedPackageHash` varchar(64) NOT NULL;