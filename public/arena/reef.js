// The Reef: a coral stone bowl in a lagoon at dusk. Palm islets, string lights, lanterns drifting up, sun glints on the water.
// The coral floor is rough: tops get knocked sideways at random.
import { T, TAU, col, cv, merge, mergeC, std, mesh, sky, water, motes, crowd, rows, bowl, rough, paint, terrace, pulser, rng, glowMat, metal, sway } from './lib.js';
export function palm(h = 4.2, lean = 1.1) { const tr = new T.CylinderGeometry(.11, .19, h, 7, 10), P = tr.attributes.position; tr.translate(0, h / 2, 0); for (let i = 0; i < P.count; i++) { const y = P.getY(i) / h; P.setX(i, P.getX(i) + lean * y * y); P.setY(i, P.getY(i) + Math.sin(P.getY(i) * 7) * .015); } tr.computeVertexNormals();
  const L = []; for (let k = 0; k < 9; k++) { const f = new T.PlaneGeometry(.55, 2.4, 2, 7), Q = f.attributes.position; for (let i = 0; i < Q.count; i++) { const x = Q.getX(i), y = Q.getY(i) + 1.2, w = 1 - y / 2.4 * .7; Q.setXYZ(i, x * w, -Math.abs(x) * .35 - y * y * .16, y); } f.computeVertexNormals(); f.rotateX(-.25 - (k % 3) * .12); f.rotateY(k / 9 * TAU + (k % 2) * .2); f.translate(lean, h, 0); L.push(f); }
  return [tr, merge(L)]; }
