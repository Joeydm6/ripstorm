// Cloud Deck: a high-altitude cargo deck above moving cloud. Its low rim makes a clean shove dangerous.
import { T, TAU, merge, std, mesh, sky, motes, crowd, rows, bowl, terrace, pulser, glowMat, metal } from './lib.js';

export default function deck({ env }) {
  const G = new T.Group();
  G.add(sky({ top: '#061724', mid: '#16576b', hor: '#b8e4de', low: '#174a57', sun: [-.42, .12, -.9], sunC: '#dff7e7', sunS: .0018, cov: .62, cs: .018, cA: '#0b2a35', cB: '#9ed3c7' }));
  const cloud = new T.MeshBasicMaterial({ color: '#b7e5df', transparent: true, opacity: .16, depthWrite: false });
  for (let band = 0; band < 3; band++) { const g = new T.RingGeometry(13 + band * 11, 24 + band * 17, 72, 4); g.rotateX(-Math.PI / 2); g.translate((band - 1) * 5, -2.7 - band * .42, -22 - band * 6); G.add(new T.Mesh(g, cloud)); }
  const steel = metal({ color: '#b7d4d3', roughness: .28, wear: 0 }), deep = metal({ color: '#123b47', roughness: .38, wear: 0 });
  const pad = new T.Mesh(new T.RingGeometry(5.75, 15.8, 96, 2), deep); pad.rotation.x = -Math.PI / 2; pad.position.y = -1.93; G.add(pad);
  const marks = []; for (let i = 0; i < 54; i++) { const a = i / 54 * TAU, g = new T.BoxGeometry(.48, .035, .12); g.rotateY(-a + Math.PI / 2); g.translate(14.8 * Math.cos(a), -1.89, 14.8 * Math.sin(a)); marks.push(g); } G.add(mesh(merge(marks), glowMat('#f5e90a', 1.8)));
  const tiers = [], spots = [], boxes = [];
  for (const [a0, a1] of [[-.7, .7], [Math.PI - .7, Math.PI + .7]]) { tiers.push(terrace(11.6, -1.94, a0, a1, 4, 1, .58)); spots.push(...rows(12.1, -1.94, a0 + .04, a1 - .04, 4, 1, .58, .55, .86, a0 * 20)); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = 18 + (i % 3) * 2, g = new T.BoxGeometry(1.7, 1.15 + (i % 2) * .7, 2.5); g.rotateY(-a); g.translate(r * Math.cos(a), -1.35 + (i % 2) * .32, r * Math.sin(a)); boxes.push(g); }
  G.add(mesh(merge(tiers), steel)); G.add(mesh(merge(boxes), deep));
  const fans = crowd(spots, { pal: ['#f5e90a', '#ee4f1c', '#6ff0e2', '#e6efec', '#195968'], tint: '#d4f1e8', fog: '#285d68', fogNear: 18, fogFar: 68 }); G.add(fans);
  G.add(motes({ n: 300, size: .055, box: [24, 9, 24], ctr: [0, 3, 0], vel: [2.4, .18, .8], c: '#e8ffff', op: .38 }));
  const shape = (r, y) => y - .025 * Math.max(0, r - 2.6);
  const B = bowl({ shape, seed: 53, bump: .45, lip: .58, floor: { color: '#d7eeee', metalness: .55, roughness: .23 }, edge: steel, trim: deep, glow: '#f5e90a', glowI: 2.1, plates: 16, seams: [2.35], grooves: [1.3, 3.25], paint(g, w, C, u) { g.fillStyle = '#295862'; g.fillRect(0, 0, w, w); g.strokeStyle = 'rgba(190,240,230,.38)'; for (let i = 0; i < 42; i++) { const a = i / 42 * TAU; g.lineWidth = i % 4 ? 2 : 5; g.beginPath(); g.moveTo(C + Math.cos(a) * u * .3, C + Math.sin(a) * u * .3); g.lineTo(C + Math.cos(a) * u * 4.25, C + Math.sin(a) * u * 4.25); g.stroke(); } g.strokeStyle = '#f5e90a'; g.lineWidth = 9; g.beginPath(); g.arc(C, C, 3.22 * u, 0, TAU); g.stroke(); } });
  G.add(B); const glow = pulser(B.userData.glow);
  return { group: G, bowl: B, shape, zap: 0, look: { key: ['#dff9f3', 3.2, [-5, 6, 3]], rim: ['#f5e90a', 34, [4, 2.5, -4]], fog: ['#285d68', 18, 68], bg: '#174a57', exp: .82, env: env([[0, '#08202d'], [.38, '#286e78'], [.5, '#d6f1e5'], [.56, '#5c9b96'], [1, '#0b2833']], [['#e9fff7', 9, [8, 3, .2], [-5, 9, 3]], ['#f5e90a', 5, [10, 2, .2], [0, 5, -10]], ['#04242c', 2, [6, 6, .2], [8, 2, -8]]]) }, tick(t, dt) { fans.userData.tick(dt); glow.tick(dt); }, cheer: k => fans.userData.cheer(k), pulse: (x, z, p) => glow.hit(p) };
}
