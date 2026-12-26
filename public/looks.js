// Looks: paint jobs, auras, trails, hit sounds, finishers and titles. Won from the case after every win, never bought and never power.
// Pure data and small helpers. reward.js rolls the case, locker.js wears them, game.js and audio.js draw and play them.

// four rarities, CS style odds. A duplicate melts into shards, shards forge the item you pick.
export const RAR = [
  { n: 'Standard', c: '#a9c6c4', w: 66, frag: 5, cost: 40 },
  { n: 'Rare', c: '#3fb8ff', w: 24, frag: 12, cost: 110 },
  { n: 'Epic', c: '#ff4fa3', w: 8, frag: 30, cost: 280 },
  { n: 'Legendary', c: '#f5e90a', w: 2, frag: 80, cost: 700 }];
export const CAT = { paint: 'Paint job', aura: 'Aura', trail: 'Trail', sound: 'Hit sound', win: 'Finisher', title: 'Title' };
export const ORDER = ['paint', 'aura', 'trail', 'sound', 'win', 'title'];
const T = (k, r, id, n, x) => ({ k, r, id: k + '.' + id, n, ...x });

// paint: over colour | seam and gem colour | metalness (empty keeps the factory metal)
const PAINT = [
  [0, 'harbor', 'Harbor', '#2b6f8a|#6ff0e2'], [0, 'gull', 'Gull', '#e9eef0|#8fd2ff'], [0, 'kelp', 'Kelp', '#2f6b3a|#9dff2e'], [0, 'slate', 'Slate', '#3d4a55|#c9d6e0|.3'],
  [0, 'flare', 'Flare', '#ff6a1a|#ffe08a'], [0, 'squall', 'Squall', '#5a6f8f|#bfe0ff'], [0, 'mint', 'Mint', '#7fe0c0|#ffffff'], [0, 'night', 'Night Shift', '#14202e|#2f8cff'],
  [1, 'riptide', 'Riptide', '#0b4f6c|#18e0ff|.4'], [1, 'lighthouse', 'Lighthouse', '#f2f2ea|#ff2d4b'], [1, 'hazard', 'Hazard', '#f5e90a|#141414'], [1, 'coral', 'Coral', '#ff5f6d|#ffd0d6'],
  [1, 'deep', 'Deep Water', '#0a2529|#6ff0e2|.5'], [1, 'sodium', 'Sodium', '#ffb31a|#fff3b0|.3'],
  [2, 'cell', 'Thundercell', '#1b1f3a|#f5e90a|.6'], [2, 'molten', 'Molten', '#2a0d08|#ff6a1a|.6'], [2, 'aurora', 'Aurora', '#103d3a|#9dff2e|.6'], [2, 'magenta', 'Magenta Storm', '#3a0f2e|#ff4fa3|.6'],
  [3, 'mirror', 'Mirror', '#e8eef0|#ffffff|1'], [3, 'goldleaf', 'Gold Leaf', '#d9a514|#fff6c8|1'], [3, 'blackice', 'Black Ice', '#05080a|#18e0ff|1'],
  [3, 'kingtide', 'King Tide', '#092f4c|#7ff7ff|.94'], [3, 'voltcrown', 'Volt Crown', '#b88b08|#fff6a6|1']].map(([r, id, n, c]) => T('paint', r, id, n, { c }));
// aura: flame colour, tip colour, flames, speed, height
const AURA = [
  [0, 'calm', 'Calm', null, null, .7, .6, .8], [0, 'teal', 'Teal Flame', '#6ff0e2', '#ffffff', 1, 1, 1], [0, 'ember', 'Ember', '#ff6a1a', '#ffd27a', 1, 1, 1], [0, 'frost', 'Frost', '#e4f9ff', '#8fd2ff', .8, .7, .9],
  [1, 'tidal', 'Tidal', '#18e0ff', '#2a5bff', 1.1, 1.3, 1.05], [1, 'wildfire', 'Wildfire', '#ff2d4b', '#ffb31a', 1.3, 1.5, 1.15], [1, 'toxic', 'Toxic', '#9dff2e', '#f5e90a', 1.2, 1.2, 1.1],
  [2, 'stormcell', 'Storm Cell', '#f5e90a', '#ffffff', 1.6, 2, 1.3], [2, 'abyss', 'Abyss', '#2a5bff', '#6ff0e2', 1.4, .8, 1.35], [2, 'blossom', 'Blossom', '#ff4fa3', '#ffffff', 1.2, 1.1, 1.2],
  [3, 'supercell', 'Supercell', '#ffffff', '#18e0ff', 1.9, 2.4, 1.6], [3, 'solar', 'Solar', '#fff3b0', '#ff6a1a', 1.7, 1.8, 1.5]].map(([r, id, n, c, c2, f, s, h]) => T('aura', r, id, n, { c, c2, f, s, h }));
