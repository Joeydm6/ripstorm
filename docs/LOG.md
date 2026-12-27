# Log

Newest first. One entry per test round: what was found, what changed, what the result was.

## Passwordless Storm Cup invitations, 27 December

The old gift opened a crate but required a separate password form for online play. A previous offline release could also keep showing that form. The invite entry page now updates a cached release. Tapping the personal card creates or resumes the account by invitation. The top choice saves immediately. The group receives a separate cup link. Card previews in gift_test.py intercept account requests to avoid consuming real invitations.

The local Worker tests covered concurrent first use, invalid and public identifiers, name conflicts, saved progress, legacy sign-in and password resets. The first reconnect run timed out during development. A clean run passed the 30-second forfeit and all bracket sizes. A browser test exposed two storage errors on blank test pages. Scoping test setup to the local game origin fixed those. Chromium then passed the film, crate, eight passwordless entrants, a second profile restoring the same top, sign-out, legacy sign-in, a match, reconnect, bracket return and spectator playback. Inspected invitation, lobby and draw screenshots. Reduced the type size for long player names after seeing a clipped synthetic name. A separate cache test upgraded the preceding release and retained the gift fragment. Physical phone checks remain open.

## Storm Cup mobile release rehearsal, 26 December

Two connection failures reproduced in the earlier rehearsal. A third test showed that repeated drops could leave a socket in CLOSING and an old server timer could expire before the next absence was due. The client now waits for its own seat snapshot, resends only an unaccepted launch, keeps a playing track and recovers a missed round from the server. An authenticated cup or duel link skips the 16-second film. A fresh disconnect gets a fresh 30 seconds. When both players are away the clock pauses. The server keeps a finished cup room available to its two players for two minutes.

- Chromium passed the synthetic gift and film, account switch, fast cup resume, practice, draw, spectator exit, disconnect during launch, second disconnect during playback, full reload during the decisive round and return to the bracket. The server passed a second disconnect before the first timer expired, the 30-second forfeit, seat restoration, byes, walkovers and 3, 5, 6, 8 and 10 player cups. The series run matched 178 rounds across 50 matches. Standings rollover and challenge tests passed.
- A member can follow the server's locked rounds in order. The bracket hides a finish during playback and lets a viewer watch or reveal the final. The state API carries recorded results. The spectator test in Chromium and WebKit caught up on queued rounds, compared both players' seeds, checked reversed seat order and the winner and confirmed no spectator rewards. It also checked the next cup's defending title. Existing reaction behavior stayed unchanged.
- Inspected the draw, final entrance, live view, bracket, championship banner and downloaded 1080 x 1920 PNG with synthetic accounts. The first export had an empty band and the wrong score perspective for a winner in slot B. The revised card uses the storm background, portrait, trophy, winning build when available, winner-first score, finish and route. The share file is prepared before the tap. A stale round caption in the accelerated result screenshot is now cleared on finish.
- Capped automatic rendering on dense touch screens, reduced offscreen buffers and stopped rendering behind the bracket. The performance probe measured 162 to 166 draw calls, 539k triangles and zero new shader links in battle. The screen tour, four-top exhibitions and first-match paths passed. An offline cache installation timed out during concurrent tests. Two separate reruns passed offline restart, match and career.
- WebKit with the iPhone 13 profile passed practice, rotation between portrait and landscape layouts, a CPU match and fitting the prize. The Windows WebKit build has no Web Audio and showed the muted fallback. Chromium loaded all 36 audio clips. Still verify the native share sheet, sound after a lock, real Wi-Fi to cellular handoff, sustained frame rate and heat on physical hardware. Local tests used isolated Workers and synthetic accounts. Release the Worker before Pages.

## Storm Cup rehearsal, 26 December

Reviewed 52d598c for the 27 December tournament. Investigation only. No gameplay, account, deployment or milestone changes. The local illustrated report and host checklist are in out/Storm-Cup.html.

