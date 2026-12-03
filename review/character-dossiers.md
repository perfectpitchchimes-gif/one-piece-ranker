# Character dossiers

Added an in-place, native dialog from Roster cards, Board portraits, and separate Duel profile buttons. The underlying section stays mounted. Browser Back/Forward and Escape dismiss/reopen it; Close restores the originating control without scrolling the page. A deliberate Judge action retains the former roster-to-Judge capability.

Dossiers reuse stable character IDs, cached portraits, reviewed profile text and the existing read-only databook API. Rank positions are shown only for complete precise tier evidence; estimates, partial comparisons and ties retain their existing distinctions. Per-fact source links and measurement qualifiers are preserved. Missing catalog facts are described as not recorded, not canonically unknown. No saves, catalogs, access rules or server routes were changed.

## Verification

- Existing hosted checks and full frontend regression suite pass. Nine new dossier tests cover non-mutating entry points, independent Duel actions, ranking labels, modal behavior, valid history, blocked history, and explicit Judge continuation.
- Production Worker build passes.
- Browser QA used a separate local static copy, isolated `op-dossier-qa-*` keys, synthetic rankings, and fixtures derived from the bundled reference catalog. No production save or authenticated user session was read or changed.
- Desktop: Luffy profile and per-fact source disclosures; missing Bagi profile/databook; Roster filter preservation; Escape focus return; Back/Forward dismissal/reopening; Board access; active Duel inspection without advancing the pair or comparison count; keyboard ranking shortcut suppression.
- Responsive iframe QA at 390px and 320px: readable portrait/title, wrapping controls, scrolling dialog, native close control, source disclosure and Judge action. Document widths were 390/320px respectively; dialog client/scroll widths were 353/353px and 283/283px. No horizontal dossier overflow.
- Live D1/catalog behavior was not separately tested because the API contract and reference data are unchanged. Mobile touch behavior was assessed in responsive desktop frames, not on physical devices.
