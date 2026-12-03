# Judge profile and stable verdict layout

The affiliation and existing short profile are visible by default. Details retains the full facts, databook and source disclosures. Missing held-identity profiles get an explicit unavailable-description message; no catalog facts or IDs changed.

A fixed, keyboard-focusable profile region reserves 20rem on desktop, 23rem on narrow tablets and 21rem on phones. Long content scrolls rather than being clamped or discarded. A new character resets the profile scroll and collapsed disclosures. The verdict controls remain outside that region with no positional hover/press transform. Mobile decision columns stretch to a consistent width, and the 651–740px grid uses two rows to preserve usable target sizes. First-rank Captain’s Log and first-skip notices sit below the ranking station. The current-tier line always reserves its space.

## Verification

- `npm test`: 126 hosted and 597 frontend/legacy checks passed, including six new Judge regressions covering visible profiles, missing data, read-only rendering, real assign/skip/undo/Don’t Care callbacks, first-rank/skip placement and CSS safety contracts.
- Official Sites build passed. `git diff --check` passed.
- Chromium preview with a separate in-memory synthetic save and private sync removed only from the fixture. The production origin, API, browser saves and account backups were not opened or modified.
- 320×568, 390×844, 650×740, 768×1024, 800×480, 1024×900 and 1440×1000 layouts: longest current profile (Calico Yorki) to shorter profile (Oars) produced zero vertical target movement and no horizontal overflow.
- Final 650×740, 651×740 and 740×740 checks: longest name (Marshall D. Teach / Blackbeard) to Doc Q produced zero target x/y/width change. Narrow tablet targets remained at least 84px wide.
- At 390px, a synthetic 1,848-character description scrolled with the End key; its complete text remained available. The rank row kept its document position, and the next character reset the profile scroll to zero.
- At 320px, held identity Bagi showed the honest fallback, expanding Details did not shift rank targets, and ranking advanced to Minotaurus with the profile reset.
- Before/after screenshots captured with matching desktop viewport and an empty synthetic save.

## Limits

Responsive viewport checks ran in Chromium, not physical iOS/Safari or Android devices. No live personal save mutation or paid Battle generation was used. On shorter screens the user scrolls to the station once; this update keeps the targets stationary between characters, rather than adding a permanent viewport overlay.
