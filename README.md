# Ripstorm

Mobile spinning top battle game. Build a top from 24 parts, scout your rival, pull the ripcord. First to three points.

    npm start          # http://localhost:8080
    npm run balance    # thousands of simulated fights between the four families
    npm run mixed      # win rates of random mixed builds

| File | What it does |
|---|---|
| `public/sim.js` | The fight. No rendering, fixed time step, all luck from one seed |
| `public/parts.js` | Part names, interface stats, rivals, scouting texts |
| `public/kit.js` | 3D models of tops, launcher and bowl, all generated in code |
| `public/sets.js` | Workshop hall, sea, light shafts |
| `public/game.js` | Screens, progress, camera, main loop |
| `public/bench.js` | Test bench in a worker: 180 real fights per build |
| `public/audio.js` | Music and effects mixer. Files come from `tools/audio.py` |
| `tools/` | Balance, screen tour, load test, audio, trailer |
| `docs/` | Design, style, roadmap and log |

Setup and working rules are in `CLAUDE.md`.
