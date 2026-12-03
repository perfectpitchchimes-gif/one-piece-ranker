# Reversible portrait presentation rollout

Approved baseline: Luffy +25%, Sugar +18%, Buggy +18%. All 1,258 roster entries were contact-sheet screened, with paired previews for candidates. The final list contains 152 visually checked modest zooms (8–25%). Source-matched gradients cover unused space for 1,213 uncropped portraits; the 25 existing identity-isolating crops remain exactly unchanged. All 20 portrait holds retain their honest initials. No face detector, replacement illustration, guessed group identity or permanent crop is used.

`public/assets/portrait-treatments-data.js` is presentation metadata keyed by stable character ID and guarded by the exact source asset hash. Palette colors come from bands along each image's outer edges. The three approved prototypes retain their supplied colors. Detailed scenery only approximately matches; this is not scene extension. Recommendations and rationale are retained in `portrait-treatment-review.json`. Existing close-ups, context/group shots, creatures, objects, and uncertain or very low-resolution art retain their original framing.

`portrait-treatments.js` contains the shared DOM/export presentation. CSS container units scale images uniformly within square cards and taller/wider Judge windows, preserving intrinsic image proportions. The original source records, source hashes, normalized crops and legacy export bundles are unchanged. The update adds no ranking preference, save migration, account request, authentication change, generation, or wider sharing. Wanted appearance remains independent and uses the same edge fill inside its existing visual frame.

## Verification

- 131 hosted checks and 615 frontend/legacy regression checks pass (746 total).
- Full existing byte-hash, stable identity/crop, held-portrait, and source-bundle preservation checks pass.
- Dataset checks cover all 1,238 portrait records, 25 original crops, 152 zooms and 20 holds. All treatment coordinates and palettes are finite/bounded; mismatched asset hashes safely ignore stale presentation metadata.
- Canvas/DOM square geometry and gradients agree. Existing PNG export, ordering, failed-image fallback, placeholders and download regression checks pass.
- Actual Chromium preview uses isolated synthetic save fixtures only. Standard/Wanted and light/dark checks passed. The rank-button rectangles and portrait wrapper dimensions were exactly unchanged before/after at 320, 390 and 768 CSS px. No page horizontal overflow appeared. Desktop light/dark and standard/Wanted buttons also matched.
- Mobile ranking Buggy to A advanced to Mohji; Undo returned to Buggy. Roster and Luffy dossier portraits loaded and displayed correctly. Before/after gallery used the actual portrait component for 12 representative entries (22 loaded image instances, two intentional placeholders), including full body, landscape, existing crop, animal, object, very low-resolution concept art and held identity.
- No original portrait asset, production user save or account backup was edited. No new identity or chronology certification is claimed.
