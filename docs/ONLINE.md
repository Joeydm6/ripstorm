# Online

Accounts, cloud save and live fights. A Cloudflare Worker (`server/`) is the only thing that talks to the Neon database. The browser never holds a database key.

## How it works

- **Personal entry** Send each player only their own `invite.html#gift-<code>` link. The invite page updates a previous offline release. The game decrypts the card locally. Tapping the card exchanges the full code and card name at `POST /gift` for a 180-day signed session. First use creates one account. Reopening the link restores that same player by invitation, even if they previously chose another sign-in name. Existing password sign-in remains available. New link-only accounts have no password credential.
- **Privacy** Anyone with the full link can reopen that account. Send only `#cup-<id>` to the group. The public card id and a player name alone cannot sign in. The browser removes the invitation fragment after success and keeps the session separately. Signing out clears that session. Resetting a legacy password does not invalidate the private link or other sessions.
- **Cloud save:** the whole progress object in `saves`. Progress is scoped to the signed-in account. XP and edit time decide conflicts. A fresh browser with equal XP restores the account. Replay clips stay on the device.
- **Room:** a five-letter code and a link (`#room-ABCDE`). A Durable Object per room holds two seats, the score and the round. When both players have ripped, it runs `public/sim.js` for the whole round, keeps the seed and both launches, and sends the track (30 frames per second, about 60 to 90 KB) and all events to both phones. The phones only play it back, so both see the same fight. Seat 2 sees the bowl turned half a circle, so each player rips from the near side.
- **Dropping out:** the phone checks the socket when it returns to the foreground. It waits for the server seat before resending an unconfirmed launch. After 30 seconds away, a player loses one round to the connected opponent. When both are away, the first to return starts a fresh grace period. A same-tab reload remembers the room, round and pending launch. A completed cup room permits its players to reconnect for two minutes to finish playback.
- **Rematch:** both tap Rematch, the room starts over.
- **Rivalries:** `GET /rivals` with the account token returns only that player's completed live-duel history. Every row has `id`, `name`, `wins`, `losses`, `mine_score`, `rival_score` and ISO `played`. A match is written once when it finishes. A rematch has a new server match number, while reconnecting does not create another row.
- **Rewards:** The Worker calculates live XP, scrap, part drops and cases separately from browser saves. Offline awards and imported equipment are still client-controlled. Do not treat the whole inventory as verified or allow trades based on it.
- **Challenges** use a private random link. The first other signed-in player to submit a launch claims the second seat. Both players get the same recorded round for three days from creation. No XP or standings are at stake.
- **Standings** use completed matches. The week starts Monday at 00:00 UTC. Monthly titles use wins followed by fewest losses. Equal records share a title.

## Upgrade from the eight-player release

1. Apply the idempotent schema in server/schema.sql to Neon. Preserve existing players, saves and invitations. Old rows without scores stay separate from the new rivalry scores.
2. Set ADMIN_RESET_KEY as a Worker secret. Keep it separate from SESSION_KEY. Resetting a password does not revoke already issued sessions.
3. Deploy the Worker including the v3 Challenge Durable Object migration. Check sign-in, a round, a rematch and a reload before rolling out the web client.
4. Regenerate public/sw.js with python tools/offline.py and publish public/ through Pages. Offline rival play needs one completed cache installation. Account calls, gifts and the trailer require a connection.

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

In **Versus friends**, choose 3–10 seats and share the cup link. Eight seats are selected by default. The host checks attendance and starts the draw with at least three present players, even when all seats are filled. A no-show can be reversed until the draw. Unclaimed seats are simply left out. The server shuffles the present players once and distributes byes to reach the next power of two. After the draw, the host may confirm a no-show for an uncontested pairing to advance the opponent without awarding match rewards. A completed result is final. Older automatic cups still draw at capacity. Reopen the link to resume. Members can practise in the lobby and follow a match without taking a seat. The viewer sees server-locked rounds in order using the watch endpoint with an optional after cursor. No launch, award or standings operation runs for the viewer. The bracket presentation delays the score and downstream pairings during playback. A spectator can watch the finish or explicitly reveal the champion. The state API still contains the recorded result.

Both finalists and spectators use the same server target time for the entrance. Late arrivals get a short local countdown. The browser prepares a 1080 by 1920 PNG before the share tap. A missing share sheet falls back to download. A dedicated honours object inside the existing tournament namespace records one title per cup and the most recent champion across cups.

Deploy the Worker first. Then regenerate public/sw.js and release the client. A previous client can still use the latest-round watch endpoint.

Run these from server/ with isolated local test accounts. The gift, challenge and cup tests each start a temporary Worker.

    node gift.test.mjs
    node challenge.test.mjs --ui
    node challenge.test.mjs --series
    node cup-local.mjs
    node cup-ui.mjs
    node season.test.mjs

    cd server && npm run dev        # Worker on http://localhost:8787, a Durable Object stands in for Neon
    cd server && npm test           # two players: sign up, private saves, reset, full match, rivalry history, rematch, reconnect and 30-second forfeit

For WebKit set CUP_ENGINE to webkit, run node cup-ui.mjs --spectator in server/ and python tools/first_match.py from the project root. The Windows WebKit build can lack Web Audio. Check sound and the native share sheet on an iPhone.

The game on `http://localhost:8080` talks to the local Worker on its own. Test invites come from `POST /dev/invite`, which only exists without `DATABASE_URL`.

## Limits

- Workers free plan: 100,000 requests a day and about 10 ms of CPU per request. A round takes about 4 ms of CPU. PBKDF2 runs 20,000 rounds to stay inside the limit.
- Neon free plan: 0.5 GB, more than enough for saves of a few KB.
