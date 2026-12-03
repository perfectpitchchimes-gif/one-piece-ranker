# Private browser-save backup and sync

## Preservation and migration

The existing origin, all `op-tier-v1` through `op-tier-v5` browser keys, schema 5 and JSON backup format 3 are retained. The first valid load preserves the exact original bytes in a separate immutable `op-tier-private-original-v1` browser checkpoint before the existing app normalizes and saves its state. Older save keys are not deleted. A failed checkpoint or local write stops that change and leaves the previous save available. A malformed newer save still blocks fallback and autosave.

Only a successfully persisted local save is eligible for private backup. JSON import/export stays available independently. Local-only operation, offline changes and a per-browser pause control remain supported. Importing JSON or restoring the cloud save first preserves the previous browser bytes in `op-tier-private-before-restore-v1`; both recovery checkpoints can be downloaded from the Save menu.

## Private storage and conflicts

Sites supplies the authenticated visitor ID. The API fails closed without it; service-access tokens alone are not a user identity. No browser identity is inferred or fabricated in production. D1 snapshots are keyed by that identity, and there is no unscoped read/write route or request-supplied owner. An owner-private Site audience must be retained.

The API uses a secure, HttpOnly, SameSite=Strict nonce cookie, same-origin POST checks, bounded JSON bodies, payload validation and SHA-256 integrity checks. Every snapshot is append-only. One atomic SQL statement inserts the next revision only if the current revision equals the caller's base revision. Duplicate mutation IDs are idempotent. A dropped response is checked against current server content before a subsequent upload. No timestamp-based last-writer-wins merge is used.

Autosync is debounced after local writes and checked on focus/online. An empty new browser does not claim an empty database. A differing cloud save from an unfamiliar or stale device requires an explicit choice; it is never automatically applied over active work. Both “keep this browser” and “restore private backup” preserve earlier revisions. The cloud choice is rechecked and aborts if either the local save or cloud revision changes while it is being reviewed. Account changes require review. Same-origin Web Locks plus local-value checks protect cooperating current tabs; legacy builds cannot participate in those locks, so close old app tabs before using the updated build.

## Bounds and rollback

Private payloads are limited to 1 MiB; larger valid saves still work locally and as JSON exports, and the UI explains why the private copy could not update. Full cloud revision history is retained. The menu lists the latest 20 revisions and the first backup; each can be downloaded and restored through the existing JSON flow. Revision endpoints also accept an exact earlier revision number. No old snapshots or original browser keys are purged.

Migration 0003 adds only `private_save_revisions` and its unique mutation index. It does not alter or backfill existing Battle or catalog tables. Existing migrations and their metadata remain unchanged. Rolling back application code leaves the old browser save schema compatible and the additional D1 table intact. Pause sync and export any version before changing or restoring progress.

## Verification

- 29 focused tests exercise owner isolation, CSRF, idempotency, simultaneous/stale writers, dropped responses, byte-preserving migration, quota failures, offline and paused saves, multi-tab changes, changed accounts, invalid checksums, oversized/invalid input, delayed restore/upload races, reset reversibility, and a 1,258-ID round trip.
- The shipped validator was used to round-trip all 279 earned trophy IDs, schema-4 legacy data, favorites/skips, tier orders, counters and Ledger snapshots through the private API and JSON backup format 3.
- 119 hosted tests and 553 frontend/legacy regression checks pass. Worker build and `git diff --check` pass.
- Local Chromium UI checks used a separate static preview with exclusively renamed synthetic storage keys and a clearly test-only mock private-save endpoint. 390px and 320px Save controls were readable, 320px document/body width equaled viewport width, cancellation preserved local progress, explicit cloud restoration changed the expected ranking count, and pause/history controls worked.
- No production browser data was inspected, exported, normalized or overwritten. Real signed-in owner-to-D1 flow remains to be verified after deployment in an authenticated user session. No paid Battle generation was invoked.
