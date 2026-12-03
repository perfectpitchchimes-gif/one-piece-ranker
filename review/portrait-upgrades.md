# Portrait visibility pass

Baseline: private v23, commit 0f69bcde274da54a220770d9272bc71bcedfbe74.

All 1,258 roster entries were visually screened in contact sheets. This update adds 348 verified higher-resolution same-art sources and 53 conservative, reviewed framing adjustments: 365 distinct entries improved. It does not claim every portrait problem is solved. The machine-readable source provenance and remaining queues are in public/assets/portrait-upgrades.manifest.json.

Original files, source records, 25 normalized identity crops, concept-art labels, and 20 absent-portrait holds are preserved. Each replacement is guarded by the original asset hash and a SHA-256 hash of the exact downloaded bytes. Nine source rectangles reconstruct existing thumbnail framing from larger originals without altering the files. Crop CSS and Canvas preserve source proportions. New files are local and lazy-loaded, with no runtime third-party image requests. Explicit file-based PNG export loads preserved original bytes through bounded, isolated export bundles. No image was generated, AI-upscaled, sharpened, or repainted.

139 original low-resolution entries still lack a verified replacement. Some accepted originals remain intrinsically small or visually limited; higher-resolution concept scans remain sketches, and dark or back-facing art remains dark or back-facing. Source lookups after ID 440 were interrupted by a network approval cancellation; that action was not retried. No portrait chronology policy was widened. All changes are presentation/source assets, not ranking or storage logic.

## Verification

- 150 hosted checks and 615 frontend/legacy checks pass (765 total).
- Source byte hashes, offline export identity, original metadata/hold preservation, source allowlists, framing guards, bounded coordinates, and CSS/Canvas crop proportions are covered.
- No source or build file exceeds the 25 MiB static asset limit. Export bundles are each under 5 MiB and are absent from initial page requests. New metadata is approximately 104 KiB; 49.1 MB of authentic source files load only when requested.
- Managed-browser preview showed the actual Judge portrait load at 686×1435 instead of 114×238, with desktop ranking-button rectangles unchanged.
- At both 320px and 390px iframe widths, all ranking-button rectangles exactly match baseline, no horizontal overflow appeared, and the larger portrait loaded. A two-frame preliminary fixture intentionally triggered shared-save conflict detection; isolated single-frame checks were then used for final measurements. Production user saves were not inspected or changed.
- A 22-entry before/after gallery loaded all 44 image instances, including matched source rectangles, main characters, small Charlotte portraits, concept sketches, and recentering exceptions.
- Static preview has no hosted database/private-sync API; no paid generation or production save migration was attempted.
