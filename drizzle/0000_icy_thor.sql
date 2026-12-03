CREATE TABLE `battle_runs` (
	`owner_id` text NOT NULL,
	`run_id` text NOT NULL,
	`left_id` integer NOT NULL,
	`right_id` integer NOT NULL,
	`status` text NOT NULL,
	`started_at` integer NOT NULL,
	`finished_at` integer,
	`expires_at` integer NOT NULL,
	`cancel_requested` integer DEFAULT 0 NOT NULL,
	`result_json` text NOT NULL,
	`image_key` text,
	PRIMARY KEY(`owner_id`, `run_id`)
);
--> statement-breakpoint
CREATE INDEX `battle_owner_started` ON `battle_runs` (`owner_id`,`started_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `battle_owner_active` ON `battle_runs` (`owner_id`) WHERE "battle_runs"."status" = 'running';