// trail: head colour, tail colour ('hue' runs through every colour), width, length in points
const TRAIL = [
  [0, 'wake', 'Wake', '#e4f9ff', '#6ff0e2', 1, 34], [0, 'sparkline', 'Spark Line', '#f5e90a', null, .6, 40], [0, 'foam', 'Foam', '#ffffff', null, 1.3, 26],
  [1, 'comet', 'Comet', '#ffffff', '#2f8cff', 1, 46], [1, 'lava', 'Lava', '#ffb31a', '#ff2d4b', 1.1, 38], [1, 'neon', 'Neon', '#ff4fa3', '#18e0ff', .8, 42],
  [2, 'afterburn', 'Afterburn', '#fff3b0', '#ff6a1a', 1.5, 50], [2, 'boltline', 'Bolt Line', '#ffffff', '#f5e90a', .55, 60],
  [3, 'spectrum', 'Spectrum', '#ff2d4b', 'hue', 1.2, 56], [3, 'undertow', 'Undertow', '#18e0ff', '#0a2529', 1.9, 62]].map(([r, id, n, c, c2, w, len]) => T('trail', r, id, n, { c, c2, w, len }));
// hit sound: playback rate, filter, an extra layer on every hit, an extra layer on big hits
const SOUND = [
  [0, 'anvil', 'Anvil', 'Heavier and lower.', { r: .82, f: ['lowpass', 3000] }], [0, 'tin', 'Tin', 'Short and bright.', { r: 1.2, f: ['highpass', 700] }],
  [1, 'hammer', 'Hammer', 'A hard clack on every hit.', { lay: ['lock', .32, 1.3] }], [1, 'core', 'Deep Core', 'Low, with a rumble on big hits.', { r: .68, f: ['lowpass', 1800], big: ['thunder', .3, 1.4] }],
  [2, 'welder', 'Arc Welder', 'Every hit crackles.', { lay: ['weld', .28, 1.7] }], [2, 'stadium', 'Stadium', 'The crowd answers every big hit.', { big: ['ooh', .55, 1] }],
  [3, 'thunderclap', 'Thunderclap', 'Big hits split the sky.', { r: .92, lay: ['lock', .14, 1.6], big: ['thunder', .75, 1] }]].map(([r, id, n, t, s]) => T('sound', r, id, n, { t, s }));
// finisher: what happens to the winner after the last point
const WIN = [
  [0, 'shockwave', 'Shockwave', 'Three rings roll out from the winner.', '#ffffff'], [0, 'fountain', 'Fountain', 'Sparks pour off the top.', '#ffe98a'],
  [1, 'lightning', 'Lightning', 'One bolt from the clouds.', '#d8f6ff'], [1, 'spotlight', 'Spotlight', 'A beam that pulses with the spin.', '#fff3b0'],
  [2, 'stormcall', 'Storm Call', 'Three bolts land around the winner.', '#8fd2ff'], [2, 'nova', 'Nova', 'A blinding flash and five rings.', '#ff4fa3'],
  [3, 'judgement', 'Judgement', 'A bolt, then the bowl shakes in waves.', '#f5e90a'], [3, 'maelstrom', 'Maelstrom', 'Bolts circle the winner for two seconds.', '#18e0ff']].map(([r, id, n, t, c]) => T('win', r, id, n, { t, c }));
const TITLE = [
  [0, 'deckhand', 'Deckhand'], [0, 'rookie', 'Rookie Ripper'], [0, 'spray', 'Spray Chaser'], [0, 'harborkid', 'Harbor Kid'], [0, 'bolts', 'Bolt Tightener'], [0, 'rimwalker', 'Rim Walker'],
  [1, 'chaser', 'Storm Chaser'], [1, 'wrist', 'Iron Wrist'], [1, 'doctor', 'Spin Doctor'], [1, 'tide', 'Tide Turner'], [1, 'gale', 'Gale Force'],
  [2, 'eye', 'Eye of the Storm'], [2, 'rod', 'Lightning Rod'], [2, 'reaper', 'Rim Reaper'],
  [3, 'stormborn', 'Stormborn'], [3, 'last', 'Last Top Spinning']].map(([r, id, n]) => T('title', r, id, n, {}));

