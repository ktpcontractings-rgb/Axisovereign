ALTER TABLE `engineering_job_contracts` MODIFY COLUMN `engineeringJobType` enum('stl_generation','stl_inspection','mesh_analysis','physics_simulation','slicing','post_processing','gcode_machine_review') NOT NULL;--> statement-breakpoint
ALTER TABLE `simulation_records` ADD `modelName` varchar(256) NOT NULL;--> statement-breakpoint
ALTER TABLE `simulation_records` ADD `modelVersion` varchar(128) NOT NULL;--> statement-breakpoint
ALTER TABLE `simulation_records` ADD `modelRevision` varchar(128) NOT NULL;