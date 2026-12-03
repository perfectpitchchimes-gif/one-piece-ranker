# Journal refinements

2026-11-10. Updated the existing owner-private Site without changing its URL, roster IDs, save key, schema 5 or JSON backup version 3.

## Changes

- Trophies show earned discoveries only. Removed locked silhouettes, locked-category counts and collection-completion progress. Earned reasons remain visible; up to three favorite trophies can be pinned.
- Added six trophies without changing the prior 279 IDs or predicates: A Promise Kept, The Bell Still Rings, Hard-Boiled, Second Look, Captain’s Marginalia and Changing Tides. Exact roster IDs drive the character-specific predicates. Hard-Boiled requires a valid explicit Precise tie, not common tiers, adjacent positions or Quick Rank estimates. Changing Tides compares chronological saved snapshots, not current unsaved changes.
- Added an optional topic chooser with suggestions based on existing state: fresh faces, skipped revisits, existing gameplay crew cohorts and saved Duel uncertainty. It reuses Judge/Duel and never suggests a desired rank. Topic sessions retain previous ranks until the user chooses, support Skip/Pause/Undo, restore after reload, and return to the previous cursor.
- Added free-form character notes and per-character Ledger snapshot history in dossiers. Only supported Precise positions are described as exact. Notes, trophy pins, topic sessions and distinct reassessment history round-trip through browser saves, JSON and owner-scoped private backup. Legacy saves migrate new fields empty. Notes-only saves are eligible for private backup. Ranking reset retains personal notes, like existing Ledger snapshots.

## Verification

- `npm test`: 126 hosted checks and 591 frontend/regression checks passed, no skips.
- `npm run build`: passed. `git diff --check`: passed.
- New tests cover six unlock positive/negative boundaries, all 279 legacy IDs/predicates, explicit tie semantics, distinct notes/revisits, snapshot chronology, save migration and malformed input rejection, notes-only private sync, private round-trip and owner isolation.
- Browser QA on an isolated managed static preview with synthetic fixture data: backup import; notes persistence and multiline text; saved ranking history; skipped-topic flow, Skip without recording a decision, tier selection, Pause/reload and exit; all six discovered trophies; pin limit and persistence. No production browser save was read or overwritten.
- Responsive iframe checks at 390px (375px content after scrollbar) and 320px showed no horizontal overflow. Dossier width equaled scroll width at 353px. Desktop and narrow-screen screenshots captured. These are layout tests, not separate physical-device tests.
- Hosted auth/private-sync behavior was verified in the automated Worker/browser-sync harness. The static preview has no hosted API, so its private backup and databook requests were unavailable by design. Paid Battle generation remains untouched and untested.

## Limits

Notes allow 4,000 characters per character and 500,000 total; existing 5 MB JSON and 1 MB private-backup limits remain enforced with recovery messages. Reassessment tracking starts from supported saved uncertainty/skips and records new accepted choices; no historical counts are invented. Closing a dossier, viewing a character, skipping again, or leaving a comparison uncertain does not count.
