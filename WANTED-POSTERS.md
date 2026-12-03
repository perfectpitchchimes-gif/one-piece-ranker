# Wanted Poster Mode

- Toggle in the Theme menu. Off on first visit, remembered on this browser.
- Light, Dark, System, and sound retain their independent preferences. The mode uses only `op-ranker-wanted-posters-v1`, never the ranking save or private account API.
- Judge, Roster, Board, Duel, Battle, and dossier portrait panels receive the frame. Small history and Ledger thumbnails remain quiet.
- Existing portrait assets, identity, placeholder handling, source citations, and crop metadata are unchanged. A visual scale creates room around each existing portrait without changing layout measurements. Judge verdict controls do not move when the mode changes.
- The decorative WANTED / DEAD OR ALIVE lettering is marked `aria-hidden`. Existing character names and image descriptions remain accessible. No canonical wanted status or bounty is inferred, and no amounts are added.
- The switch has a persistent checked state, keyboard activation, visible focus, and a description. Appearance remains usable when local storage is unavailable; that case lasts for the visit only.
- Existing PNG report exports keep their established export styling; this is a screen appearance mode.

## Artwork provenance

`public/assets/journal/wanted-parchment.lossless.webp` is original AI-generated parchment texture, made with the built-in image generation tool on 2026-11-10. It is not an official One Piece poster, licensed publisher asset, or reproduction of a specific character's bounty notice. Character portraits are not generated or modified. The generated PNG was losslessly encoded as WebP, with unchanged pixels.

Generation prompt: “Use case: stylized-concept. Asset type: web UI parchment texture for a One Piece-inspired WANTED poster frame. Generate a straight-on, perfectly rectangular unprinted sheet of warm old parchment, 2:3 portrait proportions, completely filling the canvas edge to edge. Rich but subtle cream/ocher paper fibers, irregular sepia aging and tiny ink speckles at the very outer edges, slight worn creases, brighter calm ivory-tan middle. An authentic nautical manga bounty-poster feel. No perspective, no curled corners, no cast shadow, no border line, no letters or words, no numbers, no logos or seals, no characters or faces. This is a blank decorative background only; precise WANTED typography and unchanged existing character portraits will be layered by code.”
