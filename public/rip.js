// The rip: launcher, gloves and ripcord, the pull you can feel and the release as a short cinematic.
// Everything is built once at load. Per frame only positions, a few buffer writes and uniforms change.
import * as K from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const T = K.THREE, { sin, cos, min, max, abs, PI } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// a fast thumb flick is 1.5 to 3 css px per ms; FLICK and faster is full power
const FLICK = 1.45, R0 = 3.5, DROP = 2.3, LAND = .42, N = 30, PITCH = .085, LMAX = 2.9, V3 = () => new T.Vector3();
const DEEP = '#17383b', INK = '#0b2326', VOLT = '#f5e90a', BUOY = '#ee4f1c', STEEL = '#b9c8c8';

/* ---------- geometry helpers: everything merged per material, one colour per vertex ---------- */
const tint = (g, c) => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); const k = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); return g; };
const at = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...s)));
const box = (w, h, d, rad = .03) => new RoundedBoxGeometry(w, h, d, 2, min(rad, w / 2.01, h / 2.01, d / 2.01));
const cyl = (r0, r1, h, n = 16) => new T.CylinderGeometry(r1, r0, h, n, 1);
function seg(a, b, r, n = 8) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = new T.CapsuleGeometry(r, max(.001, L), 3, n); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); return g; }
class Bag { constructor() { this.L = {}; } add(m, g, c) { (this.L[m] ??= []).push(tint(g, c)); return this; } geo(m) { return this.L[m] ? mergeGeometries(this.L[m]) : null; } }

// A gauntlet fist closed around a bar along Y through the origin. Back of the hand faces +X, the forearm runs to +Z.
function fist(bag, accent, arm = 2.6) {
  const rf = .158, fy = [.138, .046, -.046, -.136], fr = [1, 1.02, .98, .9], P = (ph, r, y) => [r * cos(ph), y, -r * sin(ph)], d = PI / 180;
  fy.forEach((y, i) => { const r = rf * fr[i], a = [16, 92, 172, 244].map(v => v * d); for (let k = 0; k < 3; k++) bag.add('shell', seg(P(a[k], r, y), P(a[k + 1], r * (k === 2 ? .92 : 1), y), .05 - k * .004, 8), k === 2 ? INK : DEEP); bag.add('chrome', at(box(.05, .072, .09, .02), P(54 * d, r + .045, y), [0, 54 * d, 0]), STEEL); });
  bag.add('shell', at(box(.14, .37, .5, .06), [.16, 0, .22]), DEEP).add('shell', at(box(.18, .34, .3, .07), [.05, 0, .3]), DEEP);
  bag.add('shell', seg([.1, .19, .36], [-.03, .215, .14], .058), DEEP).add('shell', seg([-.03, .215, .14], [-.13, .185, .0], .052), INK);
  bag.add('chrome', at(box(.06, .4, .15, .025), [.225, 0, -.01], [0, -.25, 0]), STEEL).add('chrome', at(box(.045, .3, .3, .02), [.245, 0, .25]), STEEL);
  bag.add('shell', at(box(.012, .26, .026, .005), [.27, 0, .25]), accent);
  bag.add('shell', at(cyl(.2, .19, .26, 16), [.08, 0, .6], [PI / 2, 0, 0]), INK).add('shell', at(cyl(.205, .205, .06, 16), [.08, 0, .72], [PI / 2, 0, 0]), accent);
  bag.add('shell', at(cyl(.19, .235, arm, 14), [.08, -.02, .75 + arm / 2], [PI / 2, 0, 0]), DEEP).add('chrome', at(cyl(.22, .225, .5, 14), [.08, -.02, 1.15], [PI / 2, 0, 0]), STEEL);
  return bag;
}
// The launcher. Origin is the centre of the mounted top; the housing sits above it, the ripcord leaves at the back (+Z).
function launcher(bag, paint, y0 = .8) {
  const lobe = (th, n) => .5 + .5 * cos(th * n);
  bag.add('shell', K.polarSolid({ R: th => .98 + .05 * sm(.5, .6, lobe(th, 6)), r0: .1, top: (th, t) => y0 + .3 - .1 * sm(.7, 1, t), bot: () => y0, n: 120, k: 5, bev: .025 }), DEEP);
  bag.add('shell', K.polarSolid({ R: th => .7 + .03 * sm(.4, .6, lobe(th, 3)), r0: .1, top: (th, t) => y0 + .44 - .05 * t, bot: () => y0 + .28, n: 96, k: 4, bev: .03 }), paint);
  bag.add('glow', at(new T.TorusGeometry(.86, .022, 5, 72), [0, y0 + .31, 0], [PI / 2, 0, 0]), '#ffffff');
  bag.add('chrome', K.lathe([[.0, y0 - .03], [.34, y0 - .03], [.4, y0 + .01], [.4, y0 + .05], [.0, y0 + .05]], 40), STEEL);
  for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + .5; bag.add('chrome', at(box(.09, .16, .07, .02), [.45 * cos(a), y0 - .06, .45 * sin(a)], [0, -a, 0]), STEEL); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2 + .26; bag.add('chrome', at(cyl(.045, .045, .05, 6), [.8 * cos(a), y0 + .325, .8 * sin(a)]), STEEL); }
  bag.add('shell', at(box(.3, .18, 1.5, .05), [.56, y0 + .17, .3]), INK).add('chrome', at(box(.36, .22, .1, .03), [.56, y0 + .17, 1.06]), STEEL).add('shell', at(box(.04, .03, 1.2, .01), [.72, y0 + .26, .3]), paint);
  bag.add('shell', at(box(.56, .16, .26, .05), [-1.13, y0 + .16, .32]), DEEP).add('shell', at(cyl(.1, .1, 1.2, 14), [-1.42, y0 + .36, .32]), INK);
  bag.add('chrome', at(cyl(.13, .13, .07, 14), [-1.42, y0 + .99, .32]), STEEL).add('chrome', at(cyl(.12, .12, .07, 14), [-1.42, y0 - .27, .32]), STEEL);
  return bag;
}
// The T-grip at the end of the cord, with the right fist on it. Origin is where the cord attaches; the bar stands behind it.
function grip(bag, paint) {
  bag.add('chrome', at(cyl(.07, .07, .95, 12), [0, 0, .36])).add('shell', at(box(.16, .16, .26, .05), [0, 0, .06]), paint);
  for (const s of [-1, 1]) bag.add('shell', at(box(.12, .1, .44, .04), [0, s * .44, .2], [s * .5, 0, 0]), DEEP).add('chrome', at(cyl(.09, .09, .06, 12), [0, s * .5, .36]), STEEL);
  return bag;
}