export const ITEMS = [...PAINT, ...AURA, ...TRAIL, ...SOUND, ...WIN, ...TITLE];
const BY = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const get = id => BY[id] || null;

// paint string: '#over|#glow|metal'. Level finishes and gift finishes are a single colour.
export const paint = s => { if (!s) return null; const [o, g, m] = String(s).split('|'); return { o, g: g || o, m: m ? +m : null }; };

// the locker lives in me.looks: owned ids, shards, worn items that are not part of the top, cases opened, cases since an epic
export function state(me) { const L = me.looks ||= {}; L.own ||= []; L.frag ||= 0; L.on ||= {}; L.cases ||= 0; L.pity ||= 0; return L; }
export const owns = (me, id) => state(me).own.includes(id);
export const worn = (me, k) => k === 'paint' ? ITEMS.find(i => i.k === 'paint' && i.c === me.build.fin)?.id || null : k === 'aura' || k === 'trail' ? me.build[k] || null : state(me).on[k] || null;

const rare = rnd => { let x = rnd() * 100; for (let r = 3; r > 0; r--) { x -= RAR[r].w; if (x < 0) return r; } return 0; };
// one case: rarity by the odds, the first case is at least rare, twelve cases without an epic force one. New items are favoured over duplicates.
export function roll(me, rnd = Math.random) { const L = state(me); L.cases++; L.pity++;
  let r = rare(rnd); if (L.cases === 1) r = Math.max(r, 1); if (L.pity >= 12) r = Math.max(r, 2); if (r >= 2) L.pity = 0;
  const pool = ITEMS.filter(i => i.r === r), fresh = pool.filter(i => !L.own.includes(i.id)), from = fresh.length && rnd() < .8 ? fresh : pool, it = from[rnd() * from.length | 0], dup = L.own.includes(it.id);
  if (dup) L.frag += RAR[r].frag; else L.own.push(it.id);
  return { id: it.id, dup, frag: dup ? RAR[r].frag : 0 }; }
// Live matches receive this result from the server. Apply its outcome without rolling again.
export function grant(me, prize) { if (!prize?.id) return null; const L = state(me), it = get(prize.id); if (!it) return null; L.cases++; if (prize.dup) L.frag += Math.max(0, +prize.frag || 0); else if (!L.own.includes(it.id)) L.own.push(it.id); return { id: it.id, dup: !!prize.dup, frag: Math.max(0, +prize.frag || 0) }; }
// the strip that rolls past: random items by the same odds, the prize at a fixed place
export function strip(prize, n = 44, at = 37, rnd = Math.random) { const out = []; for (let i = 0; i < n; i++) { if (i === at) { out.push(get(prize)); continue; } const r = rare(rnd), p = ITEMS.filter(x => x.r === r); out.push(p[rnd() * p.length | 0]); } return out; }
export function forge(me, id) { const L = state(me), it = get(id); if (!it || L.own.includes(id) || L.frag < RAR[it.r].cost) return false; L.frag -= RAR[it.r].cost; L.own.push(id); return true; }

// what the item does, one dry line
export function line(it) { if (it.k === 'paint') return 'Repaints the plates, seams and gem of your top.'; if (it.k === 'aura') return 'The flames around your top when it spins hard.'; if (it.k === 'trail') return 'The streak your top leaves on the bowl.';
  if (it.k === 'title') return 'Shown under your name.'; return it.t; }

