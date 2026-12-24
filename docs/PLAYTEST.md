# Playtest, 24 December

Five testers: one full match by hand on the live site (real desktop GPU), four agents with scripted play in portrait and landscape (fight, session loop, sim data, looks/sound/performance). Raw output, screenshots and scripts sit in `out/playtest/` (not in git). Every bug below was checked in the code or the frames before it went on this list.

## Bugs that hurt feel today

| # | Bug | Where | Size |
|---|---|---|---|
| B1 | Whole frames go black or blue 1 to 3 frames after a heavy hit or lightning. 0 with bloom off, so likely the HalfFloat bloom target overflows (hit light at the contact point, bolt colour 6/7/4.6). Seen in SwiftShader, verify on a phone | game.js hit light, kit.js bolt | S |
| B2 | Auto quality turns bloom off during a fight; the direct `ren.render` path was never warmed, so shaders compile mid-fight exactly when the phone already struggles | game.js:221, 231, `warm()` | S |
| B3 | Hit sounds are 78 to 93% energy below 100 Hz, peak 1.4 to 1.5 (clipping). Phone speakers drop that, leaving thin ringing tinks. Big hits sound quieter than normal hits on a phone; rip and cheer drown the metal | tools/audio.py, public/audio | M |
| B4 | Spin hum loop seam jumps every 1.8 s; menu loop clicks | spin.mp3, menu.mp3 | S |
| B5 | "Change one setting" sits below the fold behind the sticky button, in the round report and the landscape briefing. The one decision of the round is easy to miss | style.css, index.html | S |
| B6 | Score is unreadable: tiny dashes in the HUD, the report says "+1" without the standing | game.js HUD, report | S |
| B7 | "Fit it now" opens the slot but keeps the old part selected | game.js:163 | S |
| B8 | Leaderboard: beating a rival takes only 15 points off them, you stay below rivals you beat | game.js:180 | S |
| B9 | End screen and next aim screen still show stale HUD bits (clock, old part feed labels replay) | game.js `show`, feed | S |
| B10 | Launch word (PERFECT!/RIP!) sticks to the top for 3 s over the first clash; hit words in landscape get pushed under the HUD | game.js pop | S |
| B11 | Per-frame allocations in the fight loop (rain arrays, forced layout in `feed`, line canvas resize). Script spikes of 44 to 82 ms seen | game.js:33, 142, 188 | S |
| B12 | Part thumbnails not preloaded; truncation at 360 px wide; vibration toggle shown on iPhone; silent switch mutes Web Audio | various | S |

## Sim findings (numbers from `out/playtest/sim/`)

- Tilt is a trap: flat launch is best in 13 of 16 matchups, tilt costs spin for the whole round, while the aim screen sells steep. The CPU picks tilt at random.
- Start position does nothing (50% to 48% across the slider).
- Power decides the most (26% to 58%). The same max-power flat launch every time wins 73%.
- Comebacks are rare: 0.16 spin lead changes per round, 7% of winners were behind. Ring outs are blowouts (1.48x the threshold), near misses are rare.
- The storm surge is the biggest piece of luck: the top that gets it wins 73%.
- Starter counters are near-absolute over a match (attack vs defence 3%).
- Scout pick is static and wrong against stamina rivals (sharp tip suggested, round tip wins twice as often).
- Parts are well balanced (48 to 52% each). Buoy Spacer's trait fires in 2% of rounds.

Prototype that passed every rule: **edge catch** (P2b). Most promising: **surge to the trailing top** (P4: lead changes +44%, surge luck 73% to 58%; Balance starter at 58% needs a `SET` tweak).

## What makes it cooler, ranked

1. **Launch you can feel:** power meter on the pad while pulling, launcher and cord in view, the rival visible on the aim screen, pull numbers in the report ("Your pull 92%, rival 74%"). Make tilt and start position real choices instead of a trap and a dummy.
2. **Comebacks and finishes:** surge goes to the trailing top; spin out gets a slow-motion last-wobble replay like the burst; ring out replay follows the flying top; edge catch with a teeter on the rim. A late storm phase (lightning, crowd, surge) instead of 5 s of weak tapping.
3. **A report that explains why:** both tops' spin as a small graph, the rival's key moment, a scout pick that reacts to how you lost, the match score.
4. **Victory momentum:** main button "Next: Kade" with an unlock moment, Fit it now preselects the new part, the crate reveal (best anticipation asset, new players never see it) reused for part drops and level ups, winning top in the hero shot.
5. **Show the storm:** sea and horizon in menu and launch shots, sky lightning every 6 to 15 s with a thunder crack, slanted rain with splashes, crowd in palette colours. Budget is tight (fight at 94% draw calls, 96% triangles): pay with the shadow pass or crowd.
6. **Who is who:** a volt marker or seam on your top, buoy on the rival; first rival never your own family or colour.
7. **Friends before accounts:** challenge link with a build in the URL hash, fought locally as a rival, result shareable. Gives the gift group something to send each other right away.
8. **Life after 20 matches:** content runs out at about 15 to 20 matches (5 rivals, 18 parts), scrap and levels have no use. Milestones 4 and 5 cover this; until then cosmetic finishes per level and rematches with re-tuned rivals.

## Not verified

Real frame rate, heat and touch feel on an S23 or iPhone; how anything sounds by ear; iPhone silent switch; Safari mp3 loop offsets.
