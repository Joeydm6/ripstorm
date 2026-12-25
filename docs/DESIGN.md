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

Menu, first top, workshop with 24 parts and test bench, five rivals with home arenas, scouting, opening cinematic, physical rip with a graded result, fight, finish replays, round report with measured matchup odds, a case with a cosmetic look after every win, the locker with 74 looks and shard forging, local leaderboard, settings, gift crate, trailer.

## What does not exist yet

- Online on the live site: accounts, cloud save and live rooms are built and tested locally (`docs/ONLINE.md`), but the Worker is not deployed yet. Rewards in live matches are still worked out on the phone, and the leaderboard only knows this phone.
- Wear and repair between matches, materials (steel, brass, titanium, polymer), melting parts down.
- Story chapters, bowl and build-slot unlocks. Level-ups grant finishes or scrap, wins grant a case.
- The builder character.
- Seasons, tournaments, trading, spectating.

## Known weak spots

- Never measured on a real phone. `npm run perf` counts load, it does not measure frame rate.
- Music and effects are synthesised in code and were never judged by ear while making them. Expect to replace the music.
- Attack against defence is lopsided when both use full sets. Mixed builds even it out.
- `sim.js` uses `Math.sin`, `Math.cos` and `Math.hypot`, which can differ slightly per browser. Do not let two phones simulate the same online fight on their own.
