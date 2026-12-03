# One Piece Ranker: private hosted Battle

This is a staged update for the existing owner-private ChatGPT Site. It preserves the v2 frontend, roster IDs, same-origin browser save keys, and source-grounded Battle engine. Nothing has been deployed by this change.

## Included

- A Cloudflare Worker with authenticated, user-scoped Battle endpoints.
- D1 schema-only migration for a durable request ledger, partial results and history.
- R2 image storage, readable only through authenticated, owner-scoped routes.
- Exactly two bounded Responses requests and one image request per explicit Battle click, without automatic provider retries.
- Durable deduplication across Worker restarts, one active run per user, cross-instance cancellation, stale/interrupted-run recovery, and a default limit of 10 accepted starts per UTC day.
- Precise setup-needed UI, history, and preserved in-app generation while the user visits other sections.

No existing private Battle archive, API key, credentials file, or user browser save was imported or read. Old local archives remain separate.

## Local validation

Run `npm test`, then `npm run build`. The suite uses fake provider responses and an in-memory SQLite adapter for D1. It includes the real, source-grounded pipeline with mocked provider responses. No test uses a real API key or makes a paid request.

The build bundles `worker/index.mjs` to `dist/server/index.js`, copies `public/` to `dist/client/`, and emits Sites metadata and migrations. The Worker is self-contained and does not need Node filesystem APIs. R2 and D1 binding names are `BUCKET` and `DB` respectively.

## Integration

The source checkout used as the baseline was `one-piece-ranker-private-publish`, v2. Other frontend work should be merged into `public/index.html`; `integration/battle-ui.patch` contains only the Battle-specific frontend edits against that baseline. Copy unchanged frontend assets into `public/` if updating them. The publish checkout must include `worker/`, `db/`, `drizzle/`, `scripts/`, `test/`, `package.json`, `package-lock.json`, `drizzle.config.ts`, `.gitignore`, `.env.example` and the updated `.openai/hosting.json`.

Preserve the existing project ID and owner-private access. The source manifest intentionally omits `static`; it declares `d1: "DB"` and `r2: "BUCKET"`. This is a static-to-Worker migration, not a new Site.

Only the owning conversation should open/synchronize the remote source and publish using the current Sites source helper, exact source SHA and private deployment tool. Migrations are schema-only; do not seed or upload historical battles.

## Required live setup

1. Use the official OpenAI Developers API-key workflow and obtain its required per-action approval for this Site. Do not copy or reuse the old local credential. If that plugin is unavailable, the user must enable it.
2. Configure `OPENAI_API_KEY` as a secret through Sites. Never put it in source, the browser, a manifest, a chat message or an automation prompt.
3. Set `BATTLE_ENABLED=1` only after the hosted connection is approved. `BATTLE_DAILY_LIMIT` is optional, 1–30, default 10. These do not change the per-run model configuration or budget estimate. Deployment is required after runtime configuration changes.
4. Publish the exact tested source with D1/R2 provisioned by Sites, preserving access.
5. Verify signed-in status/history and a single explicit test battle when authorized. Real provider availability and multi-minute Cloudflare streaming behavior remain unverified until that hosted check. Do not report live generation as verified before it happens.

The existing model configuration is preserved: gpt-6.1-terra for the two text stages and gpt-image-2.6-sunburst for one 1536x1024 image. The reviewed cost forecast is $0.99456 per complete run and the UI says up to $1 estimated; image billing is not protected by a provider-enforced dollar cap. Failed or interrupted accepted starts count toward the daily limit and may incur charges.

## Runtime behavior

Generation stays attached to a bounded streaming HTTP request rather than depending on a detached multi-minute `waitUntil` job. Status/history GETs never generate or resume work. Closing the whole tab or a lost connection may interrupt generation; any checkpointed text remains in history, and the durable run ID is never replayed. Cancellation stops later stages; an already sent request may still be billed.

History is account-scoped. Ranking saves remain in the same browser storage on the unchanged Site origin, so they are not migrated to D1 or overwritten by this change. Existing completed images/text on another origin are not automatically uploaded.