/* ---------- ripcord texture: chrome strip with teeth on one edge ---------- */
function cordTex() { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.clearRect(0, 0, 64, 256);
  for (let i = 0; i < 4; i++) { const y = i * 64; g.fillStyle = '#dfe9e8'; g.fillRect(0, y, 46, 64); g.fillStyle = '#7f9696'; g.fillRect(4, y + 30, 36, 3); g.fillStyle = '#f5e90a'; g.fillRect(40, y, 4, 64); g.fillStyle = '#c9d6d5'; g.beginPath(); g.moveTo(46, y + 6); g.lineTo(62, y + 16); g.lineTo(62, y + 40); g.lineTo(46, y + 50); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(46, y + 8, 3, 40); }
  const t = new T.CanvasTexture(c); t.wrapS = T.ClampToEdgeWrapping; t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
function dustTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), l = g.createRadialGradient(64, 64, 20, 64, 64, 64); l.addColorStop(0, 'rgba(220,240,236,0)'); l.addColorStop(.55, 'rgba(220,240,236,.75)'); l.addColorStop(.8, 'rgba(200,228,224,.35)'); l.addColorStop(1, 'rgba(200,228,224,0)'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

/* ---------- one launcher rig: housing with left fist, cord, grip with right fist ---------- */
class Gun {
  constructor(scene, paint, mats, rival) {
    this.g = new T.Group(); this.body = new T.Group(); this.g.add(this.body); scene.add(this.g);
    // housing and the left fist on its post share three meshes; the fist is mirrored from the right one
    const lb = launcher(new Bag(), paint), L = lb.L, fb = fist(new Bag(), paint);
    for (const m of ['shell', 'chrome']) for (const g of fb.L[m]) { at(g, [0, 0, 0], [0, 0, 0], [-1, 1, 1]); flip(g); at(g, [-1.42, .8 + .42, .32], [0, -.35, 0], [1.15, 1.15, 1.15]); L[m].push(g); }
    for (const m of ['shell', 'chrome', 'glow']) { const o = new T.Mesh(lb.geo(m), mats[m]); o.castShadow = !rival; o.frustumCulled = false; this.body.add(o); }
    // the T-grip and the right fist share two meshes
    this.grip = new T.Group(); scene.add(this.grip); const gb = grip(new Bag(), paint), rf = fist(new Bag(), paint);
    for (const m of ['shell', 'chrome']) for (const g of rf.L[m]) { at(g, [0, 0, .36], [0, .3, 0], [1.15, 1.15, 1.15]); (gb.L[m] ??= []).push(g); }
    for (const m of ['shell', 'chrome']) { const o = new T.Mesh(gb.geo(m), mats[m]); o.frustumCulled = false; o.castShadow = !rival; this.grip.add(o); }
    // the cord: a ribbon rewritten every frame, never rebuilt
    const g = this.cg = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(N * 4), 2)); const I = []; for (let i = 0; i < N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I);
    this.cord = new T.Mesh(g, mats.cord); this.cord.frustumCulled = false; scene.add(this.cord);
    this.p = Array.from({ length: N }, V3); this.q = Array.from({ length: N }, V3); this.rival = rival; this.free = false; this.show(false);
  }
  show(v) { this.g.visible = this.grip.visible = this.cord.visible = v; }
  // lay the cord from the slot to the grip as a soft curve; `out` is how much has come out
  lay(S, dir, G, out) { const L = S.distanceTo(G), C = _a.copy(dir).multiplyScalar(L * .38).add(S); for (let i = 0; i < N; i++) { const t = i / (N - 1), u = 1 - t; this.p[i].set(0, 0, 0).addScaledVector(S, u * u).addScaledVector(C, 2 * u * t).addScaledVector(G, t * t); this.p[i].y -= sin(t * PI) * .06 * L; } this.out = out; }
  // write the ribbon; teeth stay fixed to the strip, so they slide out of the slot as it is pulled
  draw(up) { const P = this.cg.attributes.position, Nn = this.cg.attributes.normal, U = this.cg.attributes.uv; let s = 0; const len = []; for (let i = N - 1; i >= 0; i--) { if (i < N - 1) s += this.p[i].distanceTo(this.p[i + 1]); len[i] = s; }
    for (let i = 0; i < N; i++) { const a = this.p[max(0, i - 1)], b = this.p[min(N - 1, i + 1)]; _t.subVectors(b, a).normalize(); _s.crossVectors(_t, up).normalize().multiplyScalar(.085); _n.crossVectors(_s, _t).normalize(); const p = this.p[i]; P.setXYZ(i * 2, p.x - _s.x, p.y - _s.y, p.z - _s.z); P.setXYZ(i * 2 + 1, p.x + _s.x, p.y + _s.y, p.z + _s.z); Nn.setXYZ(i * 2, _n.x, _n.y, _n.z); Nn.setXYZ(i * 2 + 1, _n.x, _n.y, _n.z); const v = (len[i] - (this.free ? 0 : 0)) / (PITCH * 4); U.setXY(i * 2, 0, v); U.setXY(i * 2 + 1, 1, v); }
    P.needsUpdate = Nn.needsUpdate = U.needsUpdate = true; }
}
const _a = V3(), _b = V3(), _c = V3(), _t = V3(), _s = V3(), _n = V3(), _up = new T.Vector3(0, 1, 0), _m = new T.Matrix4(), _q = new T.Quaternion();
// mirroring flips the winding: swap two corners of every triangle so the faces still point out
function flip(g) { const P = g.attributes.position, Nn = g.attributes.normal; for (let i = 0; i < P.count; i += 3) for (const A of [P, Nn, g.attributes.uv, g.attributes.color]) { if (!A) continue; const k = A.itemSize; for (let j = 0; j < k; j++) { const x = A.array[(i + 1) * k + j]; A.array[(i + 1) * k + j] = A.array[(i + 2) * k + j]; A.array[(i + 2) * k + j] = x; } } }

