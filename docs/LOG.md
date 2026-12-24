# Log

Newest first. One entry per test round: what was found, what changed, what the result was.

## Gift polish integration, 24 December

Found: the five worktrees needed integration in the shared game loop. The arena shader had a syntax error, wide layouts hid tuning and the storm stands put some fight frames above the draw-call budget.
Changed: merged the physical rip, edge catch, trailing-top surge, finish replays, victory and reward crate, and five rival home arenas. Batched the storm grandstand lights, warmed both render paths, reduced peak impact lighting, added numerical scores and pull power in the round report, moved tuning forward, and replaced the normal and heavy impact samples.
Result: desktop Chromium passed portrait and landscape match, reward reveal and part selection checks. A separate deterministic browser test covered edge catch, spin out, ring out and burst. Inspected launch, fight, report and reward screenshots. All five arenas stayed within budget in the sampled fight frames, peaking at 213 draw calls and 614k triangles, with no shader links in those frames. Across 300 fights per distinct starter pairing in each arena, mean starter win rates were 45.0 to 53.9%. Sampled mixed builds were 20.3 to 76.6%. Real phones, speakers, 4G and iPhone trailer playback still need a device check.

## Five arenas, 24 December
Found: only the storm arena existed. The first arena branch left Cloud Deck and The Sinkhole as empty placeholders.
Changed: added storm Platform 7, frozen Rime Shelf, tropical Reef, jungle Sinkhole and high-altitude Cloud Deck, each with a separate bowl, environment, lights and crowd. Rivals now take fights to their own arena. Bowl rules add a subtle ridge and ice slip, coral roughness, a deep high rim and a low deck rim.
Result: starter balance samples stayed within 45 to 55% on Platform, Reef, Sinkhole and Cloud Deck. Rime's first ridge was too strong and pushed Attack to 58%, so it was reduced to a gentle ridge before integration. The automated arena screenshot tour stalled in this environment before producing its sheets.

## Playtest, 24 December
Found: black/blue flash frames after heavy hits (bloom overflow suspected), shaders compile mid-fight when auto quality drops bloom, hit sounds live below 100 Hz and clip so phones play thin tinks, tuning choice hidden below the fold, score unreadable, Fit it now and leaderboard broken, tilt is a trap and start position does nothing, comebacks rare. Full list and ranked ideas in `docs/PLAYTEST.md`.
Changed: nothing in the game yet.
Result: desktop GPU runs the fight at 4.2 ms per frame; phones not measured.

## Milestone 1, gift live, 24 December
Found: no friend's name or code in tracked files or the history. Commits would have carried Joey's work e-mail, so this repo now commits with his GitHub noreply address. Pages can only serve the repo root or docs/, so public/ needs a workflow.
Changed: public repo joeydm6/ripstorm, Pages deploys public/ through `.github/workflows/pages.yml`. `tools/check_private.py` runs as pre-push hook and blocks private/, names and codes in files or history (tested with a planted name). `gift_test.py` takes the live URL.
Result: all eight codes open on https://joeydm6.github.io/ripstorm/, crate, pick and menu look the same as local. Load to "Tap to start" with a software GPU: 8.7 s on fast 4G, 7.2 s on slow 4G, 0.25 MB before the tap. Trailer has its index up front and the server answers range requests, which Safari needs. Not yet checked on a real S23 or iPhone. Pages actions warn that Node 20 is deprecated; harmless for now.

## 0.5, 24 December
Gift crate with encrypted cards, personal finishes, 22 second trailer. All eight codes open. Gift tops win 40 to 62% against each other.

## 0.4, 24 December
Found: hit words too big, stutters, workshop too simple, tip hardly visible, parts must change results, arena needs a crowd.
Changed: all 24 parts have their own effect, hologram inspection, test bench, stands with a crowd, replays. Removed the pause on every hit, halved the triangles, preloaded everything.
Result: starter tops 48 to 50%, mixed builds 22 to 75%, 19 hits in 16 seconds.

## 0.3, 24 December
Found: feels like a two minute demo, no menu or workshop, bad music, pinging hits, ring too small.
Changed: menu, workshop, scouting, rivals, new audio, bowl 26% wider.

## 0.2, 24 December
Found: too slow, tops circle each other instead of attacking.
Changed: tops charge, steeper bowl, glow, lightning, launcher. Hits per round from 11 to 21.

## 0.1, 24 December
First playable fight.
