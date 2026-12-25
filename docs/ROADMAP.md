# Roadmap

Work top to bottom. A milestone is done when every line under "Done when" passes.

## 1. Gift live, deadline 26 December

Publish `public/` with GitHub Pages. Run `private/whatsapp.py <url>` for the messages.

Done when:
- [ ] The site opens on an S23 and an iPhone in under 10 seconds on 4G
- [x] `python3 tools/gift_test.py https://joeydm6.github.io/ripstorm/` passes for all eight codes against the live files
- [ ] Trailer plays inside the card on an iPhone
- [x] No friend's name is readable in the public code (`tools/check_private.py`, also the pre-push hook)

## 2. Accounts and cloud save

Neon behind a Cloudflare Worker (`server/`, see `docs/ONLINE.md`). Player name and password, no e-mail. The gift code doubles as invite code, so nobody else can sign up.

Tables: `players`, `invites` (hash of code), `saves` (the progress object), `matches`. Local progress moves into the account on first sign in.

Built and tested against the local Worker on 25 December. Waits for Joey to create the Neon project and the Cloudflare account.

Done when:
- [ ] Sign up works only with an unused code, and a second phone shows the same top and parts
- [ ] Nobody can read or change another player's private data, tested with two accounts
- [ ] The game still works offline against rivals
- [ ] Joey can reset a password in a few clicks, with the steps written down

## 3. Live fights

Room through a link. Both players lock in a launch without seeing the other's. A Durable Object runs `sim.js`, stores seed, launches and result, and sends the track at 30 frames per second plus all events. Phones only play that back. Rewards are written by the server (not yet: still on the phone).

First 1 v 1, then 2 v 2: `createFight` already takes more tops and a `team` field.

Done when:
- [ ] 50 matches on two phones show the same result on both
- [ ] A player who drops out has 30 seconds to return, then loses the round
- [ ] Rematch in one tap
- [ ] A changed client cannot grant itself wins or parts

## 4. Wear, repair and materials

Parts wear by what they do in the fight. 70 to 100%: scratches only. 1 to 69%: up to 15% weaker. 0%: broken until repaired. The starter set always works. Repair by catching lightning and welding the part. Four materials that look and play differently. Melt duplicates into scrap.

Done when:
- [ ] A session of ten matches never ends in a dead end without scrap
- [ ] You can tell the material and the wear from the model alone
- [ ] Balance rules in CLAUDE.md still hold

## 5. Five bowls and a story

Four more bowls with their own shape, light and name. Five chapters of three rivals and a boss. Each chapter teaches one thing: launch, weight, tips, materials, tuning. Levels unlock bowls and build slots.

Done when:
- [ ] Each bowl favours a different build in the balance test
- [ ] A new player understands the launch without reading a manual

## 6. Your builder

Sturdy anime builder: face, hair, jacket, gloves, colours. Seen in the workshop, at the launch and after a win. Start with hands and launcher in view. Looks only, never power.

Done when:
- [ ] Every friend can make someone they recognise as themselves
- [ ] Models hold up next to the tops, judged on screenshots side by side

## 7. With the whole group

Monthly season table, tournament with a drawn-up schedule for 3 to 10 players, spectating with reactions, trading of duplicates of equal rarity with both sides agreeing, free for all with 4 tops.

Done when:
- [ ] A tournament with 10 players runs start to finish without help

## 8. App

Capacitor for iOS and Android, trademark check of the name, store listings. Needs a paid developer account at both stores.
