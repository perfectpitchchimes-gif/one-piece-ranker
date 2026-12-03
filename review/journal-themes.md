# Journal themes and decision trail

Updated from v19 (2676eb34b5c54149f2bffa49efa8cb4e0fb71c52).

## Implemented
- Remembered Light, Dark and System appearance, defaulting to Light. Browser-only preference remains independent from ranking data. Optional quiet stamp sound is identical for every decision.
- Sunlit ivory/sea-glass/deep-teal and midnight teal/slate palettes throughout the eight chapters, forms, tools and dossiers. User-approved trophy-style straw-hat mark optimized as a transparent 228px WebP; site name, portrait pixels and crops preserved.
- Non-blocking neutral outgoing-portrait stamp with reduced-motion support. Existing fixed Judge dimensions retained.
- Fixed-space recent-decision trail, direct dossier/revisit path and Undo. Explicit Judge history in the existing dossier alongside the user's existing note.
- Compact voyage recap portraits and actual recorded choices. Skip and Don't care remain distinct. Continue and Close journal are optional, unpressured exits.
- Compact saved-trophy notice preserves all earned trophies without stacking large overlays.

History is honest: it records explicit Judge actions from this release onward, retains up to 1,000 entries, shows up to 12 per character and does not invent prior choices or reasons. Undo removes its associated action. Existing saves migrate without fabricated history. Client and private-save service validate the optional history field.

## Verification
- Official build passed, git diff check passed.
- All 736 automated tests passed: 127 hosted and 609 regression checks. Includes System preference changes, denied local storage, history validation/bounds, save reload, Undo, distinct voyage skips and dossier navigation.
- Synthetic browser state only: no real user rankings were opened or changed. No live paid Battle was run.
- Desktop and mobile screenshots, all eight chapters reviewed in the new themes. Theme persistence, explicit choice history, notes, revisit, Undo, voyage ending and reload were exercised in the browser.
- Viewport widths 320, 390, 650, 651, 740, 768, 1024 and 1440: no horizontal overflow. Judge tier x/y/width/height unchanged when moving between long and short profiles at each width.
- Main text contrast: light 10.47:1 and dark 9.37:1. Muted text 5.08:1 and 6.31:1. Colored tier labels checked against their backgrounds; A text was darkened after measurement.
- Deployment preserves owner-only access and the existing private-save backend. No credentials or user history are bundled.