/* ---------- icons, drawn in SVG so they stay sharp on any phone ---------- */
const svg = (b, v = '0 0 64 64') => `<svg viewBox="${v}" aria-hidden="true">${b}</svg>`;
const grad = (id, a, b) => `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;
let gid = 0;
export function icon(it) { if (!it) return ''; const g = 'lg' + (gid++);
  const p = it.k === 'paint' ? paint(it.c) : null;
  const c = p?.o || it.c || RAR[it.r]?.c || '#6ff0e2';
  const light = p?.g || (it.c2 === 'hue' ? '#6ff0e2' : it.c2) || c;
  const metal = g + 'm', steel = `url(#${metal})`, ink = `url(#${g})`;
  const defs = grad(g,c,light) + `<defs><linearGradient id="${metal}" x1="0" x2=".28" y1="0" y2="1">
    <stop stop-color="#fff"/><stop offset=".26" stop-color="#91bfc9"/><stop offset=".44" stop-color="#f8ffff"/>
    <stop offset=".48" stop-color="#29404b"/><stop offset=".73" stop-color="#688d98"/><stop offset="1" stop-color="#ecffff"/>
    </linearGradient></defs>`;
  const repeat = (n, body) => Array.from({length:n}, (_,i) => `<g transform="rotate(${i*360/n} 32 32)">${body}</g>`).join('');
  const rotor = `<circle cx="32" cy="32" r="24" fill="#081f29" stroke="${steel}" stroke-width="3"/>
    ${repeat(6,`<path d="M17 11 28 3l14 3-9 12-10 3Z" fill="${steel}" stroke="#091b24" stroke-width="1.5"/>
      <path d="M22 11 29 6l9 1-7 9-7 2Z" fill="${ink}"/><path d="M21 12 29 6l7 1" stroke="#fff" fill="none" opacity=".8"/>
      <circle cx="30" cy="13" r="1.45" fill="${light}"/>`)}
    <circle cx="32" cy="32" r="14" fill="${ink}" stroke="${steel}" stroke-width="3"/>
    <path d="m32 21 9 6v10l-9 6-9-6V27Z" fill="${c}" stroke="${light}" stroke-width="2"/>
    <path d="m32 24 6 4-6 10-6-10Z" fill="#fff"/>`;
  if (p) return svg(defs+rotor);
  if (it.k === 'aura') return svg(defs+`<path d="M11 49Q5 39 9 23l8 9Q14 17 29 5l-1 14Q39 11 39 1q14 15 8 30l9-10q4 21-9 30Z" fill="${ink}" stroke="${c}" stroke-width="1.5"/>
    <path d="M17 47q-3-7 4-17l5 8 10-18 2 15 7-6q5 14-4 19Z" fill="#fff"/>
    <g transform="translate(5 32) scale(.84 .4)">${rotor}</g><ellipse cx="32" cy="51" rx="28" ry="7" stroke="${light}" fill="none" stroke-width="2"/>`);
  if (it.k === 'trail') return svg(defs+`<path d="M2 57Q42 47 45 12l14 9Q50 55 2 57" fill="${ink}"/>
    <path d="M4 48Q31 40 37 15M18 61Q47 56 56 36" stroke="${light}" stroke-width="2" fill="none"/>
    <path d="M7 54Q46 40 47 18" fill="none" stroke="#fff" stroke-width="2"/>
    <g transform="translate(29 1) scale(.56)">${rotor}</g>`);
  if (it.k === 'sound') return svg(defs+`<circle cx="32" cy="32" r="24" fill="#071d27" stroke="${steel}" stroke-width="5"/>
    <circle cx="32" cy="32" r="19" fill="none" stroke="${c}" stroke-width="2"/>
    ${Array.from({length:11},(_,i)=>{const h=3+Math.abs(Math.sin(i*1.71+it.n.length))*Math.min(16,3+(5-Math.abs(5-i))*3);return `<path d="M${7+i*5} ${32-h}v${2*h}" stroke="${i%3 ? c : '#fff'}" stroke-width="3"/>`}).join('')}`);
  if (it.k === 'win') return svg(defs+`<path d="M4 24 23 25 27 5l9 17 20-12-9 18 15 8-20 1 4 21-14-13-15 13 4-19-19 2 13-9Z" fill="${c}" opacity=".72"/>
    <path d="M40 1 13 36h15l-7 26 31-39H38z" fill="${steel}" stroke="#06191c" stroke-width="3"/>
    <path d="M36 13 21 32h12l-5 17 16-21H33z" fill="${ink}"/>`);
  return svg(defs+`<path d="M2 18h60l-6 14 6 14H2l6-14z" fill="${steel}" stroke="#081922" stroke-width="2"/>
    <path d="M13 13h38l-3 31-16 13-16-13z" fill="#0b2933" stroke="${c}" stroke-width="2"/>
    <path d="m19 4 8 6 5-8 5 8 8-6-3 10H22zM20 43l12 5 12-5-12 10z" fill="${c}"/>
    <text x="32" y="38" text-anchor="middle" style="font:900 20px var(--D)" fill="#eef8f5">${it.n.split(' ').map(w => w[0]).join('')}</text>`); }

