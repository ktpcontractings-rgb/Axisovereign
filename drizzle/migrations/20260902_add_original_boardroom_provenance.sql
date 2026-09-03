ALTER TABLE `boardroom_sessions`
  ADD COLUMN `originalSessionId` int NULL,
  ADD COLUMN `originalIsActive` boolean NULL,
  ADD COLUMN `summary` text NULL,
  ADD COLUMN `sourceRef` varchar(512) NULL,
  ADD COLUMN `originalCreatedAt` timestamp NULL,
  ADD COLUMN `originalUpdatedAt` timestamp NULL;

CREATE UNIQUE INDEX `boardroom_sessions_originalSessionId_unique`
  ON `boardroom_sessions` (`originalSessionId`);

ALTER TABLE `boardroom_messages`
  MODIFY COLUMN `content` longtext NOT NULL,
  ADD COLUMN `originalMessageId` int NULL,
  ADD COLUMN `originalSessionId` int NULL,
  ADD COLUMN `originalAgentId` int NULL,
  ADD COLUMN `sourceRef` varchar(512) NULL,
  ADD COLUMN `originalCreatedAt` timestamp NULL;

CREATE UNIQUE INDEX `boardroom_messages_originalMessageId_unique`
  ON `boardroom_messages` (`originalMessageId`);

ALTER TABLE `meeting_transcripts`
  MODIFY COLUMN `title` varchar(512) NOT NULL,
  ADD COLUMN `originalTranscriptId` int NULL,
  ADD COLUMN `originalSessionId` int NULL,
  ADD COLUMN `agentsSummoned` json NULL,
  ADD COLUMN `duration` int NULL,
  ADD COLUMN `sourceRef` varchar(512) NULL,
  ADD COLUMN `originalArchivedAt` timestamp NULL;

CREATE UNIQUE INDEX `meeting_transcripts_originalTranscriptId_unique`
  ON `meeting_transcripts` (`originalTranscriptId`);
