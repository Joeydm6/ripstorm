# Ripstorm

Mobile browser game: chrome battle tops on a storm platform at sea. Read `docs/DESIGN.md`, `docs/STYLE.md` and `docs/ROADMAP.md` before you plan any work.

**Joey** owns the project. Answer him in Dutch, plainly. All text inside the game is English.

## How to work here

1. Take the next open milestone in `docs/ROADMAP.md`. Ask Joey only what you cannot decide yourself, with a recommendation.
2. Build it, then test gameplay, graphics and loop. Look at the screenshots, do not just check that the script ran.
3. Write findings, change and result in `docs/LOG.md`. Fix, test again, then move on.
4. Commit in small steps. Tick off the milestone only when its acceptance list passes.

Joey judges on feel. He rejected: a demo with only a fight, hit words that fill the screen, anything that stutters, thin sounds, menus that look plain.

## Commands

    npm install && pip install -r requirements.txt && playwright install chromium
    npm start            # http://localhost:8080
    npm run balance      # the four starter tops against each other
    npm run mixed        # random mixed builds
    npm run costs        # refit part costs after changing a part effect (writes sim.js)
    npm run tour         # every screen, portrait and landscape, images in out/
    npm run perf         # draw calls, triangles and shader compiles per screen
    cd server && npm run dev   # local Worker for accounts and live rooms on :8787
    cd server && npm test      # two players against the local Worker

`tools/audio.py` and `tools/crowd.py` render all sound, and need ffmpeg. `tools/trailer.py <scene>` and `tools/trailer_mix.py` film the trailer.

## Rules

- Never use the Beyblade name, characters or designs. Everything here is original, and stays that way.
- `sim.js` holds the whole fight and draws nothing. All luck comes from the seed.
- A part exists in three places that must agree: its effect in `TRAIT` (sim.js), its sentence in `PART` and its report line in `DID` (parts.js).
- After a change to `sim.js`: starter tops average 45 to 55% wins, mixed builds stay between 20 and 80%.
- Nothing builds geometry or compiles a shader during a fight. New effects are warmed up in `warm()` (game.js).
- Budget in a fight: 650k triangles, 230 draw calls. Targets are the Samsung S23 and iPhones.
- iPhone Safari has no orientation lock, no vibration and no autoplay. Everything must work without them.
- `private/` holds friends' names and gift codes. It is ignored by git. Never copy its contents into the code, a commit, an issue or a log.
- Keys in the browser: none. Only the Worker in `server/` talks to Neon; `DATABASE_URL` and `SESSION_KEY` are Wrangler secrets. See `docs/ONLINE.md`.
- A live round is computed by the Worker with `sim.js`; phones only play back its track.
- Family names in code are Dutch for historical reasons: aanval, verdediging, uithouding, balans. Slots: kern, slagring, frame, schijf, hoogtestuk, punt.