- Two local Chromium tests exposed gaps in automatic reconnect. Close the player's socket in aim, then rip before it reopens while the other player has already ripped. The server sees only the opponent's rip and the client stays in wait. In a separate run, close the socket half a second into round one. On return the server was at round two with a 0-2 score. The quiet score update cleared F but left the game in fight, so the next frame tried to read F.over from null (game.js line 650). Reconcile accepted launches on return and preserve playback or switch to a valid screen before clearing the fight. Retest both seats, final rounds and one-time rewards.
- Three Watch last round buttons were available immediately after an eight-player draw. Selecting one returned Waiting for both launches. A third player could read the winner at 0.02 seconds into a deciding 14.85-second round. Separate replay availability and result presentation from the time the server records the match.
- Local cups with 3, 5, 6, 8 and 10 entrants finished. Two socket clients agreed across 176 rounds in 50 matches. Tested the synthetic gift through sign-in, draw, match and bracket return. Reviewed portrait and landscape captures, the first match, workshop, rewards, locker, offline saves, maintenance, builder and exhibitions. Starter averages were 51-52% and sampled mixed builds 20.3-76.6%. Attack won 16% of its 300 rounds against Defense.
- Across 106 sampled fight frames in the five arenas, the highest counts were 211 calls and 570,160 triangles on Platform 7, with no new program links. One cold and one repeat visit to Pages in desktop Chromium with SwiftShader, 5 Mbps down and 100 ms latency reached Tap to start at 10.07 and 6.79 seconds, then the first choice or home at 34.87 and 30.55 seconds from navigation with the film. Other local tests overlapped. Real phone frame times, heat, speakers, touch, native sharing and live group play remain unverified.

## Knockouts and the winner shot, 26 December

Round finishes now follow the falling top, airborne ring-out or burst fragments with a point cue. Match wins frame the spinning winner with the player portrait and score. Cup wins show qualification or a gold trophy and confetti for the final. The shot shares the existing replay and rewards path, with no simulation changes.

Controlled Chromium fights covered all three finishes. Phone screenshots exposed launch feedback over the point cue, duplicate portrait and reward layers, and a trophy over the landscape portrait. Hid the overlapping layers and moved the trophy. Reviewed both orientations again, checked the advancement labels and simulated the final presentation. The local eight-seat live test passed through bracket return.

## Visible hosting and repeat opening, 26 December

The first-run flag suppressed the film on every later visit. The account screen also hid the host action. Every page start now plays the intro on the first tap. The home menu and signed-out friends panel both expose Host cup, and the direct cup link reaches the account screen even without a starter. Hosting still requires authentication. Checked the menu in four mobile viewports and reviewed the rendered arena and a CPU round.

A local cup run exposed a missing opponent model after a reward reveal. Quality warm-up now uses temporary models and waits for a quiet screen. Repeated the Chromium gift, signup, sign-in, eight-seat draw, live match and bracket return test. Reload with the old film flag set also played the video.

## Hosted Storm Cup, 26 December

The old eighth join triggered an immediate draw and there was no attendance control. Hosts now check the roster, confirm a single server draw and can award uncontested matches by no-show. The new draw shows the actual pairs and the bracket connects the path to the champion. The first landscape layout squeezed the roster into a narrow sheet. Switched to full width and reviewed both orientations, including the draw, seven ready players, an eight-seat bracket and the winner.

Local Worker tests finished 3, 5, 6, 8 and 10 player cups. Verified reversible absence, byes, blocked contested matches, conflicting decisions, socket closure and a champion. The Chromium invitation test covered signup, sign-in, reload, attendance, draw, a live match and bracket return. No live player accounts were used.

## Opening film and home player, 26 December

The optional trailer left the crew out and the home portrait was easy to miss. Replaced the two intros with a single 16-second opening, four illustrated pairings, recorded 3D clashes and a new score. The first tap starts it. Checked the full film, gift handoff, replay, return visit and a failed download in Chromium. Reviewed the encoded frames and audio. The first menu pass obscured the top in landscape. Reframed the camera and moved the player caption below the face. Checked the menu at 390×780, 360×660 and 780×390 and played a CPU round through the report.

## Cobalt curl height, 26 December

