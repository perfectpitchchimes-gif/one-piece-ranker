# Additional catalog research — November 9, 2026

Based on production v15 (8c818a5c86a5254886e9cc7da1597689b0483bf2).

- Added 109 supplemental facts; one existing birthday gained corroborating sources. Forty-five character profiles were touched.
- New catalog v9 contains 2,496 supplemental facts across 588 characters and 9,032 total reviewed reference claims.
- Original candidate backlog falls from 256 to 213 fields: 101 ages, 55 heights and 57 blood types. Tom is separately counted as historical age, not current/death age.
- 540 birthdays, 252 ordinary ages, 21 ages at death, 342 heights, 321 blood types and 355 favorite-food entries.
- 670 roster identities still have no supplemental databook facts. Existing reference descriptions are separate. Empty does not mean canonically unknown.

## Source scope
Dated Portuguese Wano reports and French card-reader summary, SBS82/88 translations with dated Italian corroboration, dated Japanese Lucci/Hattori and Hatcha card reviews, and official indexed card errata. Secondary translations and transcriptions are labeled; this pass does not certify all original Japanese cards. No database cutoff is applied.

## Corrections and safeguards
Hatcha is individually mapped to the Numbers profile before applying the official height correction (3,675 cm). Lucci blood type XF is supported by a later named profile, not described as an official erratum. Tom remains 67 ten years before the card’s present; no death age is derived. Wano and SBS ages retain era labels. Hypothetical countries/jobs and animal motifs are labeled rather than treated as actual identity.

Conflicting Denjiro blood type, Onimaru form-height, Urouge hobby translation, Killer hypothetical country and other documented holds remain unfilled. Bagi273, Solon450 and Tank451 identities remain held. This is a targeted expansion, not an exhaustive completeness claim.

## Verification
All hosted and frontend regression tests passed. Added coverage asserts source integrity, unique IDs/field keys, visible qualifiers, historical age, held fields and individual Hatcha mapping. Existing Battle, authentication, saves, achievement and ranking code is unchanged. The only UI changes are a Historical age label, displaying existing singular source notes and the derived databook identity list.

The source helper will build/package the exact pushed commit; native private deployment verifies publication. Authenticated live UI and D1 checks are recorded separately if available.