/* ---------- the director ---------- */
export class Rip {
  constructor(o) { Object.assign(this, o); const env = { envMapIntensity: 1.15 };
    const shell = new T.MeshPhysicalMaterial({ vertexColors: true, metalness: .25, roughness: .3, clearcoat: 1, clearcoatRoughness: .08, ...env }), chrome = new T.MeshPhysicalMaterial({ color: '#eef5f4', metalness: 1, roughness: .1, ...env });
    const cord = new T.MeshStandardMaterial({ map: cordTex(), alphaTest: .5, side: T.DoubleSide, metalness: .85, roughness: .22 });
    this.glowY = new T.MeshBasicMaterial({ color: new T.Color(VOLT).multiplyScalar(1.6) }); this.glowR = new T.MeshBasicMaterial({ color: new T.Color(BUOY).multiplyScalar(1.6) });
    this.me = new Gun(this.scene, VOLT, { shell, chrome, glow: this.glowY, cord }, false); this.foe = new Gun(this.scene, BUOY, { shell, chrome, glow: this.glowR, cord }, true);
    this.dust = new T.Mesh(new T.RingGeometry(.2, 1, 48).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: dustTex(), transparent: true, depthWrite: false, opacity: 0 })); this.dust.visible = false; this.dust.frustumCulled = false; this.scene.add(this.dust);
    this.dust2 = this.dust.clone(); this.dust2.material = this.dust.material.clone(); this.scene.add(this.dust2);
    this.st = 'off'; this.punch = 0; this.roll = 0; this.t = 0; this.ext = 0; this.vel = 0; this.spin = 0; this.dx = 0; this.crook = 0; this.pw = 0; this.cam0 = [V3(), V3()]; this.fov = 0;
    this.cfg = { P: { po: [0, 7.5, 8], ta: [0, -1.8, -6], fov: 50 }, L: { po: [-.1, 2.6, 4.6], ta: [0, -1.6, -6], fov: 46 } }; window.__rip = this; this.ui(); this.hook(); }
  // the pad: a live power meter and a straightness line, drawn over the existing pull pad
  ui() { const st = document.createElement('style'); st.textContent = `#rip{background:linear-gradient(rgba(15,59,64,.18),rgba(15,59,64,.55))!important}#rip::before{opacity:.55}
#pw{position:absolute;left:12px;top:12px;bottom:12px;width:16px;background:var(--deep);transform:skewY(-8deg);box-shadow:0 0 0 2px var(--deep);overflow:hidden}#pw i{position:absolute;inset:0;background:var(--volt);transform-origin:50% 100%;transform:scaleY(0)}#pw i.hot{background:#fff}
#pwl{position:absolute;left:36px;top:10px;background:rgba(10,37,41,.72);padding:4px 8px 5px;font:900 22px/1 var(--D,sans-serif);color:var(--ink,#eef8f5);text-shadow:0 2px 0 var(--deep)}#pwl small{display:block;font:700 12px/1.2 var(--T,sans-serif);color:var(--mist,#a9c6c4)}#pwl.bad small{color:var(--buoy)}#rip.bad::before{background:repeating-linear-gradient(var(--buoy) 0 7px,var(--deep) 7px 11px)}
#lane{position:absolute;top:8px;bottom:8px;left:50%;width:76px;margin-left:-38px;border-left:3px solid rgba(169,198,196,.55);border-right:3px solid rgba(169,198,196,.55);pointer-events:none;transition:border-color .12s,background .12s;background:linear-gradient(rgba(111,240,226,0),rgba(111,240,226,.08))}
#lane i{position:absolute;left:50%;width:22px;height:22px;margin-left:-11px;border-right:4px solid var(--volt);border-bottom:4px solid var(--volt);transform:rotate(45deg);opacity:0;animation:chev 1.2s infinite}#lane i:nth-child(2){animation-delay:.2s}#lane i:nth-child(3){animation-delay:.4s}
@keyframes chev{0%{top:12%;opacity:0}30%{opacity:.85}100%{top:78%;opacity:0}}#rip.on #lane i{display:none}#rip.out #lane{border-color:var(--buoy);background:rgba(238,79,28,.14)}#rip.on:not(.out) #lane{border-color:var(--volt)}
#ghost{position:absolute;left:50%;top:14px;width:46px;height:46px;margin-left:-23px;border-radius:50%;background:rgba(238,248,245,.8);box-shadow:0 0 0 6px rgba(238,248,245,.25);pointer-events:none;opacity:0}#rip.teach:not(.on) #ghost{animation:flick 2s infinite}
@keyframes flick{0%{transform:translateY(0) scale(1.3);opacity:0}15%{transform:translateY(0) scale(1);opacity:1}45%{transform:translateY(0);opacity:1}58%{transform:translateY(var(--fl,170px));opacity:.9}70%{transform:translateY(var(--fl,170px));opacity:0}100%{opacity:0}}
#pw b{position:absolute;left:-3px;right:-3px;bottom:90%;height:2px;background:#fff;z-index:1}#rres{position:fixed;left:50%;bottom:calc(14vh + env(safe-area-inset-bottom));transform:translateX(-50%) skewX(-7deg);z-index:6;pointer-events:none;background:rgba(10,37,41,.88);border-left:5px solid var(--volt);padding:10px 18px 11px;text-align:left;opacity:0;transition:opacity .25s;white-space:nowrap}#rres.on{opacity:1}#rres>*{display:block;transform:skewX(7deg)}#rres b{font:900 30px/1 var(--D,sans-serif);color:var(--volt)}#rres.low{border-color:var(--buoy)}#rres.low b{color:var(--buoy)}#rres span{font:700 14px/1.3 Txt,sans-serif;color:var(--ink,#eef8f5);margin-top:4px}#rres small{font:500 13px/1.3 Txt,sans-serif;color:var(--mist,#a9c6c4)}
#aim .p{grid-template-rows:auto auto;grid-auto-flow:column;grid-auto-columns:1fr;column-gap:16px;padding:6px 12px 8px;background:rgba(10,37,41,.74);transition:opacity .25s}#aim label{grid-template-columns:auto minmax(0,1fr)}#aim small{padding-left:0;margin-top:0;font-size:12px;color:var(--mist)}#aim.pull .p{opacity:.12}
@media (orientation:portrait){#aim{justify-content:space-between}#aim .p{margin-top:112px}#rip{height:min(34vh,300px);background:none!important;box-shadow:none}}#knob{opacity:0!important}`;
    document.head.append(st); const pad = this.pad; this.bar = document.createElement('div'); this.bar.id = 'pw'; this.bar.innerHTML = '<i></i>'; this.lab = document.createElement('div'); this.lab.id = 'pwl'; this.bar.innerHTML = '<i></i><b></b>'; const lane = document.createElement('div'); lane.id = 'lane'; lane.innerHTML = '<i></i><i></i><i></i>'; const gh = document.createElement('div'); gh.id = 'ghost'; this.res = document.createElement('div'); this.res.id = 'rres'; document.body.append(this.res);
    pad.append(lane, gh, this.bar, this.lab); this.fill = this.bar.firstChild; this.meter(0, 1, false); }
  // after the release: one grade, the two numbers and the one thing to do better
  feedback(l) { const grade = l.straight < .6 ? 'Crooked rip' : l.power > .9 && l.straight > .85 ? 'Perfect rip' : l.power > .72 ? 'Strong rip' : l.power > .48 ? 'Fair rip' : 'Weak rip';
    const tip = l.travel < .6 ? 'Pull all the way down the lane' : l.straight < .7 ? 'Keep your thumb inside the lane' : l.power < .9 ? 'Faster: one quick flick, no drag' : 'That launch is ready for a rival.';
    return { grade, tip };
  }
  report(l) {
    const { grade: g, tip } = this.feedback(l), p = Math.round(l.power * 100), st = Math.round(l.straight * 100);
    this.res.innerHTML = `<b>${g}</b><span>Power ${p}%  ·  Straight ${st}%</span><small>${tip}</small>`; this.res.classList.toggle('low', l.power <= .48 || l.straight < .6); this.res.classList.add('on'); clearTimeout(this.rt); this.rt = setTimeout(() => this.res.classList.remove('on'), 1900); }
  // the swipe as numbers: peak speed over a short window, so a slow start costs nothing; travel and drift out of the lane
  result() { const s = this.last; if (!s) return { power: .8, straight: .8, travel: 1 }; return { power: this.pw, straight: this.crook, travel: s.trav }; }
  meter(p, s, live) { this.fill.style.transform = `scaleY(${p.toFixed(3)})`; this.fill.classList.toggle('hot', p > .9); const bad = live && s < .6; this.lab.innerHTML = live ? `${Math.round(p * 100)}%<small>${bad ? 'Out of the lane' : p > .9 ? 'Full power' : 'Power'}</small>` : `<small>Flick speed<br>sets power</small>`; this.pad.classList.toggle('out', bad); this.lab.classList.toggle('bad', bad); this.pad.classList.toggle('bad', bad); }
  // watch the same pointer the game reads; the game still decides power and straightness at the end of the pull
  hook() { const pad = this.pad; let s = null;
    pad.addEventListener('pointerdown', e => { if (this.st !== 'aim' || e.isPrimary === false) return; s = this.last = { id: e.pointerId, x0: e.clientX, y0: e.clientY, X: e.clientX, Y: e.clientY, t0: e.timeStamp, dev: 0, y: 0, q: [[e.timeStamp, 0]], peak: 0, trav: 0 }; this.pw = .25; this.crook = 1; this.fx = this.fy = 0; this.hold = 1; pad.classList.add('on'); pad.parentNode.classList.add('pull'); this.audio.play('servo', .45, 1.25); this.audio.play('lock', .35, 1.6); });
    pad.addEventListener('pointermove', e => { if (!s || s.id !== e.pointerId || this.st !== 'aim') return; if (e.clientY - s.y0 < 6) { s.t0 = e.timeStamp; s.x0 = e.clientX; } const d = max(0, e.clientY - s.y0); s.y = max(s.y, d); s.dev = max(s.dev, abs(e.clientX - s.x0)); const dt = max(30, e.timeStamp - s.t0);
      const q = s.q; q.push([e.timeStamp, d]); while (q.length > 2 && e.timeStamp - q[1][0] > 90) q.shift(); const w = max(40, e.timeStamp - q[0][0]); /* at least 40 ms, so a burst of queued events cannot fake speed */ s.peak = max(s.peak, (d - q[0][1]) / w); s.trav = cl(s.y / max(80, pad.clientHeight - 70));
      this.fx = e.clientX - s.X; this.fy = max(0, e.clientY - s.Y); this.dx = cl((e.clientX - s.x0) / 60, -1, 1); this.pw = cl(.25 + .75 * min(1, s.peak / FLICK) * (.55 + .45 * sm(0, .6, s.trav)), .25, 1); this.crook = cl(1 - max(0, s.dev - 12) / 40); this.meter(this.pw, this.crook, true); });
    const up = e => { if (!s || s.id !== e.pointerId) return; s = null; this.hold = 0; pad.classList.remove('on'); pad.parentNode.classList.remove('pull'); if (this.st === 'aim') this.meter(0, 1, false); };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('lostpointercapture', up); }
  // a new round on the aim screen
  aim(teach) { this.pad.classList.toggle('teach', !!teach); this.pad.style.setProperty('--fl', Math.max(90, this.pad.clientHeight - 90) + 'px'); this.st = 'aim'; this.t = 0; this.ext = this.vel = this.spin = this.dx = this.fx = this.fy = 0; this.G = null; this.hold = 0; this.pw = 0; this.crook = 1; this.ticks = 0; this.me.free = this.foe.free = false; this.me.show(true); this.foe.show(true); this.meter(0, 1, false); this.pad.classList.remove('on', 'bad'); this.dust.visible = this.dust2.visible = false; this.foeA = -PI / 2; this.foeT = 0; }
  // the release: returns how long the game should run in slow motion
  go(F, l) { if (this.st !== 'aim') return 0; this.st = 'go'; this.t = 0; this.F = F; this.l = l; this.landed = [false, false];
    this.vel = 10 + 22 * l.power; this.spin = 60 + 70 * l.power; const f = F.tops[1]; this.foeA = Math.atan2(f.z, f.x); this.foeT = 0; this.c0 = null;
    for (const G of [this.me, this.foe]) G.free = true; this.cast(this.me, this.vel); this.cast(this.foe, 22);
    const m = this.me.g.position; this.sparks.userData.emit(m.x, m.y + .7, m.z, 26); this.kick(.22, .45, .8); this.audio.play('servo', .7, 1.9); this.vib?.(30);
    this.say(l.power > .9 && l.straight > .85 ? 'PERFECT!' : l.power > .7 ? 'RIP!' : 'LAUNCH', m.x * .85, m.y + .9, m.z * .85, .5, '#dff7f2'); this.meter(l.power, l.straight, true); this.report(l); return .42; }
  // the strip leaves the slot: hand every point a velocity along the pull, then let it whip
  cast(G, v) { _a.copy(G.dir).multiplyScalar(v / 60); for (let i = 0; i < N; i++) G.q[i].copy(G.p[i]).sub(_a); G.v = v; }
  place(G, a, tilt, y, b = 0) { const x = (R0 + b) * cos(a), z = (R0 + b) * sin(a); G.g.position.set(x, K.BOWL(R0) + DROP + y, z); G.g.rotation.set(0, PI / 2 - a, 0, 'YXZ'); G.body.rotation.set(-tilt, 0, 0); }
  tick(dt, g, mode, F, rigs, clock) { this.gun.visible = false; const me = this.me, foe = this.foe;
    if (this.st === 'aim' && mode !== 'aim') { if (mode !== 'fight') this.off(); }
    if (this.st === 'off' || !rigs[0]) return; const aim = this.aim0, a = PI / 2 - aim.pos * .7, tilt = .12 + aim.tilt * .45;
    if (this.st === 'aim') { // the cord follows the finger, the top spins up as the strip leaves
      const v = this.vel;
      const tooth = Math.floor(this.ext / PITCH); if (tooth > this.ticks && v > .3 && clock - (this.lastTick || 0) > .03) { this.lastTick = clock; this.audio.play('tick', .28 + min(.5, v * .04), 1.1 + min(1.2, v * .08)); } this.ticks = tooth;
      this.spin = max(this.spin * Math.exp(-dt * .6), v > 0 ? v * 9 : 0); this.place(me, a, tilt, 0); const wob = (1 - this.crook) * this.ext / LMAX; me.body.rotation.z = this.dx * .08 * this.ext / LMAX + sin(clock * 31) * wob * .06; me.body.rotation.x = -tilt + sin(clock * 27) * wob * .05 - this.ext / LMAX * .04;
      this.place(foe, -PI / 2, .3, 0); foe.body.rotation.z = sin(clock * 1.3) * .03;
      this.audio.spin(0, cl(this.spin / 90) * .9);
    } else { this.t += dt; const t = this.t; // release: launchers yank up and away, cords whip, tops drop and land
      const up = sm(0, .5, t) * 1.5 + t * t * 1.2, bk = sm(0, .5, t) * 1.4; this.place(me, a, tilt, up, bk); me.body.rotation.x = -tilt + sm(0, .4, t) * .5; me.body.rotation.z = -sm(0, .5, t) * .25; this.place(foe, this.foeA, .3, up, bk);
      me.g.visible = t < .75; if (t > 1.6) { me.show(false); foe.show(false); }
      if (t > 2.4) this.off(); }
    // the grip: rests at the slot, then rides the pull direction, a little sideways with a crooked finger
    for (const G of [me, foe]) { G.g.updateMatrixWorld(true); G.S = G.body.localToWorld((G.S ?? V3()).set(.56, .97, 1.1)); G.dir = (G.dir ?? V3()).set(.2, -.42, 1).normalize().transformDirection(G.body.matrixWorld); }
    if (!me.free) { const S = me.S, R = _c.copy(S).addScaledVector(me.dir, .12); if (!this.G) this.G = R.clone(); const G = this.G;
      if (this.hold) { // the grip sits under the finger: project its rest point, move it by the finger, cast it back onto a plane facing the camera
        const c = this.cam, W = innerWidth, H = innerHeight; _a.copy(R).project(c); _a.x += this.fx * 2 / W; _a.y -= this.fy * 2 / H; _a.z = .5; _a.unproject(c).sub(c.position).normalize(); c.getWorldDirection(_n);
        const d = _t.subVectors(R, c.position).dot(_n) / (_a.dot(_n) || 1); _b.copy(c.position).addScaledVector(_a, d); _t.subVectors(_b, S); if (_t.length() > LMAX) _b.copy(S).addScaledVector(_t.normalize(), LMAX); G.lerp(_b, min(1, dt * 40)); }
      else G.lerp(R, min(1, dt * 14));
      const e = max(0, G.distanceTo(S) - .12); this.vel = (e - this.ext) / max(dt, 1e-3); this.ext = e; me.lay(S, me.dir, G, e); this.pose(me, G, _t.subVectors(G, S).normalize().lerp(me.dir, .35).normalize()); }
    if (!foe.free) { _b.copy(foe.S).addScaledVector(foe.dir, .12 + .25 + .18 * sin(clock * 2.1)); foe.lay(foe.S, foe.dir, _b, 0); this.pose(foe, _b); }
    for (const G of [me, foe]) if (G.free) this.whip(G, g, dt);
    me.draw(_up); foe.draw(_up);
    // tops ride the launchers until the drop, then fall with real gravity and slam into the bowl
    if (this.st === 'aim') { const m = me.g.position; rigs[0].g.position.copy(m); const yw = PI / 2 - a, bx = me.body.rotation.x, bz = me.body.rotation.z; this.lean0 = [bx * cos(yw) + bz * sin(yw), -bx * sin(yw) + bz * cos(yw)]; rigs[0].lean.rotation.set(this.lean0[0], 0, this.lean0[1]); rigs[0].a += this.spin * dt * .15; rigs[0].blur.userData.tick(clock, cl(this.spin / 120 * .7)); if (rigs[1]) { rigs[1].g.position.copy(foe.g.position); rigs[1].lean.rotation.set(-.3, 0, 0); rigs[1].a += dt * 9; } }
    else if (F) F.tops.forEach((s, i) => { const r = rigs[i]; if (!r || r.dead) return; const T0 = F.t, k = cl(T0 / LAND), x = r.g.position.x, z = r.g.position.z, rr = Math.hypot(x, z);
      if (T0 < LAND) { r.g.position.y = K.BOWL(rr) + DROP * (1 - k * k); if (i === 0 && this.lean0) { r.lean.rotation.x = lerp(this.lean0[0], r.lean.rotation.x, k); r.lean.rotation.z = lerp(this.lean0[1], r.lean.rotation.z, k); } }
      else if (!this.landed[i]) { this.landed[i] = true; const y = K.BOWL(rr); this.sparks.userData.emit(x, y - .75, z, i ? 26 : 48); this.ring(x, y - .5, z, i ? 2 : 2.8); this.puff(i ? this.dust2 : this.dust, x, y - .93, z); if (i === 0) { this.kick(.3, .3); this.punch = 7; this.audio.play('lock', .9, .62); this.audio.hit(.9, cl(x / 6, -.7, .7)); } } });
    this.punch *= Math.exp(-dt * 7); this.glowY.color.set(VOLT).multiplyScalar(1.2 + (this.st === 'aim' ? 2.2 * cl(this.spin / 160) : 0));
    for (const d of [this.dust, this.dust2]) if (d.visible) { d.userData.t += dt; const q = d.userData.t / .9; d.scale.setScalar(.6 + 2.6 * (1 - (1 - min(1, q)) ** 3)); d.material.opacity = .5 * (1 - q) ** 1.5; if (q >= 1) d.visible = false; }
  }
  pose(G, p, d = G.dir) { G.grip.position.copy(p); _m.lookAt(p, _a.copy(p).sub(d), _up); G.grip.quaternion.setFromRotationMatrix(_m); }
  // verlet chain: the head follows the flying grip, the tail is free and whips through
  whip(G, g, dt) { const h = min(g, 1 / 30); if (h <= 0) return; const p = G.p, q = G.q, gr = 9.8 * h * h; G.v *= Math.exp(-h * 3);
    for (let i = 0; i < N; i++) { const x = p[i]; _a.subVectors(x, q[i]).multiplyScalar(.985); q[i].copy(x); x.add(_a); x.y -= gr; }
    _b.copy(G.dir).multiplyScalar(G.v * h).add(p[N - 1]); _b.y += h * 2.5; p[N - 1].copy(_b); const L = G === this.me ? (LMAX + .3) / (N - 1) : 1.2 / (N - 1);
    for (let k = 0; k < 6; k++) for (let i = N - 1; i > 0; i--) { const A = p[i], B = p[i - 1]; _a.subVectors(B, A); const d = _a.length() || 1e-4, f = (d - L) / d; if (i === N - 1) B.addScaledVector(_a, -f); else { A.addScaledVector(_a, f * .5); B.addScaledVector(_a, -f * .5); } }
    this.pose(G, p[N - 1]); G.grip.rotateX(sin(this.t * 14) * .2); }
  puff(d, x, y, z) { d.position.set(x, y, z); d.userData.t = 0; d.visible = true; d.scale.setScalar(.6); }
  off() { this.st = 'off'; this.me.show(false); this.foe.show(false); this.pad.classList.remove('on', 'bad'); }
  // camera: a first-person look over the launcher while aiming, a push into the bowl on release, then hand over to the fight camera
  view(wp, wt, k, port, dt) { this.roll = 0; if (this.st === 'off') { this.fov = 0; return k; } const m = this.me, G = m.g; G.updateMatrixWorld(true);
    const C = port ? this.cfg.P : this.cfg.L, po = C.po, ta = C.ta;
    if (this.st === 'aim') { const yaw = G.rotation.y, c = cos(yaw), s = sin(yaw), o = G.position, ex = this.ext / LMAX; const P = (v, d = [0, 0, 0]) => [o.x + (v[0] + d[0]) * c + (v[2] + d[2]) * s, o.y + v[1] + d[1], o.z - (v[0] + d[0]) * s + (v[2] + d[2]) * c];
      const p = P(po), t = P(ta); wp.set(...p); wt.set(...t); this.fov = C.fov; this.cam0[0].copy(wp); this.cam0[1].copy(wt); return k; }
    // release: start where the aim camera was, push forward and down after the top, then blend into the fight camera
    const t = this.t, F = this.F, s = F.tops[0], y = K.BOWL(Math.hypot(s.x, s.z)); if (!this.c0) this.c0 = [this.cam0[0].clone(), this.cam0[1].clone()];
    const push = sm(.02, .8, t), hand = sm(.85, 1.9, t), ox = s.x, oz = s.z, u = Math.hypot(ox, oz) || 1, B = port ? [6.8, 5.2] : [4.6, 2.6], f = F.tops[1];
    _a.set(ox + ox / u * B[0], y + B[1], oz + oz / u * B[0]); _b.set(lerp(ox, f.x, .42), y - .6, lerp(oz, f.z, .42)); this.roll = (port ? .07 : .1) * sm(0, .15, t) * (1 - sm(.6, 1.5, t));
    _a.lerpVectors(this.c0[0], _a, push); _b.lerpVectors(this.c0[1], _b, push); wp.lerpVectors(_a, wp, hand); wt.lerpVectors(_b, wt, hand); this.fov = lerp(C.fov, 40, hand) + this.punch; if (t > 1.95) { this.fov = 0; return k; } return 1; }
  // a slight dutch angle while the tops fall; lookAt reads cam.up, so tilt it sideways and put it back after
  lens(cam) { if (this.fov && abs(cam.fov - this.fov) > .02) { cam.fov = this.fov; cam.updateProjectionMatrix(); } if (this.roll) { cam.getWorldDirection(_n); _s.crossVectors(_n, _up).normalize(); cam.up.copy(_up).multiplyScalar(cos(this.roll)).addScaledVector(_s, sin(this.roll)); } else cam.up.copy(_up); }
}