export default function reef({ env }) {
  const G = new T.Group(), R = rng(17), SUN = [-.55, .06, -.83];
  G.add(sky({ top: '#0b3150', mid: '#2c7d93', hor: '#ffc684', low: '#2c6c74', sun: SUN, sunC: '#ffb066', sunS: .0016, cov: .5, cs: .005, cA: '#2b6274', cB: '#ffd9a6', cy: .08 }));
  G.add(water({ r0: 7.6, r1: 84, y: -1.72, amp: .1, deep: '#0a4658', shal: '#2bb2ab', sky: '#7cc2c6', hor: '#f3c287', foam: .45, foamC: '#e8fbf6', sun: [-.55, .1, -.83], sunC: '#ffcf8f', gl: 1.2, bed: 1, bedC: '#0d5b5c', fade: [40, 80, 11], seg: 120, rings: 30 }));
  // the coral stone plinth, stepping down into the water
  const stone = std('#ffffff', .82, 0, { vertexColors: true });
  { const g = rough(new T.LatheGeometry([[9.8, -2.4], [9.6, -1.75], [8.6, -1.62], [8.4, -1.45], [7.2, -1.38], [7.0, -1.5]].map(p => new T.Vector2(...p)), 96), .22, 1.2, 5, v => new T.Vector3(v.x, 0, v.z).normalize()); paint(g, p => { const w = p.y < -1.68 ? .55 : .85 + .1 * Math.sin(p.x * 3 + p.z * 2); return [w * .9, w * .95, w * .9]; }); G.add(mesh(g, stone)); }
  // islets and a sandbar with palms, coral heads, the far islands against the sunset
  const isl = [[-.9, 22, 4], [.35, 26, 3], [2.1, 21, 3], [2.9, 30, 2], [-2.2, 34, 2], [1.2, 40, 2]], heads = []; const pals = [];
  for (const [a, r, n] of isl) { const x = r * Math.cos(a), z = r * Math.sin(a), g = rough(new T.SphereGeometry(1, 16, 8), .3, .9, a); g.scale(2.2 + n * .9, .7, 1.8 + n * .7); g.translate(x, -1.9, z); heads.push(g); for (let k = 0; k < n; k++) pals.push([x + (R() - .5) * n * 1.6, -1.55, z + (R() - .5) * n * 1.4, R() * TAU, .8 + R() * .45]); }
  for (let i = 0; i < 30; i++) { const a = R() * TAU, r = 11 + R() * 9, g = rough(new T.IcosahedronGeometry(.5 + R() * .7, 1), .5, 1.5, i); g.scale(1, .45, 1); g.translate(r * Math.cos(a), -1.85, r * Math.sin(a)); heads.push(g); }
  { const g = mergeC(heads); paint(g, (p, n) => p.y > -1.75 ? [.9, .88, .8] : [.18, .42, .4]); G.add(mesh(g, stone)); }
  { const [tr, fr] = palm(), trM = sway(std('#8a9a92', .8, 0), .006, 1.1), frM = sway(std('#2b7a55', .55, 0, { side: T.DoubleSide }), .006, 1.1), a = new T.InstancedMesh(tr, trM, pals.length), b = new T.InstancedMesh(fr, frM, pals.length), o = new T.Object3D();
    pals.forEach(([x, y, z, r, s], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); a.setMatrixAt(i, o.matrix); b.setMatrixAt(i, o.matrix); }); G.add(a, b); }
  { const L = []; for (let i = 0; i < 9; i++) { const a = -2.6 + i * .5 + R() * .3, r = 64 + R() * 10, h = 5 + R() * 9, g = rough(new T.ConeGeometry(10 + R() * 8, h, 8, 3), 2.5, .12, i); g.scale(1, 1, .6); g.translate(r * Math.cos(a), -1.8 + h / 2, r * Math.sin(a)); L.push(g); }
    const g = mergeC(L); paint(g, p => { const k = Math.min(1, (p.y + 1.8) / 12); return [.05 + k * .05, .17 + k * .08, .19 + k * .06]; }); G.add(mesh(g, std('#ffffff', 1, 0, { vertexColors: true, fog: false }))); }
  // white stone terraces with the crowd, string lights over the water
  const tiers = [], spots = []; for (const [a0, a1] of [[-.6, .6], [Math.PI - .6, Math.PI + .6]]) { tiers.push(terrace(11.2, -1.75, a0, a1, 5, .95, .55)); spots.push(...rows(11.7, -1.75, a0 + .04, a1 - .04, 5, .95, .55, .55, .88, a0 * 7 + 5)); }
  G.add(mesh(merge(tiers), std('#e3e8df', .7, 0)));
  const fans = crowd(spots, { pal: ['#f5e90a', '#6ff0e2', '#ee4f1c', '#ffffff', '#1d8f8a', '#ff8a5c', '#0e4146'], tint: '#ffe2c0', fog: '#3e6f73', fogNear: 25, fogFar: 80 }); G.add(fans);
  { const poles = [], bulbs = [], N = 10, r = 10.3; for (let i = 0; i < N; i++) { const a = i / N * TAU, p = new T.CylinderGeometry(.05, .07, 4.2, 6); p.translate(r * Math.cos(a), .6, r * Math.sin(a)); poles.push(p); const b = (i + 1) / N * TAU; for (let k = 1; k < 12; k++) { const t = k / 12, q = a + (b - a) * t, s = new T.SphereGeometry(.07, 6, 4); s.translate(r * Math.cos(q), 2.6 - Math.sin(t * Math.PI) * .7, r * Math.sin(q)); bulbs.push(s); } }
    G.add(mesh(merge(poles), metal({ color: '#d8e2e0', roughness: .3, wear: 0 }))); G.add(mesh(merge(bulbs), glowMat('#ffd27a', 3.2))); }
  G.add(motes({ n: 46, size: .16, box: [22, 7, 22], ctr: [0, 6, 0], vel: [.25, .45, .1], c: '#ffbe62', op: .9, add: 1 }));
  G.add(motes({ n: 90, size: .05, box: [12, 1.5, 12], ctr: [0, 0, 0], c: '#fff3c8', op: .7, add: 1, mode: 1 }));
  // rough coral stone bowl with a sea glass ring
  const B = bowl({ shape: (r, y) => y, seed: 17, bump: 3, floor: { color: '#ffffff', metalness: 0, roughness: .62 }, edge: metal({ color: '#e8eeec', roughness: .12, wear: 0 }), trim: metal({ color: '#167f7c', roughness: .2, clearcoat: 1, wear: 0 }), glow: '#ffb24a', glowI: 2.2, plates: 10, seams: [2.62],
    paint(g, w, C, u, r) { g.fillStyle = '#d6ddd2'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * w, s = 1 + r() * 7; g.fillStyle = r() < .55 ? `rgba(120,140,130,${.1 + r() * .3})` : `rgba(255,255,250,${r() * .4})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
      for (let i = 0; i < 400; i++) { const x = r() * w, y = r() * w; g.strokeStyle = `rgba(90,120,110,${r() * .35})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x + (r() - .5) * 60, y + (r() - .5) * 60); g.stroke(); }
      const ring = (R0, R1, c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.arc(C, C, R1 * u, 0, TAU); g.arc(C, C, R0 * u, 0, TAU, true); g.fill(); g.globalAlpha = 1; };
      ring(2.62, 3.5, '#1d9c98'); for (let i = 0; i < 1400; i++) { const a = r() * TAU, d = (2.66 + r() * .8) * u; g.fillStyle = ['#5fd6c8', '#0f6e6c', '#9ff0e2', '#2bb2ab'][r() * 4 | 0]; g.globalAlpha = .6; g.fillRect(C + d * Math.cos(a), C + d * Math.sin(a), 6 + r() * 14, 6 + r() * 14); } g.globalAlpha = 1;
      for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, b = i % 6 === 0; g.strokeStyle = b ? '#ee4f1c' : 'rgba(255,255,250,.8)'; g.lineWidth = (b ? .06 : .02) * u; g.beginPath(); g.moveTo(C + (b ? 3.55 : 3.62) * u * Math.cos(a), C + (b ? 3.55 : 3.62) * u * Math.sin(a)); g.lineTo(C + 3.95 * u * Math.cos(a), C + 3.95 * u * Math.sin(a)); g.stroke(); }
      ring(0, 1.1, '#bfcfc6'); ring(.95, 1.02, '#1d9c98'); } });
  G.add(B); const glow = pulser(B.userData.glow);
  return { group: G, bowl: B, zap: 0,
    look: { key: ['#ffd8a6', 3.3, [-5, 4.2, -6]], rim: ['#5ae6ff', 34, [4, 2.4, 4]], fog: ['#3e6f73', 25, 80], bg: '#2c6c74', exp: .8,
      env: env([[0, '#0f3a58'], [.36, '#3f8f9e'], [.47, '#ffd08e'], [.5, '#ff9e5a'], [.53, '#1d6d72'], [1, '#0a2c30']], [['#ffd7a0', 14, [5, 3, .2], [-9, 2.5, -10]], ['#e8fbff', 5, [9, 3, .2], [3, 11, 4]], ['#3fd0d0', 4, [1, 9, .2], [10, 3, 4]], ['#04161a', 1, [6, 6, .2], [8, 2, -8]], ['#fff', 3, [6, .7, .2], [0, 4, 12]]]) },
    tick(t, dt) { fans.userData.tick(dt); glow.tick(dt); }, cheer: k => fans.userData.cheer(k), pulse: (x, z, p) => glow.hit(p) };
}
