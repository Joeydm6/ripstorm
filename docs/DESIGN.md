# Design

You build a top, launch it once and watch whether you built better than your friend. There is no steering during a fight. All depth sits in the workshop, the launch and one tuning change between rounds.

## Decided

| Topic | Decision |
|---|---|
| Control | Launch only: power, straightness, tilt, start position |
| Match | First to 3 points. Spin out 1, ring out 2, burst 2 |
| Between rounds | Change one of weight, clamp or tip |
| Scouting | You see the rival's parts and stats, never their tuning |
| Luck | The better top is favoured, but luck counts and is always visible |
| Movement | Real weight, with anime exaggeration on heavy hits |
| Damage | Between light and serious. You never lose a part for good |
| Unlocking | Levels, crafting from scrap, story, drops. Medium pace |
| Stakes against friends | Honour, statistics, scrap and materials |
| Player | Your own builder, sturdy anime style, looks only |
| Modes | 1 v 1 and 2 v 2 first. Later free for all with up to 4 |
| Group | 2 to 10 friends |
| Screens | Menus upright, fight in landscape. Upright must stay playable |
| Money | Never sell power or random items |

## Loops

- **Round, about 20 seconds:** aim, pull, watch, learn why you won or lost.
- **Match, a few minutes:** one change per round, read your rival.
- **Session:** win a part or scrap, fit or craft it, test it, fight again.
- **Week:** beat a rival, challenge friends, climb the season table.

## What works today

Menu, first top, workshop with 24 parts and test bench, five rivals with home arenas, scouting, physical rip with a graded result, fight, finish replays, round report with measured matchup odds, a case with a cosmetic look after every win, the locker with 74 looks and shard forging, local leaderboard, settings, gift crate, opening film.

A normal page start plays the 16-second film with all eight players after the start tap. A signed-in player who has a top and opens a cup or duel link can resume directly from the first tap. Returning to the menu during play does not restart the film. Settings can replay it. Only a playback failure offers retry or continuation. To rebuild, run python tools/duels.py, python tools/opening_score.py and python tools/opening.py from the repository root with ffmpeg available. Review out/duels/new.mp4 before copying it to public/trailer.mp4 and updating the film version in game.js.

## Current local build

- Launch practice uses the real ripcord without rewards. Compare one tuning change at a time. After a loss, show a measured part suggestion if one improves the matchup. The first reward can lead straight back to that rival.
- My tops starts with three slots. Each of five circuit bosses unlocks one more. A slot keeps its own name, emblem, equipment, looks and career. The last five match finishes stay on that browser for replay and silent clip export where supported.
- Storm circuit adds twenty fights across the five arenas. Storm League uses twenty changed builds with stronger launches. The original ladder still controls arena selection.
- Only computer matches use material effects and wear. A part is shared by all saved builds that fit it. Steel preserves base stats. The first set stays functional and provides free replacements. The builder portrait is cosmetic. Free for all and 2 vs 2 use compact models in one-round computer exhibitions without wear or rewards.
- Invited players can sync, play live rooms, check head-to-head scores, compete in cups, watch locked rounds and see weekly and monthly standings. A private asynchronous challenge is an exhibition with no career or currency changes. See ONLINE.md for rollout and trust limits.

## Remaining work

Reliable competitive inventory, trading, networked four-player matches, continuous spectating, returning champion entrances, device playtests and the public-release review remain open.

## Known weak spots

- Never measured on a real phone. `npm run perf` counts load, it does not measure frame rate.
- The mechanical effects and combat mix have been auditioned in Chromium. Check impact weight on phone speakers. The original synthesised music remains in place.
- Attack against defence is lopsided when both use full sets. Mixed builds even it out.
- `sim.js` uses `Math.sin`, `Math.cos` and `Math.hypot`, which can differ slightly per browser. Do not let two phones simulate the same online fight on their own.
