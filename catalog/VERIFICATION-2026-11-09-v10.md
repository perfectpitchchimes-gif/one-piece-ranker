# Catalog v10 verification, November 9, 2026

This release adds 199 source-attributed supplemental facts across 97 existing roster IDs, bringing coverage to 2,695 supplemental facts across 600 roster IDs and 9,231 combined reference claims. All 2,496 previously admitted supplemental records are byte-for-byte equivalent after JSON parsing. No roster IDs, Battle implementation, ranking logic, personal-save schema, achievements, access configuration, or storage bindings changed.

## Source review

- Early and official profiles: 27 new facts, including Tashigi, Apoo, Drake, Kuro, blood types and qualified vessel dimensions. The indexed official pages and third-party translations are identified separately.
- SBS and dated Vivre Card reviews: 86 new facts covering volumes 75, 77, 83, 84, 88 and 112, Germa/Big Mom profiles, historical ages, Roger crew roles, and New Giant Warrior Pirates. Sources are labeled as secondary when the original Japanese page was not inspected.
- Wano and Revolutionary profiles: 86 new facts. Denjiro blood type XF, Ashura Doji height, and Kawamatsu height were read directly from reproduced Japanese cards. Onimaru height is explicitly human/Gyukimaru form. Other profiles retain their dated secondary classification.

Ship height is a bottom-to-flag vessel dimension, separate from character height. Ship length is front to back. Both display in centimeters with visible qualifiers. Age-at-death, historical ages, era-specific ages, hypothetical answers and historical crew roles remain distinct.

## Coverage and remaining work

The original 1,510 candidate keys reconcile as 1,394 same-field records, 20 age-at-death records, two historical ages, two ship heights and 92 unresolved keys. This reduces the previous unresolved count of 213 by 121. The remaining keys cover 73 characters: 39 ages, 31 blood types and 22 heights. The 121 single-calendar birthday leads and three legacy identity holds remain. This is not a full-canon completeness certification.

All 31 reviewed artifacts reconcile with zero missing admitted field keys. Older unresolved notes have been filtered against the current merged keys; the latest unresolved explanations are retained in KNOWN-GAPS.txt. No disputed values were chosen by source majority, and no present-day ages were calculated from historical ages.

## Verification boundary

The native read-only database inspection before publication showed catalog releases through v8, not v9. The live browser required owner sign-in. No authentication bypass, sign-in, audience change or database write was attempted. Catalog v10 initializes through the existing authenticated character read path; local tests verify catalog-only writes and idempotency. Live initialization remains unverified until an authorized authenticated request succeeds.

## Automated checks

All 686 tests passed: 124 hosted-worker tests and 562 application regression tests. Added assertions cover ship units, historical-age distinctions, direct Denjiro source attribution, Onimaru form, SBS 112 context, retained identity holds and current catalog totals.
