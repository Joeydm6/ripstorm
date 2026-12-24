// Platform 7: the storm platform at sea. Keeps the stands, opens the far side to the waves, adds slanted rain and sky lightning.
import { T, TAU, FLASH, col, cv, merge, std, mesh, sky, water, streaks, splashes, cards, rng } from './lib.js';
import { glowMat } from '../kit.js';
import { audio } from '../audio.js';
export default function storm({ scene, dress }) {
  const G = new T.Group(), U = scene.userData; U.bg.visible = false;
  const S = sky({ top: '#041315', mid: '#0f3236', hor: '#b5d6cc', low: '#0a2427', cov: .3, cs: .012, cA: '#05171a', cB: '#3f6a67', sun: [.2, .03, -1], sunC: '#5f8f86', sunS: .0006, cy: .06 }); G.add(S);
  // the sea reaches the horizon now, with bigger swell and whitecaps
  const sea = dress.sea, W = water({ r0: 12, r1: 84, y: -2.9, amp: .5, deep: '#010e12', shal: '#0a3236', sky: '#2c5654', hor: '#9cc2b9', foam: 1.6, foamC: '#d2e8e3', sun: [.2, .05, -1], sunC: '#cfeee2', fade: [40, 82, 14.6], seg: 120, rings: 30 }); sea.geometry.dispose(); sea.geometry = W.geometry; sea.material = W.material; sea.position.y = -2.9;
  // a steel deck between the bowl and the stands, with a railing where the stands open up
  const dt = cv(1024, 1024, (g, w) => { const C = w / 2, R = r => r / 14.8 * C; g.fillStyle = '#163a3e'; g.fillRect(0, 0, w, w); const r = rng(4); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; g.strokeStyle = '#0a2226'; g.lineWidth = 3; g.beginPath(); g.moveTo(C + R(7) * Math.cos(a), C + R(7) * Math.sin(a)); g.lineTo(C + R(14.8) * Math.cos(a), C + R(14.8) * Math.sin(a)); g.stroke(); }
    for (const q of [9, 11.5]) { g.beginPath(); g.arc(C, C, R(q), 0, TAU); g.stroke(); } for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < .5 ? '190,225,220' : '4,20,22'},${r() * .08})`; g.fillRect(r() * w, r() * w, 2 + r() * 30, 1.5); }
    for (let i = 0; i < 120; i++) { const a = i / 120 * TAU; g.fillStyle = i % 2 ? '#0b1f22' : '#c9be1a'; g.beginPath(); g.arc(C, C, R(14.75), a, a + TAU / 120); g.arc(C, C, R(14.1), a + TAU / 120, a, true); g.fill(); }
    g.strokeStyle = 'rgba(111,240,226,.5)'; g.lineWidth = 4; g.beginPath(); g.arc(C, C, R(7.6), 0, TAU); g.stroke(); });
  const deck = mesh(new T.RingGeometry(7.1, 14.8, 96, 1), std('#ffffff', .48, .55, { map: dt })); deck.rotation.x = -Math.PI / 2; deck.position.y = -1.96; G.add(deck);
  { const P = [], open = a => Math.sin(a) < -.2; for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; if (!open(a)) continue; const p = new T.CylinderGeometry(.05, .06, 1.15, 6); p.translate(14.55 * Math.cos(a), -1.4, 14.55 * Math.sin(a)); P.push(p); }
    for (const h of [-.86, -1.35]) { const t = new T.TorusGeometry(14.55, .045, 5, 160, TAU * .36); t.rotateX(Math.PI / 2); t.rotateY(Math.PI * .32); t.translate(0, h, 0); P.push(t); }
    const sk = new T.CylinderGeometry(14.8, 15.1, 1.6, 96, 1, true); sk.translate(0, -2.75, 0); P.push(sk); G.add(mesh(merge(P), std('#9fb4b3', .35, .85))); }
  { const L = []; for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, b = new T.BoxGeometry(.32, .05, .1); b.rotateY(-a + Math.PI / 2); b.translate(14.3 * Math.cos(a), -1.93, 14.3 * Math.sin(a)); L.push(b); } G.add(mesh(merge(L), glowMat('#f5e90a', 2.2))); }
  // weather: slanted rain with splashes on the bowl, spray where the waves hit the deck
  const rain = streaks({ n: 760, box: [13, 6.5, 13], ctr: [0, 4.2, 0], vel: [-4, -20, 2], len: .8, wid: .02, c: '#d6f3ee', op: .42 }); G.add(rain);
  G.add(splashes({ n: 80, rate: 1.7, c: '#cfeee9', op: .55 }));
  G.add(cards({ n: 16, box: [19, .5, 19], ctr: [0, -2.1, 0], vel: [-1.2, 0, .6], size: 5, c: '#9fc2bd', op: .16, rmin: 14.8 }));
  // far lightning: a painted bolt that flickers over the open sea, the clouds light up around it
  const bt = cv(256, 1024, (g, w, h) => { const r = rng(11), line = (x, y, n, wd, a) => { g.strokeStyle = `rgba(235,255,245,${a})`; g.lineWidth = wd; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < n; i++) { x += (r() - .5) * 34; y += 22 + r() * 18; g.lineTo(x, y); if (r() < .18 && wd > 2) { const X = x, Y = y; g.stroke(); line(X, Y, 6 + r() * 8 | 0, wd * .45, a * .7); g.strokeStyle = `rgba(235,255,245,${a})`; g.lineWidth = wd; g.beginPath(); g.moveTo(X, Y); } } g.stroke(); }; g.shadowColor = '#bfffee'; g.shadowBlur = 18; line(w / 2, 0, 30, 7, 1); line(w / 2, 0, 30, 3, 1); });
  const bm = new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, color: col('#ffffff').multiplyScalar(2.5) }), bolt = new T.Mesh(new T.PlaneGeometry(9, 36), bm); bolt.visible = false; bolt.renderOrder = -5; G.add(bolt);
  let next = 4, bt0 = 9, zap = 0, dir = new T.Vector3();
  return { group: G, bowl: U.arena, zap: .05, look: null, splash: true,
    tick(t, d, flash) { bt0 += d; if (t > next) { next = t + 6 + Math.random() * 9; bt0 = 0; const a = Math.PI * (1.15 + Math.random() * .7), r = 70; dir.set(Math.cos(a), .32 + Math.random() * .12, Math.sin(a)).normalize(); bolt.position.set(r * Math.cos(a), 12, r * Math.sin(a)); bolt.lookAt(0, 12, 0); bolt.scale.x = Math.random() < .5 ? 1 : -1; setTimeout(() => audio.play('thunder', .22 + Math.random() * .15, .8 + Math.random() * .2), 400 + Math.random() * 1200); }
      const k = bt0 < .06 || (bt0 > .11 && bt0 < .2) ? 1 : Math.max(0, .5 - bt0 * 1.5); zap = k; bolt.visible = k > .02; bm.opacity = k; S.userData.u.fl.value.set(dir.x, dir.y, dir.z, k); FLASH.value = Math.max(flash, k * .45); } };
}
