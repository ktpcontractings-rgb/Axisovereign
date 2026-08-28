ALTER TABLE `machine_specific_gcode_reviews` ADD `materialProfileVaultDocumentId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `machine_specific_gcode_reviews` ADD `materialProfileSha256Hash` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `machine_specific_gcode_reviews` ADD `slicerProfileVaultDocumentId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `machine_specific_gcode_reviews` ADD `slicerProfileSha256Hash` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `machine_specific_gcode_reviews` ADD `safetyEnvelopeVaultDocumentId` int NOT NULL;--> statement-breakpoint
ALTER TABLE `machine_specific_gcode_reviews` ADD `safetyEnvelopeSha256Hash` varchar(64) NOT NULL;