# Retired unverified roster entries

The user approved excluding Bagi (273), Solon (450) and Tank (451) from new ranking queues while retaining their IDs and saved ranks. They remain explicit archived / unverified records, not merged into Buggy, Zoro or Tank Lepanto. The active roster is 1,255; the immutable source roster remains 1,258.

## Behavior

- New Judge, voyage/topic, Precise, Quick, Boundary and Battle choices exclude these IDs. New hosted Battle requests reject them, while prior request replays and historical results remain readable.
- Ordinary Roster discovery excludes them; the Archived / unverified filter exposes all three for retained history and identification context.
- Saved grades, ranks, order positions, ties, prior comparisons, completed sessions, favorites and old imports remain valid. Partial sessions project only upcoming work onto active IDs. An affected Precise insertion restarts against already placed active entries, without discarding placed ranks or prior history.
- Completion and roster-sensitive trophies use the active numerator and denominator. Existing unlocked achievements are not revoked.
- Optional archiveSlots and excludedIds in existing tier evidence retain archived order slots and prevent old archived positions from being represented as newly compared. Save version, storage keys, backup format and private-sync schema remain unchanged. Snapshot and keepsake consumers preserve these semantics.

## Preservation and checks

- Full test suite: 163 hosted tests + 632 frontend/legacy tests = 795 passed, no failures or skips. Build and git diff checks passed. Logs are in review/retired-roster-tests.txt and review/retired-roster-build.txt.
- Focused adversarial review verified Precise interruption/reload/restart/undo, Quick and Boundary transitions, tied active groups spanning archived slots, historical completed sessions, snapshot rank consistency and malformed archive-slot validation. All identified findings were resolved.
- Browser QA in an isolated opaque-origin fixture verified the 1,255 Judge queue and header, normal Solon search returning zero matches, and the archive filter showing exactly Bagi, Solon and Tank. Local storage was intentionally unavailable in this fixture, so no existing browser save was read or changed. Its blocked external image requests are not a production image test; portrait rendering was separately verified in the preceding release.
- RAW roster, frozen legacy-name mapping, embedded grounding and character summaries remain byte-for-byte unchanged. Catalog facts, original portrait assets, accepted 139 portraits, worker roster data, database migrations and private-sync files are unchanged.
- Catalog stays v11 with 2,849 supplemental facts. There are 1,241 portraits, 14 active reviewed portrait holds and 3 archived identity holds. Historical manifests retain their original baseline counts.
- This release does not claim an authenticated production-save restore test. That separate verification requires the user's signed-in Site session. No production personal-save endpoint was mutated for this work.
