ALTER TABLE `agents`
  ADD COLUMN `originalAgentId` int NULL,
  ADD COLUMN `cryptoHash` varchar(64) NULL,
  ADD COLUMN `sourceRef` varchar(512) NULL,
  ADD COLUMN `originalCreatedAt` timestamp NULL,
  ADD COLUMN `originalUpdatedAt` timestamp NULL;

CREATE UNIQUE INDEX `agents_originalAgentId_unique` ON `agents` (`originalAgentId`);
