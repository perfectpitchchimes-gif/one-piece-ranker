CREATE TABLE `catalog_characters` (
	`id` integer PRIMARY KEY NOT NULL,
	`canonical_name` text NOT NULL,
	`identity_status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `catalog_facts` (
	`release` text NOT NULL,
	`id` text NOT NULL,
	`character_id` integer NOT NULL,
	`field` text NOT NULL,
	`review_status` text NOT NULL,
	`cutoff_status` text NOT NULL,
	`record_json` text NOT NULL,
	PRIMARY KEY(`release`, `id`)
);
--> statement-breakpoint
CREATE INDEX `catalog_character_facts` ON `catalog_facts` (`release`,`character_id`);--> statement-breakpoint
CREATE TABLE `catalog_loaded` (
	`release` text NOT NULL,
	`character_id` integer NOT NULL,
	PRIMARY KEY(`release`, `character_id`)
);
--> statement-breakpoint
CREATE TABLE `catalog_releases` (
	`version` text PRIMARY KEY NOT NULL,
	`cutoff_chapter` integer NOT NULL,
	`metadata_json` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `catalog_sources` (
	`release` text NOT NULL,
	`id` text NOT NULL,
	`record_json` text NOT NULL,
	PRIMARY KEY(`release`, `id`)
);
