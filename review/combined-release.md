# Combined private release

Integrated character dossiers, private browser-save sync, and the mobile payload improvement on deployed source a46a7ba647ee8d2d529a744ec0200199370e1660. Two adjacent HTML patch conflicts were resolved by retaining both the dossier and save-sync styles and alerts. Dossier parchment uses the same lossless WebP as all other sections.

## Verification

- 120 hosted tests and 562 frontend/legacy checks pass together. Production Worker build and git diff whitespace checks pass.
- Includes the sync locked-write addendum: a cloud restore cannot overwrite a local save queued before it acquires the Web Lock.
- The existing project ID, owner-private access, schema-5 browser keys, backup format, D1/R2 bindings and Battle generation gate are preserved. Only additive migration 0003 is new. Existing migrations are unchanged.
- Combined local Chromium UI checks used isolated op-combined-qa-* save keys, synthetic cloud backups, and bundled catalog fixtures. None of these preview fixtures is in the production source or artifact.
- At 390px and 320px the Luffy dossier remained readable with scrolling, close control, portrait, facts and wrapping actions. At 320px measured document/body widths both equaled 320px. Desktop dossier layout also checked at 1024px.
- Filtered Roster and focus were preserved on close. The active Luffy/Shanks Duel remained at 0/3 comparisons after opening and escaping the dossier. A dossier favorite was retained and reached the mock private backup. The visible conflict choice kept the local three rankings and changed status to Backed up. The Save menu fit the 320px viewport and scrolled vertically.

## Limits

These are responsive desktop-browser frames, not physical mobile devices. The authenticated production owner-to-D1 flow is not verified; no production browser save was read, normalized, imported or changed. No Battle generation was run. Local performance byte budgets are not production timing measurements.
