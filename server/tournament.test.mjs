// Eight accounts fill a bracket, then every scheduled live match reports its winner back to the bracket.
const API = process.env.API || 'http://localhost:8787', WS = API.replace('http', 'ws');
const post = (p, b, t) => fetch(API + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }).then(async r => ({ s: r.status, ...(await r.json()) }));
const get = (p, t) => fetch(API + p, { headers: { Authorization: 'Bearer ' + t } }).then(r => r.json());
const ok = (v, m) => { if (!v) throw Error(m); console.log('ok', m); };
const wait = (f, ms = 5000) => new Promise((res, rej) => { const end = Date.now() + ms; (function tick() { const v = f(); if (v) return res(v); if (Date.now() > end) return rej(Error('timeout')); setTimeout(tick, 20); })(); });
const suffix = Math.random().toString(36).slice(2, 7), set = t => ({ kern: t, slagring: t, frame: t, schijf: t, hoogtestuk: t, punt: t });
const players = [];
for (let i = 0; i < 8; i++) { const code = `cup${suffix}${i}`; await post('/dev/invite', { code }); const p = await post('/signup', { code, name: `Cup${suffix}${i}`, pass: 'secret1' }); ok(p.token, `account ${i + 1}`); players.push(p); }
const cup = await post('/tournament', {}, players[0].token); ok(cup.id && cup.seats.length === 1, 'host made bracket');
for (const p of players.slice(1)) await post(`/tournament/${cup.id}/join`, {}, p.token);
let state = await get(`/tournament/${cup.id}`, players[0].token); ok(state.started && state.matches.filter(m => m.round === 1).length === 4, 'eight friends drew four quarterfinals');
const rejoined = await post(`/tournament/${cup.id}/join`, {}, players[0].token);
ok(rejoined.started && rejoined.seats.length === 8, 'reopening a started bracket keeps the original seat');
ok(rejoined.matches.filter(m => m.room).length === 1, 'only your own unfinished match has a room');
function fight(room, a, b, cupId = cup.id, disconnect = false) { return new Promise(async (res, rej) => { const open = (p, kind) => new Promise((resolve, reject) => { const w = new WebSocket(`${WS}/room/${room}?t=${p.token}&cup=${cupId}`), got = []; w.onmessage = e => { const m = JSON.parse(e.data); got.push(m); }; w.onopen = () => { w.send(JSON.stringify({ t: 'hello', build: set(kind), arena: 'deck', top: p.name })); resolve({ w, got }); }; w.onerror = reject; });
    try { const x = await open(a, 'aanval'); let y = await open(b, 'verdediging'); await wait(() => x.got.some(m => m.t === 'seats' && m.seats[1]?.build)); let round = 1;
      if (disconnect) {
        y.w.close();
        await wait(() => x.got.some(m => m.t === 'left'));
        const lost = await wait(() => x.got.find(m => m.t === 'forfeit'), 40000);
        ok(lost.pts[0] === 1 && lost.pts[1] === 0, 'departed player forfeits one cup round');
        round = lost.round;
        y = await open(b, 'verdediging');
        const restored = await wait(() => y.got.find(m => m.t === 'room'));
        ok(restored.round === round && restored.pts[0] === 1, 'cup seat restored with score');
      }
      while (true) { const n = x.got.filter(m => m.t === 'fight').length; x.w.send(JSON.stringify({ t: 'rip', round, launch: { power: .9, straight: .9, pos: 0, tilt: .2 }, tune: {} })); y.w.send(JSON.stringify({ t: 'rip', round, launch: { power: .8, straight: .8, pos: 0, tilt: .2 }, tune: {} })); const out = await wait(() => x.got.filter(m => m.t === 'fight').length > n && x.got.filter(m => m.t === 'fight').at(-1)); if (out.arena !== 'platform') throw Error('Cup arena changed'); round++; if (out.over) { x.w.close(); y.w.close(); return res(out); } } } catch (e) { rej(e); } }); }
