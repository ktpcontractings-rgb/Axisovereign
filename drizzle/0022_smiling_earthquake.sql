ALTER TABLE `master_evidence_register` ADD `sourceFamily` varchar(64) DEFAULT 'vault_document' NOT NULL;--> statement-breakpoint
ALTER TABLE `master_evidence_register` ADD `productLine` enum('lattice','materials','cryptographic','medical','inspection','secure_documents') DEFAULT 'secure_documents' NOT NULL;--> statement-breakpoint
CREATE INDEX `master_evidence_owner_product_line` ON `master_evidence_register` (`ownerId`,`productLine`);--> statement-breakpoint
CREATE INDEX `master_evidence_owner_source_family` ON `master_evidence_register` (`ownerId`,`sourceFamily`);