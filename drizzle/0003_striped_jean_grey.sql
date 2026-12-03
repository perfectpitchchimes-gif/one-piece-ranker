CREATE TABLE `private_save_revisions` (
	`owner_id` text NOT NULL,
	`revision` integer NOT NULL,
	`mutation_id` text NOT NULL,
	`payload_json` text NOT NULL,
	`payload_hash` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `revision`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `private_save_mutation` ON `private_save_revisions` (`owner_id`,`mutation_id`);