for (let round = 1; round <= 3; round++) { state = await get(`/tournament/${cup.id}`, players[0].token); const matches = state.matches.filter(m => m.round === round && !m.winner); for (const m of matches) { const a = players.find(p => p.name === m.a.name), b = players.find(p => p.name === m.b.name); const own = await get(`/tournament/${cup.id}`, a.token), mine = own.matches.find(x => x.round === round && x.slot === m.slot); ok(mine.room, `round ${round} match ${m.slot + 1} is private but available to its players`); const out = await fight(mine.room, a, b); ok(out.over, `round ${round} match ${m.slot + 1} completed through the live server`); }
  await new Promise(resolve => setTimeout(resolve, 80)); }
state = await get(`/tournament/${cup.id}`, players[0].token); ok(state.champion && state.matches.find(m => m.round === 3)?.winner, 'eight-player tournament finished with a champion');

async function flexible(size) {
  const crew = [];
  for (let i = 0; i < size; i++) { const code = `flex${size}${suffix}${i}`; await post('/dev/invite', { code }); const p = await post('/signup', { code, name: `Flex${size}${suffix}${i}`, pass: 'secret1' }); crew.push(p); }
  const made = await post('/tournament', { size }, crew[0].token);
  for (const p of crew.slice(1)) await post(`/tournament/${made.id}/join`, {}, p.token);
  const root = '/tournament/' + made.id;
  await post(root + '/clap', {}, crew[0].token);
  await post(root + '/clap', {}, crew[0].token);
  await post(root + '/storm', {}, crew[1].token);
  const cheers = await get(root,crew[2].token);
  ok(cheers.cheers.join() === '0,1,1', 'one cheer per member');
  ok((await post(root + '/cheer', {}, players[0].token)).s === 403, 'outsider cannot cheer');
  const bracket = await get(`/tournament/${made.id}`, crew[0].token), base = 2 ** Math.ceil(Math.log2(size));
  ok(bracket.started && bracket.size === size && bracket.matches.filter(m => m.round === 1).length === base / 2, `${size}-player bracket draws`);
  ok(bracket.matches.some(m => m.bye) === (size !== base), `${size}-player bracket assigns byes when needed`);
  let played = 0;
  for (let round = 1; round <= Math.log2(base); round++) {
    const current = await get(`/tournament/${made.id}`, crew[0].token);
    for (const match of current.matches.filter(m => m.round === round && !m.bye && !m.winner)) {
      const [a,b] = [match.a,match.b].map(x => crew.find(p => p.name === x.name));
      const own = await get(`/tournament/${made.id}`, a.token);
      const room = own.matches.find(x => x.round === round && x.slot === match.slot).room;
      const out = await fight(room, a, b, made.id, size === 3 && !played);
      played++;
      const viewer = crew.find(p => p !== a && p !== b);
      const path = `/tournament/${made.id}/watch/${round}/${match.slot}`;
      const replay = await get(path, viewer.token);
      ok(replay.fight?.winner === out.winner && JSON.stringify(replay.fight?.track) === JSON.stringify(out.track), 'spectator sees identical finish');
      ok((await get(path,players[0].token)).error, 'non-member cannot watch');
    }
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  const done = await get(`/tournament/${made.id}`, crew[0].token);
  ok(played === size - 1 && done.champion, `${size} players finished with a champion`);

}
for (const size of [3, 5, 6, 10]) await flexible(size);
const manual = await post('/tournament', { size: 10 }, players[0].token);
await post(`/tournament/${manual.id}/join`, {}, players[1].token); await post(`/tournament/${manual.id}/join`, {}, players[2].token);
const before = await get(`/tournament/${manual.id}`, players[0].token); ok(before.canStart && !before.started, 'host can start a partial bracket at three players');
const after = await post(`/tournament/${manual.id}/start`, {}, players[0].token); ok(after.started && after.matches.length, 'host starts the partial bracket');

// An eight-seat hosted night uses an attendance check before the draw.  A no-show
// never reaches a room and later walkovers do not mint match rewards.
const hosted = await post('/tournament', { size: 8, manual: true, portrait: 'teal' }, players[0].token);
for (const p of players.slice(1)) await post(`/tournament/${hosted.id}/join`, { portrait: 'crimson' }, p.token);
let hostedState = await get(`/tournament/${hosted.id}`, players[0].token);
ok(!hostedState.started && hostedState.manual && hostedState.seats.length === 8 && hostedState.seats[0].portrait === 'teal', 'manual eight-seat cup waits for attendance');
ok((await post(`/tournament/${hosted.id}/attendance`, { id: hostedState.seats[7].id, absent: true }, players[1].token)).s === 403, 'only the host can mark attendance');
hostedState = await post(`/tournament/${hosted.id}/attendance`, { id: hostedState.seats[7].id, absent: true }, players[0].token);
ok(hostedState.absent.length === 1 && hostedState.canStart, 'host can mark a no-show before the draw');
hostedState = await post(`/tournament/${hosted.id}/attendance`, { id: hostedState.seats[7].id, absent: false }, players[0].token);
ok(!hostedState.absent.length && hostedState.canStart, 'host can restore a player before the draw');
hostedState = await post(`/tournament/${hosted.id}/attendance`, { id: hostedState.seats[7].id, absent: true }, players[0].token);
hostedState = await post(`/tournament/${hosted.id}/start`, {}, players[0].token);
ok(hostedState.started && hostedState.bracket === 8 && hostedState.matches.filter(m => m.round === 1).length === 4 && hostedState.matches.some(m => m.bye), 'present players receive a fair eight-slot draw with a bye');
while (!hostedState.champion) {
  const m = hostedState.matches.find(x => x.a && x.b && !x.winner);
  ok(!!m, 'a pending match remains until the champion is known');
  const loser = m.b.id;
  hostedState = await post(`/tournament/${hosted.id}/attendance`, { id: loser, absent: true, round: m.round, slot: m.slot }, players[0].token);
  const done = hostedState.matches.find(x => x.round === m.round && x.slot === m.slot);
  ok(done.winner && done.noShow === loser, 'host records a pending match as a walkover');
}
ok(hostedState.champion && hostedState.matches.filter(m => m.noShow).length >= 1, 'manual eight-player cup reaches a champion through walkovers');

const guarded = await post('/tournament', { size: 8, manual: true }, players[0].token);
for (const p of players.slice(1)) await post(`/tournament/${guarded.id}/join`, {}, p.token);
let guardedState = await post(`/tournament/${guarded.id}/start`, {}, players[0].token);
let guardedMatch = guardedState.matches.find(m => m.a && m.b && !m.winner);
const account = person => players.find(x => x.name === person.name);
const mine = await get(`/tournament/${guarded.id}`, account(guardedMatch.a).token);
const room = mine.matches.find(m => m.round === guardedMatch.round && m.slot === guardedMatch.slot).room;
const openSocket = p => new Promise((resolve, reject) => { const ws = new WebSocket(`${WS}/room/${room}?t=${p.token}&cup=${guarded.id}`); ws.onopen = () => resolve(ws); ws.onerror = reject; });
const first = await openSocket(account(guardedMatch.a)), second = await openSocket(account(guardedMatch.b));
const firstMessages = []; first.onmessage = event => firstMessages.push(JSON.parse(event.data));
const contested = await post(`/tournament/${guarded.id}/attendance`, { id: guardedMatch.b.id, absent: true, round: guardedMatch.round, slot: guardedMatch.slot }, players[0].token);
ok(contested.s === 409, 'host cannot walk over a match with both players present');
const closed = new Promise(resolve => first.onclose = resolve); second.close(); await wait(() => firstMessages.some(m => m.t === 'left'));
const [walk, conflict] = await Promise.all([
  post(`/tournament/${guarded.id}/attendance`, { id: guardedMatch.b.id, absent: true, round: guardedMatch.round, slot: guardedMatch.slot }, players[0].token),
  post(`/tournament/${guarded.id}/attendance`, { id: guardedMatch.a.id, absent: true, round: guardedMatch.round, slot: guardedMatch.slot }, players[0].token)
]);
ok([walk.s, conflict.s].sort().join() === '200,409', 'simultaneous conflicting walkovers choose one reservation');
await closed;
ok(first.readyState === WebSocket.CLOSED && firstMessages.some(m => m.t === 'walkover' && m.noShow === guardedMatch.b.id), 'a waiting player receives the walkover event and closes cleanly');
const same = await post(`/tournament/${guarded.id}/attendance`, { id: walk.s === 200 ? guardedMatch.b.id : guardedMatch.a.id, absent: true, round: guardedMatch.round, slot: guardedMatch.slot }, players[0].token);
ok(same.s === 200, 'the recorded no-show decision is idempotent');
