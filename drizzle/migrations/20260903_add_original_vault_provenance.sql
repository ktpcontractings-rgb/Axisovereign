ALTER TABLE `vault_documents`
  ADD COLUMN `originalVaultDocumentId` int NULL,
  ADD COLUMN `originalUploadedBy` int NULL,
  ADD COLUMN `objectAvailability` enum('managed','authorization_required','missing') NOT NULL DEFAULT 'managed',
  ADD COLUMN `originalStatus` varchar(32) NULL,
  ADD COLUMN `sourceRef` varchar(512) NULL,
  ADD COLUMN `originalCreatedAt` timestamp NULL,
  ADD COLUMN `originalUpdatedAt` timestamp NULL;

CREATE UNIQUE INDEX `vault_documents_originalVaultDocumentId_unique`
  ON `vault_documents` (`originalVaultDocumentId`);
