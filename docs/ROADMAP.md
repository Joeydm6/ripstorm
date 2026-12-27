# Roadmap

Work top to bottom. Ship to the invited group first. Open to the public after the group has tested the full loop. Keep the first build easy to understand and let players discover deeper counters by experimenting. Launch once, then watch. The only mid-match decision is one tuning change between rounds. No steering or special move during combat.

A milestone is done when every line under "Done when" passes. Continue independent work while waiting for device checks. Existing features below describe the repository, not a guarantee of production deployment.

## Local progress since release b612b0e

The following checks refer to the working tree. Apply the database changes and Worker migration in ONLINE.md before publishing. Physical device checks and player feedback stay open.

- The next group test covers first launch, understanding a loss, trying a new part, signing in again and joining a cup. Repeat the same loop in portrait and landscape.
- Two browser profiles restored a named top at equal XP. The local Worker delivered identical results to two clients across 50 matches. Repeat on the two target phones.
- Next engineering work covers trusted inventory for competitive use, distinct arena matchups and online team rooms. Keep trading locked until duplicate ownership and both approvals can be committed together.

## 1. Gift live, deadline 26 December

Publish `public/` with GitHub Pages. Send `https://joeydm6.github.io/ripstorm/invite.html#gift-<code>` individually. Only share the cup link in the group.

Done when:
- [ ] The site opens on an S23 and an iPhone in under 10 seconds on 4G
- [x] `python3 tools/gift_test.py https://joeydm6.github.io/ripstorm/` passes for all eight codes against the live files
- [ ] Trailer plays inside the card on an iPhone
- [ ] Check launch touch response, hit weight on speakers, stutters and heat over ten matches on both phones. Record frame times alongside the 230 draw call and 650k triangle budgets.
- [x] No friend's name is readable in the public code (`tools/check_private.py`, also the pre-push hook)

## 1b. The first five minutes

Offer a forgiving starter, explain Mara's defense before selection and preserve personal gift choices. Practise a flick with the real launcher. Show power, straightness and one useful tip. Compare the scout's recommended change with the current setting using the same simulated launches. Keep manual tuning available.

Done when:
- [ ] A newcomer can choose a top, practise, launch and explain the first result without help.
- [x] Practice is repeatable in both orientations without spending scrap, awarding XP or affecting records.
- [x] A measured recommendation can be applied and undone in one tap without stacking changes.
- [x] After a loss, show the deciding moment and offer a relevant part to test against that rival with identical seeds. Show the difference in estimated odds and the trade-off.
- [x] A first win leads to fitting the earned part and trying it in another match.

## 2. Accounts and cloud save

Neon behind a Cloudflare Worker (`server/`, see `docs/ONLINE.md`). The personal gift link signs players in without typing a name or password. One account per invitation. Legacy sign-in still works.

Tables: `players`, `invites` (hash of code), `saves` (the progress object), `matches`. Local progress moves into the account on first sign in.

Live since 25 December: Worker on workers.dev, Neon in Frankfurt.

Done when:
- [ ] Sign up works only with an unused code, and a second phone shows the same top and parts
- [x] Nobody can read or change another player's private data, tested with two accounts
- [x] The game still works offline against rivals
- [x] Joey can reset a password in a few clicks without losing the account, save or history, with the steps written down. Use the protected reset endpoint in ONLINE.md.

## 3. Live fights

Room through a link. Both players lock in a launch without seeing the other's. A Durable Object runs `sim.js`, stores seed, launches and result, and sends the track at 30 frames per second plus all events. Phones only play that back. The Worker calculates live awards. Local progress and imported equipment still need an ownership check for competitive use.

First 1 v 1, then 2 v 2: `createFight` already takes more tops and a `team` field.

Done when:
- [ ] 50 matches on two phones show the same result on both
- [x] A player who drops out has 30 seconds to return, then loses the round
- [x] Rematch in one tap
- [ ] A changed client cannot grant itself wins or parts

## 3b. Rivalries in the friend group

Duels and cups run through private links. Start with head-to-head history, then add a challenge link for friends who play at different times. Keep the invitation and challenge private. Use the share sheet so players can send it through WhatsApp.

