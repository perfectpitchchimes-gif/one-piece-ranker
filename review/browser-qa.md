# Browser verification

Verified using managed preview and synthetic ledger-comparison fixture, never the production origin. Desktop viewport 1000px; responsive iframe content viewports 390px and 320px (native scrollbar allowance excluded from content width).

- Imported old schema-5 fixture: 9 decisions, one favorite, one skipped character and two snapshots survived.
- Before/Current comparison showed Blackbeard F to A (+4 tiers), Robin C to A (+2), Nami A to C (-2), Mihawk and Chopper new. Legacy orders correctly had no inferred exact position.
- Precise S comparison tied Luffy and Zoro, ranked Mihawk higher, then showed rank 1 and shared ranks =2.
- Saved third snapshot “Verified ties”; reloaded and confirmed 3 snapshots and evidence survived. Snapshot disclosure reset collapsed.
- Added fourth S member and started Quick Rank; first choice feedback remained explicitly estimated, and next matchup selected the two previously unseen characters.
- At 320px content width, body scrollWidth was 320px. At the first 390px wrapper (375px content plus scrollbar), body width equaled scrollWidth. Snapshot controls wrapped and remained usable. Native mobile-device rendering is not separately tested.
- Battle disabled in static preview. Hosted authentication/storage checks are separate from preview; paid generation was not attempted.
