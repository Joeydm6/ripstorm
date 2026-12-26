// Two players against the local Worker (npm run dev): sign up with a test invite, save, load, a full live match and a rematch.
// Both sockets must receive the same rounds, and a bad sign-in or a used invite must be refused.
const API = process.env.API || 'http://localhost:8787', WS = API.replace('http', 'ws');
const post = (p, b, t) => fetch(API + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }).then(async r => ({ s: r.status, ...(await r.json()) }));
const ok = (c, m) => { if (!c) { console.error('FAIL', m); process.exit(1); } console.log('ok', m); };
const rnd = Math.random().toString(36).slice(2, 8), codes = ['testa' + rnd, 'testb' + rnd];
for (const c of codes) await post('/dev/invite', { code: c });
const A = await post('/signup', { code: codes[0], name: 'Ana' + rnd.slice(0, 3), pass: 'secret1' }), B = await post('/signup', { code: codes[1], name: 'Bo' + rnd.slice(0, 3), pass: 'secret2' });
ok(A.token && B.token, 'two sign ups');
ok((await post('/signup', { code: codes[0], name: 'Cy' + rnd.slice(0, 3), pass: 'secret3' })).s === 403, 'used invite refused');
ok((await post('/signin', { name: A.name, pass: 'wrong!' })).s === 401, 'wrong password refused');
ok((await post('/signin', { name: A.name, pass: 'secret1' })).token, 'sign in');
await fetch(API + '/save', { method: 'PUT', headers: { Authorization: 'Bearer ' + A.token }, body: JSON.stringify({ data: { xp: 42, build: { kern: 'aanval' } } }) });
const sv = await (await fetch(API + '/save', { headers: { Authorization: 'Bearer ' + A.token } })).json(); ok(sv.data?.xp === 42, 'cloud save round trip');
const otherSave = await (await fetch(API + '/save', { headers: { Authorization: 'Bearer ' + B.token } })).json(); ok(otherSave.data === null, 'second account cannot read the first account save');
ok((await fetch(API + '/save', { headers: { Authorization: 'Bearer ' + B.token.slice(0, -2) + 'xx' } })).status === 401, 'forged token refused');
ok((await post('/admin/reset-password', { name: A.name, pass: 'newsecret' })).s === 403, 'unauthorised password reset refused');
ok((await fetch(API + '/admin/reset-password', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Reset': 'dev-reset-key' }, body: JSON.stringify({ name: A.name, pass: 'newsecret' }) })).ok, 'admin password reset');
ok((await post('/signin', { name: A.name, pass: 'secret1' })).s === 401 && (await post('/signin', { name: A.name, pass: 'newsecret' })).token, 'reset preserves account and changes only password');

const room = 'T' + rnd.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'Q'), set = t => ({ kern: t, slagring: t, frame: t, schijf: t, hoogtestuk: t, punt: t });
function join(tok, build, name) { return new Promise((res, rej) => { const w = new WebSocket(`${WS}/room/${room}?t=${tok}`), got = []; w.onmessage = e => { const m = JSON.parse(e.data); got.push(m); w.on?.(m); }; w.onopen = () => { w.send(JSON.stringify({ t: 'hello', build, arena: name === 'Red' ? 'deck' : 'reef', top: name, look: { fin: '#ff0000' } })); res({ w, got }); }; w.onerror = rej; }); }
const a = await join(A.token, set('aanval'), 'Red'), b = await join(B.token, set('verdediging'), 'Wall');
const wait = (p, ms = 4000) => new Promise((res, rej) => { const t0 = Date.now(), f = () => { const v = p(); if (v) return res(v); if (Date.now() - t0 > ms) return rej(new Error('timeout')); setTimeout(f, 30); }; f(); });
await wait(() => a.got.some(m => m.t === 'seats' && m.seats[1]?.build));
let round = 1, t0 = Date.now();
while (true) { const n = a.got.filter(m => m.t === 'fight').length;
  a.w.send(JSON.stringify({ t: 'rip', round, launch: { power: .9, straight: .9, pos: 0, tilt: .3 }, tune: { weight: 0, clamp: 0, tip: 0 } }));
  await wait(() => b.got.some(m => m.t === 'ripped' && m.i === 0) || b.got.filter(m => m.t === 'fight').length > n);
  b.w.send(JSON.stringify({ t: 'rip', round, launch: { power: .8, straight: .7, pos: .2, tilt: .5 }, tune: { weight: 1, clamp: 0, tip: -1 } }));
  await wait(() => a.got.filter(m => m.t === 'fight').length > n && b.got.filter(m => m.t === 'fight').length > n);
  const fa = a.got.filter(m => m.t === 'fight').at(-1), fb = b.got.filter(m => m.t === 'fight').at(-1);
  ok(fa.arena === 'deck', 'host arena used for both players');
  const { award: aa, ...sameA } = fa, { award: ab, ...sameB } = fb; ok(JSON.stringify(sameA) === JSON.stringify(sameB), `round ${round}: both phones got the same fight (${fa.cause}, ${fa.track.length} frames, ${Math.round(JSON.stringify(fa).length / 1024)} KB), score ${fa.pts.join('-')}`);
  round++; if (fa.over) { const award = [aa, ab]; ok(award.length === 2 && award.some(x => x.xp === 100 && x.scrap === 90 && x.look?.id && x.part) && award.some(x => x.xp === 40 && x.scrap === 25 && !x.look && !x.part), 'server issued one win and loss award'); break; } if (round > 12) ok(false, 'match never ended'); }
console.log('match took', Date.now() - t0, 'ms');
await new Promise(resolve => setTimeout(resolve, 120));
const ar = await (await fetch(API + '/rivals', { headers: { Authorization: 'Bearer ' + A.token } })).json(); ok(ar.rivals?.[0]?.name === B.name && ar.rivals[0].wins + ar.rivals[0].losses === 1 && ar.rivals[0].mine_score >= 0, 'one durable head-to-head record');
const br = await (await fetch(API + '/rivals', { headers: { Authorization: 'Bearer ' + B.token } })).json(); ok(br.rivals?.[0]?.name === A.name && br.rivals[0].wins + br.rivals[0].losses === 1, 'rival only sees own head-to-head history');
a.w.send('{"t":"again"}'); b.w.send('{"t":"again"}'); await wait(() => a.got.some(m => m.t === 'rematch') && b.got.some(m => m.t === 'rematch')); ok(true, 'rematch');
// a third player cannot get in
const c3 = await post('/dev/invite', { code: 'testc' + rnd }), C = await post('/signup', { code: 'testc' + rnd, name: 'Cy' + rnd.slice(0, 3), pass: 'secret3' });
const full = await new Promise(res => { const w = new WebSocket(`${WS}/room/${room}?t=${C.token}`); w.onopen = () => res('open'); w.onerror = () => res('refused'); w.onclose = () => res('refused'); }); ok(full === 'refused', 'third player refused');
// drop out and come back inside 30 seconds
b.w.close(); await wait(() => a.got.some(m => m.t === 'left')); const b2 = await join(B.token, set('verdediging'), 'Wall'); await wait(() => a.got.some(m => m.t === 'back')); ok(true, 'left and came back');
const timeoutRoom = 'F' + rnd.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'Q');
const joinTimeout = (tok, build, name) => new Promise((res, rej) => { const w = new WebSocket(`${WS}/room/${timeoutRoom}?t=${tok}`), got = []; w.onmessage = e => got.push(JSON.parse(e.data)); w.onopen = () => { w.send(JSON.stringify({ t: 'hello', build, top: name })); res({ w, got }); }; w.onerror = rej; });
const af = await joinTimeout(A.token, set('aanval'), 'Red'), bf = await joinTimeout(B.token, set('verdediging'), 'Wall');
await wait(() => af.got.some(m => m.t === 'seats' && m.seats[1]?.build)); bf.w.close(); await wait(() => af.got.some(m => m.t === 'left'));
await new Promise(resolve => setTimeout(resolve, 1600));
const rejoined = await joinTimeout(B.token, set('verdediging'), 'Wall');
await wait(() => af.got.some(m => m.t === 'back'));
rejoined.w.close();
await wait(() => af.got.filter(m => m.t === 'left').length === 2);
const secondDrop = Date.now();
const lost = await wait(() => af.got.find(m => m.t === 'forfeit'), 36000); ok(Date.now() - secondDrop >= 29000 && lost.i === 1 && lost.pts[0] === 1 && !lost.over, '30-second absence forfeits exactly one round');
a.w.close(); b2.w.close(); af.w.close(); process.exit(0);
