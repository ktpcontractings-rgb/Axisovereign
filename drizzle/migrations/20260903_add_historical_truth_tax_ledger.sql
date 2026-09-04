CREATE TABLE `historical_truth_tax_ledger` (
  `id` int AUTO_INCREMENT NOT NULL,
  `originalLedgerId` int NOT NULL,
  `originalAgentId` int NULL,
  `agentId` int NULL,
  `originalUserId` int NULL,
  `userId` int NOT NULL,
  `eventType` varchar(64) NOT NULL,
  `amount` varchar(64) NULL,
  `cumulativeTotal` varchar(64) NULL,
  `sha256Proof` varchar(64) NOT NULL,
  `metadata` json NULL,
  `sourceRef` varchar(512) NOT NULL,
  `createdAt` timestamp NOT NULL,
  CONSTRAINT `historical_truth_tax_ledger_id` PRIMARY KEY (`id`),
  CONSTRAINT `historical_truth_tax_ledger_originalLedgerId_unique` UNIQUE (`originalLedgerId`)
);

CREATE INDEX `historical_truth_tax_ledger_user_created_idx`
  ON `historical_truth_tax_ledger` (`userId`, `createdAt`);

CREATE INDEX `historical_truth_tax_ledger_event_type_idx`
  ON `historical_truth_tax_ledger` (`eventType`);
