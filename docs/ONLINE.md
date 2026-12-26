# Online

Accounts, cloud save and live fights. A Cloudflare Worker (`server/`) is the only thing that talks to the Neon database. The browser never holds a database key.

## How it works

- **Account:** name and password, no e-mail. The gift code is the invite: the Worker hashes it the same way the gift link does (first 16 hex of SHA-256) and finds it in `invites`. One account per code. Passwords are PBKDF2-SHA256 with a salt per player. Sign-in returns a token signed with `SESSION_KEY`, valid 180 days.
- **Cloud save:** the whole progress object in `saves`. On sign in the side with more XP wins; after that every save on the phone is pushed a few seconds later.
- **Room:** a five-letter code and a link (`#room-ABCDE`). A Durable Object per room holds two seats, the score and the round. When both players have ripped, it runs `public/sim.js` for the whole round, keeps the seed and both launches, and sends the track (30 frames per second, about 60 to 90 KB) and all events to both phones. The phones only play it back, so both see the same fight. Seat 2 sees the bowl turned half a circle, so each player rips from the near side.
- **Dropping out:** the phone reconnects on its own for 30 seconds. After 30 seconds the other player gets the round.
- **Rematch:** both tap Rematch, the room starts over.
- **Rivalries:** `GET /rivals` with the account token returns only that player's completed live-duel history. Every row has `id`, `name`, `wins`, `losses`, `mine_score`, `rival_score` and ISO `played`. A match is written once when it finishes. A rematch has a new server match number, while reconnecting does not create another row.
- **Rewards:** XP, scrap, parts and the case are still worked out on the phone. A changed client could give itself looks or parts. Moving rewards to the server is the next step for milestone 3.

## Where it runs

Set up on 25 December 2026.

- Worker: `https://ripstorm.foil-circle.workers.dev` (Joey's Cloudflare account). `/health` answers `{"ok":true,"db":"neon"}`.
- Database: Neon project `ripstorm` (`bitter-paper-53544189`), region Frankfurt, Postgres 18, 8 invites.
- Redeploy after a change in `server/`: `cd server && npx wrangler deploy`. The secrets stay.

## Set up from scratch

1. **Neon:** create a project at neon.tech (region Frankfurt). In the SQL editor run `server/schema.sql`. Then run `node tools/invites.mjs` here and paste its one line into the SQL editor. Copy the pooled connection string.
2. **Cloudflare:** create a free account. Then in a terminal:

        cd server
        npm install
        npx wrangler login
        npx wrangler secret put DATABASE_URL      (paste the Neon string)
        npx wrangler secret put SESSION_KEY       (paste any long random text)
        npx wrangler secret put ADMIN_RESET_KEY   (paste a separate long random text)
        npx wrangler deploy

   Deploy prints the Worker address, like `https://ripstorm.<name>.workers.dev`.
3. Put that address in `LIVE` at the top of `public/net.js`, commit and push. Until then the live site shows "Live battles are not switched on yet" and everything else works as before.

## Reset a password

Use the Worker endpoint. It changes only the password hash and salt, so the player id, invite, cloud save and match history remain intact. This is an administrative action. Do not send the reset key to a player or put it in the browser.

    curl -X POST https://ripstorm.<name>.workers.dev/admin/reset-password \
      -H "Content-Type: application/json" \
      -H "X-Admin-Reset: <ADMIN_RESET_KEY>" \
      -d '{"name":"Name","pass":"new password"}'

Confirm `{"ok":true}`. The player can then sign in with the new password. Do not delete the player or free the invite.

## Test locally

For the eight-player cup, open **Versus friends**, sign in and choose **Start an 8-player tournament**. Each friend opens their own gift first to register. Share the cup link or enter the five-character code. The eighth distinct account triggers a random draw. Four quarterfinals, two semifinals and a final run on Platform 7. After a match, **Back to bracket** shows the next pairing when the round has finished. The link reopens an existing seat. Regular duels use the host's arena.

The cup needs the new `TOURN` Durable Object and the v2 migration in `server/wrangler.toml`. Deploy the Worker before publishing the matching frontend. The local Worker uses its own test accounts.

Run `npm test` from `server/` with the local Worker running to play an entire bracket. For the browser path, serve `public/` on 127.0.0.1 port 8147 and run `python tools/friend_path.py` from the repository root. This test generates its own gift and accounts, including a live quarterfinal opponent.

    cd server && npm run dev        # Worker on http://localhost:8787, a Durable Object stands in for Neon
    cd server && npm test           # two players: sign up, private saves, reset, full match, rivalry history, rematch, reconnect and 30-second forfeit

The game on `http://localhost:8080` talks to the local Worker on its own. Test invites come from `POST /dev/invite`, which only exists without `DATABASE_URL`.

## Limits

- Workers free plan: 100,000 requests a day and about 10 ms of CPU per request. A round takes about 4 ms of CPU. PBKDF2 runs 20,000 rounds to stay inside the limit.
- Neon free plan: 0.5 GB, more than enough for saves of a few KB.