The short cut needed a little more height. Raised the curls slightly and refreshed the offline cache. Verified the gift, a round and the exported card after reload in Chromium.

## Cobalt haircut, 26 December

The curls were too high. Shortened them above the fade and refreshed the offline cache. Checked the gift, launch, fight and exported card after reload in Chromium.

## Eighth personal portrait, 26 December

The last gift used the generic builder. Added the teal portrait and verified all eight gift IDs resolve to distinct files in the offline cache list. Checked both gift orientations, played a round, reloaded and inspected the exported card in Chromium. The private data check passed. Group feedback and native phone sharing remain open.

## Cobalt portrait revision, 26 December

Clearer references showed short curls, a closer beard and rectangular glasses. Replaced the portrait in place and refreshed the offline cache. Verified the existing gift, a round, reload and exported card in Chromium. The glasses and hair fit the crop.

## Seventh personal portrait, 26 December

Added the orange portrait and verified seven distinct gift mappings. In Chromium, the long top name wrapped and pushed the landscape selection button below the screen. Scaled long gift titles to the available width and refreshed the offline cache. Verified the full button and single-line title in both orientations, switched tops and selected the original. Checked a round, reload and exported card. The private data check passed.

## Sixth personal portrait, 26 December

The sixth gift still showed the generic builder. Added the yellow portrait and refreshed the offline cache. Verified six distinct gift mappings. Checked the card and top selection in both orientations, played a round, reloaded and inspected the exported PNG in Chromium. The private data check passed.

## Fifth personal portrait, 26 December

The fifth gift still used the generic builder. Added the cobalt portrait and refreshed the offline cache. Verified five distinct gift mappings. Checked the gift and top selection in both orientations, played a round, reloaded and exported the card in Chromium. The private data check passed.

## Fourth personal portrait, 26 December

The fourth gift used the generic builder. Added the violet portrait and refreshed the offline cache. Verified four distinct gift mappings. Checked the card and top selection in both orientations, played a round, reloaded and exported the PNG in Chromium. The private data check passed.

## Third personal portrait, 26 December

The third illustrated gift still showed the generic builder. Added the copper portrait to its card and the offline cache. Verified three distinct mappings and checked the gift, top selection, launch, fight and exported PNG in Chromium. The portrait survived reload and switching back from the custom editor. The private data check passed.

## Second personal portrait, 26 December

The second gift still used the generic builder. Added the emerald portrait and refreshed the offline cache. Verified two distinct gift mappings, checked both gift orientations, played through a round, reloaded and exported the card in Chromium. One capture showed a black arena behind the HUD. Three repeat captures showed both tops in motion. The private data check passed.

## Personal builder, 26 December

The generic editor could not capture a friend's likeness. One gift now selects an illustrated portrait by its existing public card ID, including on reload. The editor keeps the custom option. The first export clipped the tip behind the title, so the camera image now sits higher on the card.

Checked the gift, selection, home, editor and downloaded 1080px PNG in both orientations in Chromium. Inspected the workshop, launch and fight and reached the next round. The private data check passed. Native phone sharing and group feedback remain open.

## Local group build, 26 December

### Hit reactions and finish calls, 26 December

The live speaker was inaudible for the player despite a successful clean-browser test. A suspended audio context could miss the cinematic and a waiting offline release could leave an older game running. The device-specific cause is still unknown.

Added a tap before the intro when autoplay is blocked, audio retries and a Settings announcer test. The update page explicitly activates the installed release without clearing saves. Three heavy-hit lines rotate with a four-second cooldown. The official round result takes priority and calls burst, ring out or spin out once.

Chromium passed the practice, full match, four-player and finish tests. Each tested finish had exactly one call through the replay. The 36-file Web Audio test passed including mute and reaction cooldown. Auditioned the mix at 0.79 stereo peak and reviewed Settings and match screenshots. Physical devices remain unverified.

### Arena announcer, 26 December

The opening and launches had mechanical effects but no speaker. Added an original Sound logo sweep and five English voice clips, trimmed and mixed with short stereo reflections. The title follows the logo impact, the versus screen calls for readiness, and a 2â€“2 duel gets a final-round call. The two launch takes alternate on the first valid pull or keyboard launch. All use the effects slider.

