// Rime Shelf: a frozen bowl cut into a glacier shelf at polar night. Aurora overhead, snow, ice floes on black water.
// Slick floor and a pressure ridge ring halfway up the bowl.
import { T, TAU, col, cv, merge, mergeC, std, mesh, sky, water, motes, cards, crowd, rows, bowl, rough, paint, terrace, railing, pulser, rng, glowMat, metal } from './lib.js';
import { shaft } from '../sets.js';
const RIDGE = 2.62, shape = (r, y) => y + .075 * Math.exp(-(((r - RIDGE) / .2) ** 2));
export default function rime({ env }) {
  const G = new T.Group(), R = rng(31);
  G.add(sky({ top: '#01070d', mid: '#0a2a36', hor: '#2b6870', low: '#061820', aur: 1.6, stars: .9, sun: [-.4, .05, -1], sunC: '#0c2a2a', sunS: .0005 }));
  // black polar water with floes, the shelf, the far glacier wall
  G.add(water({ r0: 24, r1: 84, y: -2.6, amp: .1, deep: '#01080c', shal: '#05202a', sky: '#123c44', hor: '#163d46', foam: .25, foamC: '#9fc9cf', sun: [-.4, .25, -1], sunC: '#5fe0b0', fade: [30, 80, 26], gl: .4, seg: 96, rings: 16 }));
  const snow = std('#ffffff', .62, 0, { vertexColors: true }), ice = std('#ffffff', .12, .05, { vertexColors: true, flatShading: true });
  { const g = rough(new T.RingGeometry(7.2, 25, 96, 8).rotateX(-Math.PI / 2), .5, .35, 3, () => new T.Vector3(0, 1, 0)), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), k = (r - 22) / 3; if (k > 0) { const s = 1 + .08 * Math.sin(Math.atan2(z, x) * 7); P.setXYZ(i, x * s, P.getY(i) - k * k * .8, z * s); } } g.computeVertexNormals(); g.translate(0, -1.95, 0);
    paint(g, (p, n) => { const r = Math.hypot(p.x, p.z), w = (.5 + .2 * n.y + .05 * Math.sin(r * 1.7)) * (1 - Math.min(.35, (r - 7) / 50)); return [w * .74, w * .88, w]; }); G.add(mesh(g, snow)); }
  // seracs: broken blue ice around the shelf, a ring of light towers with frost on them
  { const L = []; for (let i = 0; i < 46; i++) { const a = R() * TAU, r = 16 + R() * 8, h = 1.5 + R() * 4.5, g = rough(new T.IcosahedronGeometry(1, 0), .5, 1.3, i); g.scale(.8 + R() * 1.4, h, .8 + R() * 1.2); g.rotateY(R() * 3); g.rotateZ((R() - .5) * .3); g.translate(r * Math.cos(a), -2 + h * .4, r * Math.sin(a)); L.push(g); }
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 28 + R() * 40, g = new T.IcosahedronGeometry(1, 0); g.scale(1.5 + R() * 3, .35, 1.5 + R() * 3); g.rotateY(R() * 3); g.translate(r * Math.cos(a), -2.6, r * Math.sin(a)); L.push(g); }
    const g = mergeC(L); paint(g, (p, n) => { const t = Math.max(0, n.y) ** 2, k = .5 + .5 * t; return [k * (.2 + .75 * t), k * (.55 + .4 * t), k * (.78 + .22 * t)]; }); G.add(mesh(g, ice)); }
  // the glacier wall far away, lit by the aurora
  { const L = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + R() * .2, r = 62 + R() * 10, h = 6 + R() * 12, g = rough(new T.ConeGeometry(9 + R() * 6, h, 7, 3), 2.5, .12, i); g.translate(r * Math.cos(a), -2.6 + h / 2, r * Math.sin(a)); L.push(g); }
    const g = mergeC(L); paint(g, (p, n) => { const s = Math.max(0, n.y) * .7 + Math.min(1, (p.y + 2) / 14) * .3; return [.06 + s * .25, .16 + s * .45, .22 + s * .5]; }); const m = std('#ffffff', .9, 0, { vertexColors: true, fog: false }); G.add(mesh(g, m)); }
  // seating cut into the ice, steel rails, spectators in parkas
  const seat = std('#bcd6e0', .35, .1), steel = metal({ color: '#c8d8dc', roughness: .25, wear: 0 }), tiers = [], rails = [], spots = [];
  for (const [a0, a1] of [[-.55, .55], [Math.PI - .55, Math.PI + .55]]) { tiers.push(terrace(12.6, -1.95, a0, a1, 5, .95, .55)); rails.push(...railing(12.45, -1.95, a0, a1, 1)); spots.push(...rows(12.6 + .5, -1.95, a0 + .04, a1 - .04, 5, .95, .55, .55, .9, a0 * 10 + 3)); }
  G.add(mesh(merge(tiers), seat)); G.add(mesh(merge(rails), steel));
  const fans = crowd(spots, { pal: ['#f5e90a', '#ee4f1c', '#6ff0e2', '#e6efec', '#1d6b70', '#0e4146', '#d93a2b'], tint: '#bfe3ee', fog: '#0b2431', fogNear: 18, fogFar: 60 }); G.add(fans);
  // light towers, frosted, with cold beams down on the bowl
  { const L = [], lamp = []; for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU, x = 11 * Math.cos(a), z = 11 * Math.sin(a); const p = new T.CylinderGeometry(.18, .3, 8, 8); p.translate(x, 2, z); L.push(p); const h = new T.BoxGeometry(1.4, .5, .5); h.lookAt(new T.Vector3(-x, 0, -z)); h.translate(x, 6.2, z); L.push(h); const c = new T.CircleGeometry(.5, 16); c.lookAt(new T.Vector3(-x, -6, -z)); c.translate(x * .97, 6.05, z * .97); lamp.push(c);
      const s = shaft(.5, 2.6, 9.5, '#d8f6ff', .09); s.position.set(x * .97, 6, z * .97); s.lookAt(0, -2, 0); s.rotateX(-Math.PI / 2); G.add(s); }
    G.add(mesh(merge(L), steel)); G.add(mesh(merge(lamp), glowMat('#eefcff', 5))); }
  // weather: snow, spindrift across the shelf
  G.add(motes({ n: 700, size: .055, box: [14, 6, 14], ctr: [0, 3.5, 0], vel: [.7, -1.1, .3], c: '#f4fbff', op: .9 }));
  G.add(cards({ n: 14, box: [16, .35, 16], ctr: [0, -1.4, 0], vel: [2.2, 0, .8], size: 5, c: '#dff3f8', op: .13, rmin: 7.5 }));
  // the bowl: frosted ice over steel, a pressure ridge, icicles under the rim
  const B = bowl({ shape, seed: 31, bump: 1.2, floor: { color: '#ffffff', metalness: .1, roughness: .18, clearcoat: 1, clearcoatRoughness: .08 }, edge: metal({ color: '#e4f0f3', roughness: .1, wear: 0 }), trim: metal({ color: '#245f73', roughness: .22, clearcoat: 1, wear: 0 }), glow: '#7dffd8', glowI: 2.2, plates: 14, seams: [RIDGE, 3.6], grooves: [1.25, 3.6],
    paint(g, w, C, u, r) { g.fillStyle = '#a9cfda'; g.fillRect(0, 0, w, w); const ring = (R0, R1, c) => { g.fillStyle = c; g.beginPath(); g.arc(C, C, R1 * u, 0, TAU); g.arc(C, C, R0 * u, 0, TAU, true); g.fill(); };
      ring(2.62, 3.5, '#2f7891'); ring(0, 1.15, '#8fbfcd'); for (let i = 0; i < 2600; i++) { const a = r() * TAU, d = r() * 4.3, l = .1 + r() * .5; g.strokeStyle = `rgba(${r() < .5 ? '255,255,255' : '40,96,116'},${r() * .22})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(C + d * u * Math.cos(a), C + d * u * Math.sin(a)); g.lineTo(C + (d + l) * u * Math.cos(a + (r() - .5) * .3), C + (d + l) * u * Math.sin(a + (r() - .5) * .3)); g.stroke(); }
      // frost ferns grow from the cracks
      const fern = (x, y, a, l, d) => { if (d > 4 || l < 3) return; const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.lineWidth = Math.max(1, 4 - d); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); for (const s of [-1, 1]) fern(x + (X - x) * .5, y + (Y - y) * .5, a + s * (.7 + r() * .3), l * .45, d + 1); fern(X, Y, a + (r() - .5) * .4, l * .7, d + 1); };
      g.strokeStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 60; i++) { const a = r() * TAU, d = (.5 + r() * 3.6) * u; fern(C + d * Math.cos(a), C + d * Math.sin(a), r() * TAU, 30 + r() * 70, 0); }
      g.strokeStyle = 'rgba(14,48,62,.6)'; g.lineWidth = 3; for (let i = 0; i < 14; i++) { let x = C + (r() - .5) * w * .7, y = C + (r() - .5) * w * .7; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (r() - .5) * 120; y += (r() - .5) * 120; g.lineTo(x, y); } g.stroke(); }
      ring(2.56, 2.68, '#f4ffff'); for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, b = i % 8 === 0; g.strokeStyle = b ? '#6ff0e2' : 'rgba(240,255,255,.7)'; g.lineWidth = (b ? .05 : .018) * u; g.beginPath(); g.moveTo(C + (b ? 3.0 : 3.2) * u * Math.cos(a), C + (b ? 3.0 : 3.2) * u * Math.sin(a)); g.lineTo(C + 3.42 * u * Math.cos(a), C + 3.42 * u * Math.sin(a)); g.stroke(); } },
    extra(G, { Y, add }) { const L = []; for (let i = 0; i < 90; i++) { const a = i / 90 * TAU + R() * .03, l = .1 + R() * .35, c = new T.ConeGeometry(.035 + R() * .03, l, 5); c.rotateX(Math.PI); c.translate(5.62 * Math.cos(a), Y - .05 - l / 2, 5.62 * Math.sin(a)); L.push(c); } add(merge(L), std('#e8fbff', .05, 0)); } });
  G.add(B); const glow = pulser(B.userData.glow);
  return { group: G, bowl: B, shape, zap: 0,
    look: { key: ['#e0f2ff', 2.6, [-3, 6.5, 2.6]], rim: ['#57ffc4', 46, [4, 2.8, -4]], fog: ['#0b2431', 18, 62], bg: '#030d13', exp: .76,
      env: env([[0, '#081a24'], [.35, '#1f5f5c'], [.47, '#bdeef0'], [.52, '#e9fbff'], [.56, '#1a3b48'], [1, '#08161d']], [['#f0ffff', 8, [9, 3, .2], [-4, 11, 3]], ['#7dffcf', 6, [12, 2, .2], [0, 6, -12]], ['#cdeeff', 5, [1, 9, .2], [10, 4, 3]], ['#020608', 1, [6, 6, .2], [-11, 3, 2]], ['#dff', 4, [6, .7, .2], [0, 4, 12]]]) },
    tick(t, dt) { fans.userData.tick(dt); glow.tick(dt); }, cheer: k => fans.userData.cheer(k), pulse: (x, z, p) => glow.hit(p) };
}
