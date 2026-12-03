PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_catalog_releases` (
	`version` text PRIMARY KEY NOT NULL,
	`cutoff_chapter` integer,
	`metadata_json` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_catalog_releases`("version", "cutoff_chapter", "metadata_json") SELECT "version", "cutoff_chapter", "metadata_json" FROM `catalog_releases`;--> statement-breakpoint
DROP TABLE `catalog_releases`;--> statement-breakpoint
ALTER TABLE `__new_catalog_releases` RENAME TO `catalog_releases`;--> statement-breakpoint
PRAGMA foreign_keys=ON;