An early pointer test exposed a coordinate mismatch. Restored absolute pointer tracking and matched the call to the existing 45 px threshold. Chromium passed the intro cue check and the full first-match test, including silent taps, one call per valid drag in both orientations and keyboard launches. Auditioned the 12-second browser mix, peak 0.78, and verified mute and all 30 decodes. Actual phone speakers and live network rounds remain untested.

### Launcher and combat audio, 26 December

The original heavy hits sounded much like light taps, the burst dominated the mix and the rotor loop skipped part of its cycle. The first combined finish test peaked above full scale.

Rebuilt six mechanical effects with `python tools/audio.py --mechanical` and nine collisions with `python tools/impacts.py`. Heavy hits add a second slam and scattered fragments. Music and arena ambience recede briefly on launch and major impacts. The two rotor voices follow the tops across the bowl and use the full two-second loop. Updated the offline cache.

Auditioned the original and revised effects and the eight-second Web Audio mix. `python tools/audio_test.py` decoded all 24 assets, checked consecutive variations and mute, and wrote `out/mix.wav` with a stereo peak of 0.80. First-match and offline tests passed in Chromium. Reviewed practice and fight screenshots. S23 and iPhone speaker checks remain open.

### First match and campaign

A lost match used to give little help choosing the next part. The worker now compares replacements on identical seeds, with a trade-off and a workshop preview. The first-match browser run played through a loss, a win, fitting the new part and launching against the same CPU. The coach fixture separately forces a loss to check both layouts. The circuit test ran 20 story and 20 league fights and checked five one-time slot prizes. The browser test seeded earlier wins to reach the first boss and later the league gate. A human explanation of the counters is still untested.

The five-arena sweep used 300 fights per starter pairing. Attack led Platform 7 and Rime at 51.6% and 51.4%. Balance led Reef at 53.8%, Stamina led Sinkhole at 53.9% and Defense led Deck at 51.0%. The first two arenas still need clearer differences. Test mixed builds before changing arena physics.

### Accounts and competition

An equal-XP fresh browser could replace an existing build. Sign-in now restores the account in that case. Two independent browser contexts recovered the name, second slot and parts and completed an asynchronous exhibition with unchanged XP. Account switching, sharing without an invitation code, invite reuse, private saves and password reset were checked locally.

Completed matches now have unique keys and private server awards. Two local clients played 50 matches with 180 identical rounds. A new series with award checks played 168 identical rounds in another 50 matches. Standings and head-to-head counts agreed. The cup suite finished draws of 3, 5, 6, 8 and 10 players. It checked automatic byes, a 30-second forfeit followed by seat recovery, early starts, one reaction per member and identical spectator tracks. Outside accounts could neither watch nor react. Calendar rollover and shared titles passed fixture tests. No production migration or Neon integration test was run.

### Garage, highlights and maintenance

The offline browser restarted from the installed cache, switched builds, beat a boss, recorded the result, replayed it and produced a silent clip. Clips stay local and the native share destination was not exercised. Screenshots were checked for the selection, shop, arena, result, repair and builder views. The portrait is a cosmetic illustration.

Averaging condition hid damage to a lone worn part. Applying penalties per contribution fixed that. Summing untouched shares also caused floating-point drift, so neutral modifiers now add exactly zero. The full-stat regression passed. The starter fallback still works with zero scrap. The repair test cancelled once and then used automatic charging and welding. Base starter averages were 52%, 52%, 51% and 52%. The mixed sample ranged from 20.31% to 76.56%. These balance figures cover ordinary builds without material bonuses.

### Four tops and rendering

The two-top sample reached 166 draw calls and about 530k triangles with no new fight shader program. Four full-detail passes initially reached 256 calls. Compact rigs now skip lower trim and redundant shadows. Free for all and 2 vs 2 finished in portrait and landscape respectively. Sampled peaks across both were 154 calls and 223,834 triangles, zero new programs. These single-round CPU exhibitions award no progress and cause no wear. Desktop Chromium with software WebGL cannot establish phone frame rate, heat, real touch response or speaker quality.

