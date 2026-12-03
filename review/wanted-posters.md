# Wanted Poster Mode QA

2026-11-10. Added to theme/logo base 549f62bb3b55fea91e12a6fc58f06c76e272f868.

- 742 automated tests passed (127 hosted, 615 frontend regression); Worker build passed.
- Six focused new tests cover default off, persistence, strict boolean validation, denied/malformed storage, cross-tab changes, save independence, decorative chrome, and the keyboard-native labeled switch.
- Chromium responsive preview used synthetic, in-memory saves only. Private sync was removed from the local QA fixture. No production save was read or changed during visual QA.
- Judge tier-button rectangles were identical with mode on/off at 320, 390, 650, 651, 768, and 1024 CSS px; a separate initial 1440 px toggle also measured identically. No horizontal document overflow at the six smaller widths.
- Mobile Dark + Wanted preferences survived the fixture's reload. Native Space toggled the switch. Existing accessible portrait descriptions remained available; decorative labels were absent from the accessibility tree.
- Mobile Roster verified after moving favorites below the WANTED heading. Small thumbnails retain readable names outside the frame.
- CharacterPortrait, PortraitImage, portrait holds/crop metadata, validateSave, and existing PNG exports are unchanged. No worker, account, catalog, image-source, or save-schema changes.
- Checked source integrates after the approved themes/logo update; the generated logo is retained.

Limits: Chromium responsive QA, not physical Safari/mobile devices. Wanted styling is an original decorative recreation, not official wanted-poster artwork or a canon bounty database. PNG report exports retain existing styling. Local screenshot artifacts are outside the published checkout.
