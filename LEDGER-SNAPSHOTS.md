# Ledger snapshots implementation

Isolated source: `one-piece-ranker-ledger-work`.

## Integration

1. Copy `dist/assets/ledger-snapshots.js` and `dist/assets/ledger-snapshots.css` into the same assets directory of the integration copy.
2. Run `python one-piece-ranker-ledger-work/integrate-ledger.py <integration-copy>/dist/index.html`. It checks each source anchor before writing and makes only the small state/save/render hooks. It must run once. `ledger-index.patch` is an alternative zero-context patch for review; do not apply both.
3. Copy the three `test/ledger*.test.*` files to the integration copy if running tests there. The persistence test loads the integration copy's actual HTML and snapshots module.
4. Run `node --test <integration-copy>/test/ledger*.test.*`.

No deployment or shared-file edits were performed. Existing Site metadata, assets, save key, schema version and backup version remain unchanged. Snapshots are an additive optional save field with their own version 1.

## Behavior and limits

- Optional collapsed Ledger disclosure, after progress and before Export summary.
- Save a named or timestamped snapshot, compare it to current rankings or any saved moment, delete selected history with confirmation.
- Maximum 20 snapshots, 60-character optional label, stable roster IDs and strict data validation. No auto-deletion. Repeated submit and unchanged current ranking cannot produce duplicate consecutive snapshots.
- Biggest rises and falls compare actual tier changes. A separate Exact positions disclosure only compares characters whose tier is fully ordered in both moments. Partially ordered tiers never generate inferred exact positions. Roster membership changes are explicitly mentioned as a source of exact-position differences.
- New rankings, newly established exact positions, removed rankings, partial order changes, and non-ranking Don’t Care decision changes remain distinct.
- Everything is local. No requests, telemetry, posting or account integration. Existing JSON backup export/import carries history; restoring an old backup explicitly replaces it with zero snapshots.
- Old saves migrate to empty history, keeping assignments, favorites, skips, session statistics and tier order. Failed imports write nothing to UI. Damaged history rejects the save using the existing recoverable blocked-save flow rather than overwriting browser data.
- Ordinary ranking reset intentionally keeps historical snapshots as history; snapshot deletion is separate. Snapshots are not a restore button and do not change present rankings.

## Tests

43 automated tests passed: pure comparison and bounds, real App save/applySave/export/import callbacks, and snapshot UI callbacks. Includes old saves, detached snapshot copies, exact-position honesty, maximum-size history, malformed snapshots, repeated clicks, empty/full/blocked state, cancellation/confirmation, reverse and same-snapshot comparison, and storage-failure messaging. Output: `review/test-results.txt`.

Browser screenshots and physical mobile layout remain pending centralized QA. Standalone Chromium socket creation is unavailable in this command environment, and an isolated localhost HTTP process was not reachable by the CUA browser. Do not treat the unused `test/browser-smoke.cjs` as a passed browser test. Parent advised centralized managed preview port 4173; this worker did not switch it.

## Centralized browser QA checklist

Use `test/fixtures/ledger-comparison.json` as artificial seed data via Saved → Restore JSON backup. It includes two named snapshots and changed current rankings, favorites and skipped state. Import is test-only and should use an isolated local-preview origin, not the user's live site.

- Ledger → Snapshots; From = Before Wano, To = Current rankings / After Wano.
- Verify Blackbeard F → A (up four tiers), Robin C → A (up two), Nami A → C (down two), Mihawk and Chopper newly ranked.
- Open Exact positions; Luffy #1 → #3 is an honest move in complete S orders.
- Current matches After Wano, so Save snapshot is disabled; make a ranking change and save a third snapshot, reload and confirm it persists.
- Compare two saved moments; reverse direction and select the same moment.
- Delete cancellation then confirmation; current rankings must remain unchanged.
- Export JSON, restore, reload; confirm snapshots, favorites and skips survive.
- Collapsed default, keyboard controls, viewport widths 1365, 390 and 320px, long names, no horizontal overflow, Back/Forward after leaving Ledger.
- Capture before/after snapshots of Ledger desktop and mobile before publishing.
