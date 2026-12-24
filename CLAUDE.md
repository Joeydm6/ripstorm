# Working on Ripstorm

- All in-game text is English. Short and dry. Capitals with exclamation marks only in hit words.
- Never use the Beyblade name, its characters or its designs. Everything here is original.
- Style: polished chrome, deep sea colours, lightning yellow. Realistic metal at rest, comic energy on hits.
- Targets: Samsung S23 and iPhones. Graphics step down automatically when frames take over 21 ms.
- After any change to `sim.js`, run `npm run balance` and `npm run mixed`. No family should average above 60%.
- After any change to a screen, run `python3 tools/tour.py` and look at the images in portrait and landscape.
- Every part has its own effect in `TRAIT` (sim.js), a sentence in `PART` and a report line in `DID` (parts.js). Keep the three in step.
- Nothing may compile or build geometry mid-fight: new effects go through `warm()` in game.js.
- Never commit friends' names, invite codes or keys other than the Supabase publishable key.
- Next: Supabase accounts with player name and password, invite codes, online rooms, gift opening, trailer.
