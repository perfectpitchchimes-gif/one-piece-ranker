# Catalog v11 research and preservation report

Base: production Site v24, source dbff88b7e0678f52f2257566870ce87f53ea47ba.

This finite pass adds 154 source-attributed supplemental facts. Catalog totals: 2,849 supplemental facts across 674 characters, 9,385 combined reference claims. All 2,695 prior supplemental facts and 301 source records are preserved exactly after JSON parsing. IDs, accepted portraits, save code, save schema, Battle logic, storage bindings and private access are unchanged.

## Evidence

- 96 birthdays have explicit named official ONE PIECE.com profiles or SBS online announcements. 95 close original leads; Vegapunk is an extra. Search-indexed official text was read; direct live page requests returned 403. This is not a claim of inspecting printed SBS pages.
- Numeric facts retain exact card/SBS locators and source classification. Japanese secondary profiles and translations are labeled accordingly, including whether a modern value is explicitly stated by the secondary profile rather than printed in an older cited SBS.
- Six Charlotte child/sibling ages were read directly in named official-profile indexed text. No sibling age/date calculation is used.
- Bonney's height is explicitly the depicted adult form. Historical ages and pre-timeskip measurements retain visible labels.
- Kuroobi's conflicting S/XF blood type remains empty. Existing disputed ages and height fields are not resolved by counting sources.

## Remaining disposition

41 original candidate fields and 26 birthday leads remain unadmitted. These are evidence limitations, not implementation tasks or claims of canonical absence. Three legacy identity entries require an editorial inclusion decision. Twenty portrait holds are categorized separately; later-face spoiler/medium policy is not silently changed.

## Verification boundary

Source and preservation checks run against the final catalog. Publication and signed-in live initialization are distinct. Browser save verification belongs to the separate authenticated-save task. This research update never calls personal-save endpoints.

## Automated verification

Final source passes all 771 automated tests: 156 hosted-worker tests and 615 application regression tests, no failures or skips. Added checks verify earlier fact/source hashes, official birthday identity mappings, source access caveats, Bonney's form, historical ages, held conflicts and candidate-key arithmetic. Existing complete regression suite checks accepted portrait assets and save behavior without touching production user data. Browser-authenticated live initialization is not established by these local checks.
