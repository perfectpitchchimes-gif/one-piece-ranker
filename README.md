# One Piece Ranker

Private owner-only ChatGPT Site. The same origin, roster IDs, browser save keys, schema version 5 and JSON backup version 3 are preserved. Source frontend is `public/`; build output is `dist/client/` plus an authenticated Worker.

## This update

- Surprise-only trophy discoveries, six new pixel-art keepsakes and optional pins.
- Suggested and chosen voyage topics reuse existing Judge and Duel flows.
- Personal free-form dossier notes and honest per-character Ledger history survive local saves, JSON backups and private sync. See review/journal-refinements.md for migration and verification.

- Character dossiers open in place from Roster, Board and Duel with source details and clear ranking evidence.
- Private browser-save sync adds append-only account-scoped backups, explicit conflict review, recovery downloads and pause controls.
- Shared lossless WebP parchment reduces HTML payload while preserving its pixels.

- Duel choices provide explicit feedback. Equal preferences share ranks, uncertain comparisons remain unresolved, Quick Rank stays labeled as an estimate, and matchup selection prioritizes coverage and relevant neighbors.
- Ledger snapshots preserve up to 20 named or dated ranking moments locally and in JSON backups. Tier movement, new rankings, and supported precise positions are compared separately. Legacy, estimated and incomplete orders do not imply exact ranks.
- Hosted Battle infrastructure adds account-scoped D1 history and private R2 images. Generation remains disabled until an approved server-side API connection and explicit enablement. No credentials or private archives are included or migrated.

## Verification

`npm test` runs 126 hosted checks plus 591 frontend and legacy-regression checks using fake providers and synthetic saves. `npm run build` bundles only the Worker and public assets. The `qa/` code is test-only legacy compatibility support, not deployed server code.

Centralized browser checks used artificial local-preview fixtures: old save import, shared ties, precise completion, Quick Rank feedback, Ledger comparison, snapshot save/reload, and 320px/390px narrow layouts. No production browser save was inspected or replaced. Live provider generation and multi-minute streaming remain unverified and disabled.

See HOSTED-BATTLE.md for the gated configuration and limits. Do not enable paid generation, read an old key, or migrate historical data without separate authorization.

See PRIVATE-SAVE-SYNC.md and review/combined-release.md for recovery details, checks and verification limits.