## Production release b612b0e, 26 December

Deployed the Worker with the v2 Tournament binding and published the game through GitHub Pages run 51868709460. All 17 changed public assets matched the release. Verified the eight encrypted gift payloads and played the owner gift through to registration without consuming it. A temporary account signed up, signed back in, created a cup and reopened the bracket on the public site. Eight separate synthetic accounts played all seven matches through the production Worker to a champion. Test accounts and invites were removed. Seven anonymous match rows remain because the test player references were cleared before match cleanup.

The mobile Chromium run reached the workshop and test bench, practice launch, scouting, fight, replay and match end. Test screenshots need a rendered frame after advancing the clock. Skipping rendering can leave the previous scene behind the new controls. No physical phone measurements were taken.

## First launch and scout, 26 December

Found that Attack was offered first against a defensive opener. In 400 seeded rounds per starter at 80% power and 85% straightness, Attack won 32% and Balance 64.75% in the default bowl. A second run on Mara's home Reef gave 37% and 61.25%. These are sample round rates. Gift selection uses a separate list.

Changed the regular starter order to lead with Balance. Added repeatable practice with the same swipe and feedback as a real launch. The scout compares one change with the current setup, updates the estimate on manual changes and offers undo. Gift lookup now overlaps graphics warm-up.

Tested with python tools/first_match.py in Chromium. Reviewed screenshots, shortened a clipped landscape instruction and replaced contradictory matchup labels. Retested practice, retry and both exits at 390 Ã— 844 and 844 Ã— 390. Player state stayed identical. Applied and undid the recommendation, replaced a manual change and finished a match against Mara with one win credited. npm run perf sampled 166 draw calls, 530k triangles and zero new shader links in the fight. Physical phones, 4G, speaker sound, trailer playback and the effect on gift loading time remain unverified.

## Cases, rivals and eight friends, 26 December

The workshop played a servo over the click and hid the comparison below the fold. Browsing now plays the click alone. Six stats with signed changes and four bench results fit above the action row. Checked portrait and landscape layouts from 320 Ã— 568 to 780 Ã— 390. The tour now uses a dedicated loopback server and UTF-8 output on Windows.

Locked previews initially hid the item colours and drew trails in the battle scene. The hall now owns its preview mesh, the top moves with the trail, and every sound has an isolated replay control. Reviewed the locker, rolling case, prize, engraved paint and both workshop orientations. Verified the preview sound events, without a listening test on phone speakers.

Rivals now have portraits and scouting stories. Winning unlocks their home venue for selection. Played all five bowls and checked a loss and a first win against Mara. Two basic shader programs initially linked in the first fight. Compiling after both rigs exist on the active framebuffer fixed that. With King Tide equipped, sampled fight and impact frames across all five arenas peaked at 186 draws and about 515k triangles with zero program links. These are Chromium software-renderer samples, not device frame rates.

The local Worker suite ran seven live bracket matches with eight test accounts, including a rejoin after the draw. A separate Chromium test used a synthetic encrypted gift, played the trailer, opened the crate, selected a top, registered, signed in, reloaded a cup, played a quarterfinal and returned to the bracket. No personal invite was consumed. No messages sent or production deployment performed.

## Online goes live, 25 December

Changed: Neon project `ripstorm` in Frankfurt with the schema and the 8 invites, Worker deployed to `ripstorm.foil-circle.workers.dev` with `DATABASE_URL` and a fresh random `SESSION_KEY` as secrets (passed from the Neon CLI straight into `wrangler deploy --secrets-file`, the file deleted right after, nothing printed). `LIVE` in `public/net.js` points at it. Matches now keep their row when a player is deleted (`on delete set null`), so a password reset works.
Result: the two-player API test passes against the live Worker with Neon (round tracks 64 to 88 KB, a three-round match in 0.3 s). The two-browser test with the local game against the live Worker played a full match: same seed on both, Defeat 0 to 3 and Victory 3 to 0, rematch, 0 errors. CORS answers only the GitHub Pages origin. Test invites and accounts were removed afterwards: 0 players, 8 unused invites. Not tried on a real phone.

