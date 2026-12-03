# Later-design portrait additions

Three previously empty stable IDs now have reviewed source portraits: Ochoku (1231), Silver Axe / Kyo (1232), Dr. Vegapunk (1233). The source files remain exact downloaded bytes; CSS/canvas source rectangles provide display-only crops. No generated or fan artwork is used.

The official manga preview for Ochoku is reproduced by Anime Corner; the manga artwork for Silver Axe is reproduced and credited to Shueisha by ComicBook.com. Vegapunk uses official ONE PIECE.com birthday promotional art reproduced by ComicBook.com. It is anime-style franchise illustration, not an episode still. Exact URLs and hashes are in public/assets/portrait-additions.manifest.json.

All 1,238 existing portrait runtime records are preserved, including all 139 user-accepted portraits and original artwork files. No raw roster IDs/names, ranking data, save code, Battle code, database facts or catalog version are changed. The catalog remains v11 with 2,849 supplemental facts. The 3 legacy identities are not hidden, merged or reassigned.

The active portrait count is now 1,241; 17 entries retain initials with explicit source/scope reasons. Old manifests continue to describe their historical source bundles and original hold counts; the additions manifest records the current total.

## Checks

- Full npm test passed: 162 hosted tests and 615 regression tests, 777 total, no failures or skips.
- Browser QA used the production portrait index, upgrade/crop code, additions and treatments in a separate managed static fixture. All 3 portraits loaded and displayed correctly at 96x96, 320x320 and 180x300. Ochoku's authentic source crop is only 120x205; no high-resolution improvement is claimed.
- New tests verify missing-only addition behavior, preserved original records, stable IDs, raw image hashes, exact offline export bytes, bounded proportional crop geometry, source allowlisting, lazy-loading and current hold reasons.
- No production saves or ranking state were touched. Authenticated production-save verification is a separate task and is not claimed here.
