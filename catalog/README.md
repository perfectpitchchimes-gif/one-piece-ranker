# One Piece reference catalog

The private Site now uses a versioned SQLite-compatible D1 reference catalog. It preserves all 1,258 canonical roster IDs and keeps reference facts separate from personal rankings, achievements, and Battle history.

## Source of truth and releases

- `reviewed-databook-facts.json`: admitted source-attributed supplemental facts.
- `../qa/server/character-grounding.json`: existing reviewed reference claims.
- `../scripts/prepare-catalog.py`: combines eligible claims and supplemental facts into the versioned Worker dataset.
- `../worker/data/catalog.json`: generated release metadata, identities, facts, and sources. Its metadata gives current coverage counts.
- `../worker/catalog.mjs`: atomic, idempotent reference import and read paths.
- `../drizzle/`: supported append-only schema migrations.

Each release is stored under its own version. A release marker is written last in the same atomic import. Old releases remain available in the database; current reads select the bundled release. No catalog import changes user-save or Battle tables.

## Admission policy

Facts require a stable character identity and traceable source. The database includes all published material without a chapter cutoff, following the user’s updated scope. Edition, date and era context are retained; contradictory sources are not silently combined. Clearly attributed official errata can correct older card errors. This scope change does not change Battle’s separate chapter policy. Secondary translations are identified as secondary, not certified original Japanese transcriptions.

Unknown fields are omitted. Disputed sources, ambiguous portraits, and unsupported individual/group mappings are withheld. Conditional measurements and form-specific preferences retain visible qualifiers. Bagi (273), Solon (450), and Tank (451) remain identity holds.

The initial offline index import contained 1,510 candidate facts for 779 matched identities. Those figures describe the original staging inventory, not current admitted coverage or remaining work. Candidate index rows are not automatically publishable.

## UI and validation

Character profiles load admitted facts from `/api/catalog/character?id=<id>` behind the Site's owner-private boundary. Sources include editions and links. Personal-data and Battle endpoints retain their existing visitor authentication.

Checks cover immutable IDs, source references, cutoff eligibility, withheld conflicts, catalog-only writes, import idempotency, and existing application behavior. Live catalog reads are checked when an authenticated owner session is available. Deployment success alone does not establish that the new reference release has initialized in D1. Source coverage remains partial; a populated field does not imply every original card or later revision has been inspected.