Done when:
- [ ] Each friend has their own win/loss record, last score and rematch action across phones. Count a completed match once, even after reconnects. Keep older anonymous totals separate.
- [x] Two friends can submit a launch at different times without seeing the other's launch, then watch the same server result. Handle expired links and repeated opens.
- [x] Both players can see who leads their rivalry and share a result without leaking a gift code.

## 3c. A top worth keeping

Top naming already exists. Add an emblem, saved builds and a career per top. Give a winning top a short signature celebration.

Done when:
- [x] Swap between two saved builds without losing names, finishes or parts. Existing saves retain their top.
- [ ] Track wins, knockouts, best streak and closest finish for each top across devices.
- [ ] Save and replay highlights of a last-spin win, a comeback from 0–2 or a simultaneous exit. Preserve the actual outcome and offer a shareable clip.

## 4. Five chapters

Five playable home arenas and five rivals with portraits and backstories exist. Expand each arena into a chapter of three rivals and a boss. Teach launch, weight, tips, arena effects and tuning through fights. Bring rivals back with changed builds in a harder league. Add a materials lesson when materials ship.

Done when:
- [ ] Each bowl favours a different build in the balance test.
- [ ] Each boss rewards a distinct part or build slot and demonstrates a counter a player can explain. Preserve existing arena unlocks.
- [x] After the final boss a player can enter the harder league with their current top.

## 5. Seasons and the whole group

Run weekly competitions within a monthly season. Expand the eight-player cup to 3–10 players. Add spectating, reactions, champion titles, a special champion entrance and a louder crowd for close finals.

The bracket accepts 3–10 participants. Members can replay the last completed round. Each member can change one bracket reaction. A 2–2 final raises the crowd and a banner celebrates the champion. Members can follow consecutive locked rounds, practise in the lobby and see their next pairing. The final has a timed entrance and a portrait-format champion card. Winners keep a title count and the latest champion returns in gold. A three-player cup test disconnects a player for a round and restores their seat and score.

Done when:
- [x] A tournament with 3, 5, 6, 8 or 10 players runs start to finish without help, including byes and disconnects.
- [x] Spectators see the same finish as the players and cannot affect it.
- [x] Weekly standings roll over correctly and season champions keep their titles.

## 6. Wear, repair and materials

Parts wear by what they do in the fight. 70 to 100%: scratches only. 1 to 69%: up to 15% weaker. 0%: broken until repaired. The starter set always works. Repair by catching lightning and welding the part. Four materials that look and play differently. Melt duplicates into scrap.

My tops now offers CPU maintenance. The workshop previews a part's surface and the test bench and scout include its condition. The lightning timing game has an automatic charge option. Duplicate recycling into scrap remains open. Test material recognition with players.

Done when:
- [x] A session of ten matches never ends in a dead end without scrap
- [ ] You can tell the material and the wear from the model alone
- [ ] Repair can wait when a friend invites you. Starter win rates average 45–55% and mixed builds stay at 20–80%.

## 7. Your builder

Sturdy anime builder: face, hair, jacket, gloves, colours. Seen in the workshop, at the launch and after a win. Start with hands and launcher in view. Looks only, never power.

Settings opens the illustrated portrait editor. The next visual pass connects the chosen gloves to the launcher hands and includes a group review.

Done when:
- [ ] Every friend can make someone they recognise as themselves
- [ ] Models hold up next to the tops, judged on screenshots side by side

## 7b. More ways to play

Free for all and 2 vs 2 are one-round exhibitions against three CPUs on Platform 7. Both use the normal launcher and simulation. They do not consume condition or award progress. Test all four seats over the network before offering either mode to the friend group.

Done when:
- [ ] Trading duplicates of equal rarity requires agreement from both players and transfers each item once.
- [ ] Four-player free for all stays within the fight budget on both target phones.

## 8. Public release and app

Done when:
- [ ] The invited group can complete onboarding, recover progress and finish a season. Review moderation, privacy and account deletion before opening registration.
- [ ] Public signup works without gift codes while private gift invitations remain private. Never sell power or random items.

Capacitor for iOS and Android, trademark check of the name, store listings. Needs a paid developer account at both stores.
