# Implementation notes

The original candidate schema in `schema.sql` describes the offline research staging format. Production uses the Drizzle catalog tables in `../db/schema.ts` and migrations in `../drizzle/`.

The generated dataset is a deployable release, not an import of unreviewed candidates. Reference releases are append-only, selected by the bundled version string. Database values and source records are JSON-backed to support field-specific provenance and qualifiers without forcing migrations for every new fact type.

The API performs no external research and no paid model calls. It only initializes the current reference release if needed and reads facts by canonical ID. Unknown and unresolved identities stay blank. Private Site access remains unchanged.

Update `reviewed-databook-facts.json`, change the release version in `../scripts/prepare-catalog.py`, run that script, then run application tests and build before publishing the exact pushed source. Coordinate with other Site work to preserve assets and UI updates.
