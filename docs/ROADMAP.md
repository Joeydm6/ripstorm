# Roadmap

Work top to bottom. Ship to the invited group first. Open to the public after the group has tested the full loop. Keep the first build easy to understand and let players discover deeper counters by experimenting. Launch once, then watch. The only mid-match decision is one tuning change between rounds. No steering or special move during combat.

A milestone is done when every line under "Done when" passes. Continue independent work while waiting for device checks. Existing features below describe the repository, not a guarantee of production deployment.

## 1. Gift live, deadline 26 December

Publish `public/` with GitHub Pages. Run `private/whatsapp.py <url>` for the messages.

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
- [ ] After a loss, show the deciding moment and offer a relevant part to test against that rival with identical seeds. Show the difference in estimated odds and the trade-off.
- [ ] A first win leads to fitting the earned part and trying it in another match.

## 2. Accounts and cloud save

Neon behind a Cloudflare Worker (`server/`, see `docs/ONLINE.md`). Player name and password, no e-mail. The gift code doubles as invite code, so nobody else can sign up.

Tables: `players`, `invites` (hash of code), `saves` (the progress object), `matches`. Local progress moves into the account on first sign in.

Live since 25 December: Worker on workers.dev, Neon in Frankfurt.

Done when:
- [ ] Sign up works only with an unused code, and a second phone shows the same top and parts
- [ ] Nobody can read or change another player's private data, tested with two accounts
- [ ] The game still works offline against rivals
- [ ] Joey can reset a password in a few clicks without losing the account, save or history, with the steps written down. The current deletion procedure loses the cloud save.

## 3. Live fights

Room through a link. Both players lock in a launch without seeing the other's. A Durable Object runs `sim.js`, stores seed, launches and result, and sends the track at 30 frames per second plus all events. Phones only play that back. Rewards are written by the server (not yet: still on the phone).

First 1 v 1, then 2 v 2: `createFight` already takes more tops and a `team` field.

Done when:
- [ ] 50 matches on two phones show the same result on both
- [ ] A player who drops out has 30 seconds to return, then loses the round
- [ ] Rematch in one tap
- [ ] A changed client cannot grant itself wins or parts

## 3b. Rivalries in the friend group

Live duels and a fixed eight-player bracket already exist. Start with head-to-head history, then add a challenge link for friends who play at different times. Keep the invitation and challenge private. Use the share sheet so players can send it through WhatsApp.

Done when:
- [ ] Each friend has their own win/loss record, last score and rematch action across phones. Count a completed match once, even after reconnects. Keep older anonymous totals separate.
- [ ] Two friends can submit a launch at different times without seeing the other's launch, then watch the same server result. Handle expired links and repeated opens.
- [ ] Both players can see who leads their rivalry and share a result without leaking a gift code.

## 3c. A top worth keeping

Top naming already exists. Add an emblem, saved builds and a career per top. Give a winning top a short signature celebration.

Done when:
- [ ] Swap between two saved builds without losing names, finishes or parts. Existing saves retain their top.
- [ ] Track wins, knockouts, best streak and closest finish for each top across devices.
- [ ] Save and replay highlights of a last-spin win, a comeback from 0–2 or a simultaneous exit. Preserve the actual outcome and offer a shareable clip.

## 4. Five chapters

Five playable home arenas and five rivals with portraits and backstories exist. Expand each arena into a chapter of three rivals and a boss. Teach launch, weight, tips, arena effects and tuning through fights. Bring rivals back with changed builds in a harder league. Add a materials lesson when materials ship.

Done when:
- [ ] Each bowl favours a different build in the balance test.
- [ ] Each boss rewards a distinct part or build slot and demonstrates a counter a player can explain. Preserve existing arena unlocks.
- [ ] After the final boss a player can enter the harder league with their current top.

## 5. Seasons and the whole group

Run weekly competitions within a monthly season. Expand the eight-player cup to 3–10 players. Add spectating, reactions, champion titles, a special champion entrance and a louder crowd for close finals.

Done when:
- [ ] A tournament with 3, 5, 6, 8 or 10 players runs start to finish without help, including byes and disconnects.
- [ ] Spectators see the same finish as the players and cannot affect it.
- [ ] Weekly standings roll over correctly and season champions keep their titles.

## 6. Wear, repair and materials

Parts wear by what they do in the fight. 70 to 100%: scratches only. 1 to 69%: up to 15% weaker. 0%: broken until repaired. The starter set always works. Repair by catching lightning and welding the part. Four materials that look and play differently. Melt duplicates into scrap.

Done when:
- [ ] A session of ten matches never ends in a dead end without scrap
- [ ] You can tell the material and the wear from the model alone
- [ ] Repair can wait when a friend invites you. Starter win rates average 45–55% and mixed builds stay at 20–80%.

## 7. Your builder

Sturdy anime builder: face, hair, jacket, gloves, colours. Seen in the workshop, at the launch and after a win. Start with hands and launcher in view. Looks only, never power.

Done when:
- [ ] Every friend can make someone they recognise as themselves
- [ ] Models hold up next to the tops, judged on screenshots side by side

## 7b. More ways to play

Done when:
- [ ] Trading duplicates of equal rarity requires agreement from both players and transfers each item once.
- [ ] Four-player free for all stays within the fight budget on both target phones.

## 8. Public release and app

Done when:
- [ ] The invited group can complete onboarding, recover progress and finish a season. Review moderation, privacy and account deletion before opening registration.
- [ ] Public signup works without gift codes while private gift invitations remain private. Never sell power or random items.

Capacitor for iOS and Android, trademark check of the name, store listings. Needs a paid developer account at both stores.
