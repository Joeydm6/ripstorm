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
  if (it.k === 'paint') { const p = paint(it.c); return svg(`${grad(g, p.o, p.m ? '#fff' : p.g)}<path d="M32 3 55 16l-5 30-18 15L14 46 9 16z" fill="url(#${g})" stroke="#06191c" stroke-width="3"/><path d="m32 3 0 58M9 16l23 13 23-13M14 46l18-17 18 17" fill="none" stroke="${p.g}" stroke-width="3" opacity=".9"/><circle cx="32" cy="29" r="7" fill="#fff" opacity=".8"/><circle cx="32" cy="29" r="3" fill="${p.g}"/>`); }
  if (it.k === 'aura') { const a = it.c || '#6ff0e2', b = it.c2 || '#ffffff'; return svg(`${grad(g, a, b)}<path d="M32 3c6 12 18 17 18 31 0 15-11 26-18 28-7-2-18-13-18-28 0-9 4-15 10-22-1 9 2 13 7 16-2-10-1-17 1-25z" fill="url(#${g})" stroke="#06191c" stroke-width="3"/><path d="M32 27c5 7 7 11 7 17 0 5-3 9-7 11-4-2-7-6-7-11 0-5 3-9 5-13" fill="#fff" opacity=".72"/><path d="M9 57q23-11 46 0" fill="none" stroke="${a}" stroke-width="3" opacity=".7"/>`); }
  if (it.k === 'trail') { const a = it.c, b = it.c2 === 'hue' ? '#18e0ff' : it.c2 || it.c, w = 6 + it.w * 6;
    return svg(`<defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${b}" stop-opacity="0"/>${it.c2 === 'hue' ? '<stop offset=".35" stop-color="#9dff2e"/><stop offset=".65" stop-color="#f5e90a"/>' : ''}<stop offset="1" stop-color="${a}"/></linearGradient></defs><path d="M4 ${46 + w / 2}Q30 ${46 + w / 2} 50 ${30 + w / 2}L50 ${30 - w / 2}Q30 ${46 - w / 2} 4 ${46 - w / 2}z" fill="url(#${g})"/><circle cx="50" cy="30" r="9" fill="#dfe8e8" stroke="#06191c" stroke-width="3"/><circle cx="50" cy="30" r="3" fill="${a}"/>`); }
  if (it.k === 'sound') { const c = RAR[it.r].c; return svg(`<path d="M8 25h11l14-13v40L19 39H8z" fill="#dfe8e8" stroke="#06191c" stroke-width="3" stroke-linejoin="round"/><path d="M40 20q9 12 0 24M48 12q15 20 0 40" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/><path d="M38 8h18M38 56h18" stroke="${c}" stroke-width="2" opacity=".5"/>${it.s.big ? `<path d="M54 5l-6 11h5l-6 11" fill="none" stroke="#f5e90a" stroke-width="3"/>` : ''}`); }
  if (it.k === 'win') return svg(`${grad(g, it.c, '#ffffff')}<path d="M36 2 14 36h14l-6 26 28-38H36z" fill="url(#${g})" stroke="#06191c" stroke-width="3" stroke-linejoin="round"/><ellipse cx="32" cy="58" rx="22" ry="4" fill="none" stroke="${it.c}" stroke-width="2.5"/>`);
  return svg(`<path d="M2 16h60l-7 16 7 16H2l7-16z" fill="#0f3b40" stroke="${RAR[it.r].c}" stroke-width="3" stroke-linejoin="round"/><path d="M12 22h40M12 42h40" stroke="${RAR[it.r].c}" stroke-width="1.5" opacity=".6"/><text x="32" y="39.5" text-anchor="middle" style="font:900 20px var(--D)" fill="#eef8f5">${it.n.split(' ').map(w => w[0]).join('')}</text>`); }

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
