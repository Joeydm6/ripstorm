// The Sinkhole: a deep limestone cenote beneath a jungle canopy. Its high rim favours endurance.
import { T, TAU, merge, mergeC, std, mesh, sky, water, motes, crowd, rows, bowl, rough, paint, terrace, pulser, rng, metal, sway } from './lib.js';

export default function sinkhole({ env }) {
  const G = new T.Group(), R = rng(71);
  G.add(sky({ top: '#020d10', mid: '#0b3030', hor: '#4f8e71', low: '#103d35', sun: [.35, .08, -.9], sunC: '#b6e498', sunS: .0008, cov: .8, cs: .03, cA: '#041619', cB: '#285a43' }));
  G.add(water({ r0: 12, r1: 72, y: -2.7, amp: .12, deep: '#041c20', shal: '#0b4d48', sky: '#2b745c', hor: '#6f9d70', foam: .2, foamC: '#9ed9b7', sun: [.35, .1, -.9], sunC: '#c6eea0', fade: [26, 72, 15], seg: 96, rings: 18 }));
  const rock = [], vines = [];
  for (let i = 0; i < 52; i++) { const a = i / 52 * TAU + R() * .08, r = 11 + R() * 12, h = 3 + R() * 11, g = rough(new T.ConeGeometry(1.8 + R() * 2.5, h, 7, 3), 1.2, .22, i); g.scale(1.2, 1, .8); g.translate(r * Math.cos(a), -2.4 + h / 2, r * Math.sin(a)); rock.push(g); if (i % 3 === 0) { const v = new T.CylinderGeometry(.025, .06, 2 + R() * 4, 5); v.translate((r - .7) * Math.cos(a), 3 + R() * 6, (r - .7) * Math.sin(a)); vines.push(v); } }
  const rg = mergeC(rock); paint(rg, (p, n) => { const l = Math.max(0, n.y), m = .18 + l * .25; return [m * .45, m, m * .62]; }); G.add(mesh(rg, std('#ffffff', .85, 0, { vertexColors: true, flatShading: true }))); G.add(mesh(merge(vines), sway(std('#2f8d55', .72, 0), .008, .7)));
  const stone = metal({ color: '#78988a', roughness: .58, wear: 0 }), tiers = [], spots = [];
  for (const [a0, a1] of [[-.58, .58], [Math.PI - .58, Math.PI + .58]]) { tiers.push(terrace(11.3, -1.94, a0, a1, 4, .95, .58)); spots.push(...rows(11.8, -1.94, a0 + .03, a1 - .03, 4, .95, .58, .55, .8, a0 * 19)); }
  G.add(mesh(merge(tiers), stone)); const fans = crowd(spots, { pal: ['#f5e90a', '#ee4f1c', '#6ff0e2', '#e2f0cf', '#25734b'], tint: '#b6dfaf', fog: '#143d35', fogNear: 17, fogFar: 60 }); G.add(fans);
  G.add(motes({ n: 180, size: .07, box: [18, 11, 18], ctr: [0, 4, 0], vel: [.2, .35, .1], c: '#bdf29a', op: .58, add: 1 }));
  const shape = (r, y) => y + .07 * r * r;
  const B = bowl({ shape, seed: 71, bump: 1.35, lip: 1.35, floor: { color: '#c9d7bd', metalness: .08, roughness: .7 }, edge: stone, trim: metal({ color: '#155a4a', roughness: .3, wear: 0 }), glow: '#aee77a', glowI: 1.8, plates: 11, seams: [2.8], grooves: [1.15, 3.45], paint(g, w, C, u, r) { g.fillStyle = '#9ba98b'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4800; i++) { const x = r() * w, y = r() * w, s = 1 + r() * 8; g.fillStyle = r() < .5 ? `rgba(44,78,50,${.06 + r() * .17})` : `rgba(240,250,205,${r() * .1})`; g.fillRect(x, y, s, s); } g.strokeStyle = 'rgba(23,75,54,.5)'; g.lineWidth = 5; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; g.beginPath(); g.moveTo(C + Math.cos(a) * u, C + Math.sin(a) * u); g.quadraticCurveTo(C + Math.cos(a + .2) * u * 2.4, C + Math.sin(a + .2) * u * 2.4, C + Math.cos(a - .1) * u * 4.2, C + Math.sin(a - .1) * u * 4.2); g.stroke(); } g.strokeStyle = '#aee77a'; g.lineWidth = 8; g.beginPath(); g.arc(C, C, 2.8 * u, 0, TAU); g.stroke(); } });
  G.add(B); const glow = pulser(B.userData.glow);
  return { group: G, bowl: B, shape, zap: 0, look: { key: ['#d4f4aa', 2.8, [-4, 7, 2]], rim: ['#aee77a', 30, [4, 3, -4]], fog: ['#143d35', 17, 60], bg: '#103d35', exp: .75, env: env([[0, '#061518'], [.35, '#174d42'], [.49, '#b9df9a'], [.55, '#527d59'], [1, '#071b1c']], [['#dfffc1', 8, [8, 4, .2], [-5, 10, 3]], ['#6bd48b', 5, [10, 2, .2], [0, 5, -10]], ['#061b1b', 2, [6, 6, .2], [8, 2, -8]]]) }, tick(t, dt) { fans.userData.tick(dt); glow.tick(dt); }, cheer: k => fans.userData.cheer(k), pulse: (x, z, p) => glow.hit(p) };
}