## Online, 25 December

Found: Joey wants online, with Neon. Neon is only a database, so live fights need code on a server; Joey chose Cloudflare Workers. GitHub Pages stays the host for the game.
Changed: `server/` is a Worker with sign up (gift code as invite, one account per code), sign in, cloud save, and a Durable Object per room. When both players have ripped, the room runs `sim.js` for the whole round and sends the track and events to both phones, which play it back. Seat 2 sees the bowl turned half a circle. Reconnect within 30 seconds, then the round goes to the other player. Rematch in one tap. Versus friends has sign up, sign in, create a room, send the link and join with a code. The browser holds no database key; CLAUDE.md now says so instead of the old Supabase rule.
Result: `npm test` in `server/` passes against the local Worker: two sign ups, used invite and wrong password refused, forged token refused, cloud save round trip, a full match where both sockets get byte-identical rounds (60 to 90 KB each), rematch, a third player refused, drop out and back. A browser test with two phones (portrait and landscape) played a full match: same seed on both, Defeat on one and Victory on the other with the same score, then rematch. Not deployed: Neon and Cloudflare accounts are Joey's to create. Rewards in live matches are still computed on the phone.

## Joey's feedback, 25 December

Found: loading on iPhone felt slow, "Tap to start" felt like a wall, the rip was still vague, every match against Mara was lost without knowing why, the crowd looked bad, burst parts clipped through the bowl and each other, and there were too few rewards to give one after every win.
Changed:
- Loading: three.js is served from `public/vendor` instead of a CDN, every module is preloaded, warm-up compiles only the shaders that the first screens use (136 programs down to 74), the remaining parts are built in idle time and paused during a fight. The audio context is created before the first tap and only resumed on it; sounds before the tap are dropped instead of firing in a burst.
- Opening: a cinematic replaces "Tap to start". The camera dives through the storm, two tops land, clash, and the logo flies to its place in the menu. A tap skips to the clash.
- Rip: a lane with chevrons, a demo flick for the first three rips, a full-power tick, and a graded result chip after each rip ("Strong rip, Power 82%, Straight 91%" plus one tip). Power is the peak speed over 90 ms, so a short fast flick wins.
- Matchups: the round report opens with a card that says why this rival is hard, measured round and match odds for your build, how you lose most, and the single change that helps most, measured in a worker. Attack against Mara's Defense is the hardest matchup in the game (16%), and the old scout pick for it was wrong.
- Crowd: painted spectators on instanced billboards (8 looks, 4 poses, phone lights) instead of blocks.
- Burst: parts leave on their own pivot in world space, fan away from the rival, bounce on the real bowl surface, stop at the rim and the other top and settle flat.
- Looks and cases: every win opens a case. A strip of looks rolls past and stops on yours, coloured by rarity (Standard, Rare, Epic, Legendary). 74 looks in six kinds: paint jobs (two-tone with metal), auras (colour, tip colour, flame count, speed, height), trails (gradient, width, length), hit sounds, finishers that play on the winner, and titles. Duplicates melt into shards, shards forge the look you pick in the new Locker. No stats, no money. All colours and shapes are uniforms or are built before the fight, so no look compiles a shader.
Result: load to menu 10.1 to 4.5 s on 4G at full CPU, 20 to 12.7 s at 4x CPU throttle, on a desktop GPU. Arena tour: at most 196 draw calls and 549k triangles in a fight, no shader links in a fight, also with looks on. Synthetic rips: 600 ms pull 45% (Weak), 100 ms pull 100%. A full match with Thundercell paint, Supercell aura, Spectrum trail, Thunderclap sound and the Judgement finisher ran without errors. Case odds over 10,000 rolls: 64% Standard, 22% Rare, 12% Epic (pity after 12 cases), 1.7% Legendary. Gift test passes for all eight codes. sim.js unchanged, so balance was not rerun. Not measured on a real iPhone or S23.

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