/* ---------- finishers: what the winner does, built only from what the scene already has ---------- */
// c: ring, strike, light, fx, sparks, audio, dress. Called once with t=0, then every frame with the time since the win.
export function finisher(id, c, x, y, z, t, dt) { const it = get(id), k = it ? it.id.slice(4) : 'factory', sky = (a, d) => [x + Math.cos(a) * d, y + 10, z + Math.sin(a) * d];
  const at = s => t >= s && t - dt < s;
  if (k === 'factory') { if (at(0)) { c.ring(x, y - .2, z, 3); c.sparks.userData.emit(x, y + .3, z, 60); } return; }
  if (k === 'shockwave') { [0, .25, .5].forEach((s, i) => { if (at(s)) { c.ring(x, y - .2, z, 1.6 + i * .9); c.audio.play('big0', .35, 1.4 + i * .15); } }); if (at(0)) c.sparks.userData.emit(x, y + .3, z, 40); return; }
  if (k === 'fountain') { if (at(0)) c.ring(x, y - .2, z, 2.4); if (t < 2.2 && Math.random() < dt * 40) { const a = Math.random() * 6.28; c.sparks.userData.emit(x + Math.cos(a) * .35, y + .6, z + Math.sin(a) * .35, 3, a); } return; }
  if (k === 'lightning') { if (at(.05)) { c.strike(sky(.6, .8), [x, y + .3, z], .12); c.fx({ flash: .9, shake: .3 }); c.audio.play('thunder', .9); c.light(x, y + 2, z, 60); c.ring(x, y - .2, z, 3.4); c.sparks.userData.emit(x, y + .3, z, 90); } return; }
  if (k === 'spotlight') { if (at(0)) c.ring(x, y - .2, z, 2.2); c.light(x, y + 3, z, 30 + 26 * Math.max(0, Math.sin(t * 7))); return; }
  if (k === 'stormcall') { [0, .3, .6].forEach((s, i) => { if (at(s)) { const a = i * 2.09 + .4, px = x + Math.cos(a) * 1.6, pz = z + Math.sin(a) * 1.6; c.strike(sky(a, 2.4), [px, y, pz], .1); c.ring(px, y - .2, pz, 1.4); c.sparks.userData.emit(px, y + .1, pz, 35); c.fx({ flash: .6, shake: .2 }); c.audio.play('thunder', .6, 1 + i * .08); } }); return; }
  if (k === 'nova') { if (at(0)) { c.fx({ flash: 1, shake: .35 }); c.light(x, y + 1.5, z, 80); c.sparks.userData.emit(x, y + .3, z, 150); c.audio.play('burst', .7, .8); } [0, .12, .24, .36, .48].forEach((s, i) => { if (at(s)) c.ring(x, y - .2 + i * .05, z, 1 + i * .65); }); return; }
  if (k === 'judgement') { if (at(0)) { c.strike(sky(0, .4), [x, y + .3, z], .16); c.fx({ flash: 1, shake: .5 }); c.audio.play('thunder', 1); c.light(x, y + 2, z, 90); c.sparks.userData.emit(x, y + .3, z, 120); }
    [.35, .7, 1.05].forEach((s, i) => { if (at(s)) { c.ring(x, y - .2, z, 2 + i * .7); c.fx({ shake: .25 }); c.audio.play('big' + i, .5, .8); c.dress?.pulse?.(x, z, 2.2); } }); if (at(.4)) c.dress?.cheer?.(2); return; }
  if (k === 'maelstrom') { if (t < 2) { const n = Math.floor(t * 6), m = Math.floor((t - dt) * 6); if (n !== m) { const a = n * 1.1, px = x + Math.cos(a) * 1.3, pz = z + Math.sin(a) * 1.3; c.strike(sky(a + .5, 1.8), [px, y, pz], .08); c.sparks.userData.emit(px, y + .1, pz, 18); c.audio.play('thunder', .35, 1.1 + (n % 3) * .1); c.fx({ flash: .35 }); } c.light(x, y + 2, z, 24); }
    if (at(2)) { c.ring(x, y - .2, z, 3.6); c.fx({ flash: .8, shake: .3 }); c.sparks.userData.emit(x, y + .3, z, 100); } }
}
