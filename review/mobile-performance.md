# Mobile and performance pass

Base: deployed Sites version 14, source a46a7ba647ee8d2d529a744ec0200199370e1660. Changes are local and have not been deployed.

## Implemented

- Replaced the 2.62 MB inline base64 parchment PNG with a shared cacheable lossless WebP. Every section now references the same asset.
- The decoded 1536 × 1024 RGBA pixels are identical to the original PNG (Pillow ImageChops equality check).
- Preserved the original PNG asset for compatibility. No roster, ranking, storage key, achievement, authentication, or catalog behavior changed.
- Added a payload regression test for HTML size, compressed HTML size, reuse of the background, valid WebP header, and image byte budget.

## Measured bytes

- Main HTML: 6,590,370 to 3,968,020 bytes, a 39.79% reduction.
- Main HTML, gzip level 9: 2,524,604 to 617,445 bytes. The new background is a separate 1,432,988-byte response.
- Background: 1,966,834-byte PNG to 1,432,988-byte lossless WebP, a 27.14% reduction.
- Estimated cold HTML-plus-background transfer, using gzip-9 HTML and the WebP file bytes: 2,524,604 to 2,050,433 bytes, an 18.78% reduction. This is a byte estimate, not a production network measurement. Other unchanged resources are excluded.
- The browser Navigation Timing API confirmed local preview decoded HTML decreased from approximately 6.59 MB to 3.97 MB. Preview-only storage-key names add 1,262 bytes to each test HTML document.
- Local timing samples were collected, but the before load was cold and the after load used cache. They are not a fair latency comparison and are not evidence of a production speedup.

## Mobile and persistence checks

Used the managed local preview in Chromium, through a 390px and 320px responsive iframe. This checks responsive CSS, not an actual iOS/Android device. A dedicated op-mobile-qa-* save namespace was used only in the test copy; production files retain the original keys.

- Judge and the existing character details/source disclosure fit the narrow viewport. At 320px, document and body scrollWidth were both 320px.
- Roster search for Shanks and the Judge navigation worked at 320px. Character summary, source labels and citations remained readable.
- Luffy assigned to S unlocked the existing three qualifying trophies. Trophies showed 3 / 279 and all three remained after reload.
- Unlocked/all filters and category selection worked. Locked cards and custom sprites rendered at 320px without horizontal document overflow.
- Top navigation is intentionally horizontally scrollable; offscreen nav items are not document overflow.
- At the first 390px sample the iframe had a 375px content area plus a 15px native scrollbar; document and body widths were 375px.

## Verification limits

- Production navigation reached the private site's Continue with ChatGPT screen, then the OpenAI login form. No signed-in session was available. Real production persistence and authenticated Databook requests were not verified.
- No production saves were read, imported, reset or overwritten. No authentication secret was entered. No paid generation was attempted.
- The current static preview does not serve the catalog API. This pass tested the existing static character details and sources, not a successful Databook API response or the concurrently developed dossier changes.
- npm test passed with the new payload test and all 553 frontend/legacy checks. npm run build passed.
