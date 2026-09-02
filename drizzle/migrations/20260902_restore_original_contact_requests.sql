CREATE TABLE IF NOT EXISTS `contact_requests` (
  `id` int AUTO_INCREMENT NOT NULL,
  `name` varchar(256) NOT NULL,
  `email` varchar(320) NOT NULL,
  `organization` varchar(256),
  `title` varchar(256),
  `requestType` enum('demo','nda','partnership','sbir','general') NOT NULL DEFAULT 'general',
  `message` text,
  `domain` varchar(128),
  `isFederal` boolean NOT NULL DEFAULT false,
  `status` enum('new','reviewed','contacted','archived') NOT NULL DEFAULT 'new',
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `contact_requests_id` PRIMARY KEY(`id`)
);
