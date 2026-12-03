import { sqliteTable, text, integer, primaryKey, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const battleRuns = sqliteTable('battle_runs', {
  ownerId: text('owner_id').notNull(),
  runId: text('run_id').notNull(),
  leftId: integer('left_id').notNull(),
  rightId: integer('right_id').notNull(),
  status: text('status').notNull(),
  startedAt: integer('started_at').notNull(),
  finishedAt: integer('finished_at'),
  expiresAt: integer('expires_at').notNull(),
  cancelRequested: integer('cancel_requested').notNull().default(0),
  resultJson: text('result_json').notNull(),
  imageKey: text('image_key'),
}, table => [
  primaryKey({ columns: [table.ownerId, table.runId] }),
  index('battle_owner_started').on(table.ownerId, table.startedAt),
  uniqueIndex('battle_owner_active').on(table.ownerId).where(sql`${table.status} = 'running'`),
]);

// Reference catalog only. These tables never contain rankings, achievements or personal saves.
export const catalogReleases = sqliteTable('catalog_releases', {
  version: text('version').primaryKey(), cutoffChapter: integer('cutoff_chapter'), metadataJson: text('metadata_json').notNull(),
});
export const catalogCharacters = sqliteTable('catalog_characters', {
  id: integer('id').primaryKey(), canonicalName: text('canonical_name').notNull(), identityStatus: text('identity_status').notNull(),
});
export const catalogSources = sqliteTable('catalog_sources', {
  release: text('release').notNull(), id: text('id').notNull(), recordJson: text('record_json').notNull(),
}, table => [primaryKey({columns:[table.release,table.id]})]);
export const catalogFacts = sqliteTable('catalog_facts', {
  release: text('release').notNull(), id: text('id').notNull(), characterId: integer('character_id').notNull(), field: text('field').notNull(), reviewStatus: text('review_status').notNull(), cutoffStatus: text('cutoff_status').notNull(), recordJson: text('record_json').notNull(),
}, table => [primaryKey({columns:[table.release,table.id]}),index('catalog_character_facts').on(table.release,table.characterId)]);
export const catalogLoaded = sqliteTable('catalog_loaded', {
  release: text('release').notNull(), characterId: integer('character_id').notNull(),
}, table => [primaryKey({columns:[table.release,table.characterId]})]);

// Immutable private snapshots. Owner comes from Sites identity, never from request JSON.
export const privateSaveRevisions = sqliteTable('private_save_revisions', {
  ownerId: text('owner_id').notNull(),
  revision: integer('revision').notNull(),
  mutationId: text('mutation_id').notNull(),
  payloadJson: text('payload_json').notNull(),
  payloadHash: text('payload_hash').notNull(),
  createdAt: integer('created_at').notNull(),
}, table => [
  primaryKey({columns:[table.ownerId,table.revision]}),
  uniqueIndex('private_save_mutation').on(table.ownerId,table.mutationId),
]);
