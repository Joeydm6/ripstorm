// Ripstorm: screens, progress and the main loop.
import * as K from './kit.js';
import * as S from './sim.js';
import * as P from './parts.js';
import { audio } from './audio.js';
import { buildHall, dressArena } from './sets.js';
import * as R from './reward.js';
import * as L from './looks.js';
import * as LK from './locker.js';
import * as Highlights from './highlights.js';
import * as Builder from './builder.js';
import { showGiftPortrait } from './portraits.js';
import * as Story from './story.js';
import * as Maintenance from './maintenance.js';
import * as Garage from './garage.js';
import * as ON from './online.js';
import { makeImpact } from './impact.js';
import { Rip } from './rip.js';
import { makeFinish, teeter } from './finish.js';
import { arenas, homeOf, ARENAS } from './arenas.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const T = K.THREE, $ = s => document.querySelector(s), W = 'stormslag', cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches, HUE = K.WORLDS[W].hue;

/* ---------- scene ---------- */
K.setQuality(.46);
const ren = K.makeRenderer($('#gl')), cam = new T.PerspectiveCamera(40, 1, .1, 90), scene = K.buildWorld(ren, W), hall = buildHall(scene.environment), dress = dressArena(scene); K.setTone(ren, W); scene.userData.key.shadow.mapSize.set(1024, 1024);
Object.assign(scene.userData.key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); scene.userData.key.shadow.camera.updateProjectionMatrix();
const AR = arenas(ren, cam, scene, dress, () => bloomOn ? comp.readBuffer : null); // every rival fights in its own arena
// Limit the offscreen buffers on dense touch displays. Keep High selectable.
const mobileDisplay = matchMedia('(pointer:coarse)').matches && devicePixelRatio > 1;
const bloomSupported = ren.extensions.has('EXT_color_buffer_float') || ren.extensions.has('EXT_color_buffer_half_float');
let PR = Math.min(devicePixelRatio || 1, mobileDisplay ? 1.5 : 2), bloomOn = bloomSupported;
const rp = new RenderPass(scene, cam), comp = new EffectComposer(ren, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: mobileDisplay ? 0 : 4 })), bloom = new UnrealBloomPass(new T.Vector2(4, 4), .26, .35, 1.35); comp.addPass(rp); comp.addPass(bloom); comp.addPass(new OutputPass());
const add3 = o => { o.frustumCulled = false; scene.add(o); return o; }, glowM = (o = {}) => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, ...o });
// light trails on the bowl
class Trail { constructor(c, n = 34, c2 = null, w = 1) { this.n = n; this.c = new T.Color(c); this.w = .34 * w; const a = new T.Color(c), b = new T.Color(c2 && c2 !== 'hue' ? c2 : c), h = {}; a.getHSL(h); this.cs = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const q = i / (n - 1), k = c2 === 'hue' ? new T.Color().setHSL((h.h + q * .85) % 1, 1, .55) : a.clone().lerp(b, q); this.cs.set([k.r, k.g, k.b], i * 3); } this.q = new Float32Array(n * 3); this.h = 0; this.L = 0; const g = this.g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 6), 3)); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); this.m = add3(new T.Mesh(g, glowM({ vertexColors: true, opacity: .55 }))); }
  // ring buffer, newest point first, so a frame allocates nothing
  at(i) { return ((this.h + i) % this.n) * 3; }
  tick(x, z, k, height) { const n = this.n, Q = this.q; if (k > 0) { this.h = (this.h + n - 1) % n; const j = this.h * 3; Q[j] = x; Q[j + 1] = z; Q[j + 2] = k; if (this.L < n) this.L++; } else if (this.L) this.L--; const P = this.g.attributes.position, C = this.g.attributes.color, L = this.L; this.m.visible = L > 2; if (L < 3) return; for (let i = 0; i < n; i++) { const a = this.at(Math.min(i, L - 1)), b = this.at(Math.min(i + 1, L - 1)), q = this.at(Math.max(0, Math.min(i, L - 1) - 1)), ax = Q[a], az = Q[a + 1]; let dx = Q[q] - Q[b], dz = Q[q + 1] - Q[b + 1]; const l = Math.hypot(dx, dz) || 1, f = i < L ? 1 - i / n : 0, w = this.w * f, cs = this.cs, j = i * 3; dx /= l; dz /= l; const y = height ?? (K.BOWL(Math.hypot(ax, az)) - .955); P.setXYZ(i * 2, ax - dz * w, y, az + dx * w); P.setXYZ(i * 2 + 1, ax + dz * w, y, az - dx * w); const v = f * f * Q[a + 2]; C.setXYZ(i * 2, cs[j] * v, cs[j + 1] * v, cs[j + 2] * v); C.setXYZ(i * 2 + 1, cs[j] * v, cs[j + 1] * v, cs[j + 2] * v); } P.needsUpdate = C.needsUpdate = true; }
  drop() { this.m.removeFromParent(); this.m.material.dispose(); this.g.dispose(); } }
// The warm-up traverses the impact mesh even while it is hidden.
const shock = makeImpact(T, scene);
function impact(e, y, power) {
  if (!reduce) shock.fire(e, y, power);
}
// shock rings
const rings = Array.from({ length: 5 }, () => { const m = add3(new T.Mesh(new T.RingGeometry(.94, 1, 72), glowM({ color: new T.Color(2.6, 2.7, 2.2) }))); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData.t = 9; return m; }); let ri = 0;
function ringAt(x, y, z, s) { const m = rings[ri++ % 5]; m.position.set(x, y, z); m.userData.t = 0; m.userData.s = Math.min(s, 3.6); m.visible = true; }
// lightning bolts as camera-facing ribbons
const bolts = Array.from({ length: 3 }, () => { const g = new T.BufferGeometry(), n = 26; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 6), 3)); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); const m = add3(new T.Mesh(g, glowM({ color: new T.Color(2.4, 2.8, 2.2) }))); m.visible = false; m.userData.t = 9; return m; }); let bi = 0;
function strike(a, b, w = .07) { const m = bolts[bi++ % 3], P = m.geometry.attributes.position, n = 26, r = new T.Vector3().subVectors(cam.position, new T.Vector3(...b)).cross(new T.Vector3(0, 1, 0)).normalize(); let ox = 0, oz = 0; const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); for (let i = 0; i < n; i++) { const t = i / (n - 1), e = i === n - 1 ? 0 : 1; ox = (ox + (Math.random() - .5) * L * .1) * e; oz = (oz + (Math.random() - .5) * L * .1) * e; const q = w * (.35 + .65 * Math.random()); const x = lerp(a[0], b[0], t) + ox, y = lerp(a[1], b[1], t), z = lerp(a[2], b[2], t) + oz; P.setXYZ(i * 2, x - r.x * q, y, z - r.z * q); P.setXYZ(i * 2 + 1, x + r.x * q, y, z + r.z * q); } P.needsUpdate = true; m.userData.t = 0; m.visible = true; }
const mark = ['#f5e90a', '#ff5a24'].map(c => { const m = add3(new T.Mesh(new T.RingGeometry(1.34, 1.42, 64).rotateX(-Math.PI / 2), glowM({ color: new T.Color(c).multiplyScalar(1.5), opacity: .85 }))); m.visible = false; return m; });
const hitL = new T.PointLight('#fff6c8', 0, 9, 2); scene.add(hitL); let hitI = 0, fovK = 0;
const tint0 = [rings[0].material.color.clone(), bolts[0].material.color.clone(), hitL.color.clone()];
function tint(c) { const k = c && new T.Color(c); rings.forEach(m => k ? m.material.color.copy(k).multiplyScalar(2.6) : m.material.color.copy(tint0[0])); bolts.forEach(m => k ? m.material.color.copy(k).lerp(new T.Color('#fff'), .45).multiplyScalar(2.6) : m.material.color.copy(tint0[1])); hitL.color.copy(k || tint0[2]); }
const rain = (() => { const n = 260, p = new Float32Array(n * 6), g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - .5) * 22; a[i * 3 + 1] = Math.random() * 12; a[i * 3 + 2] = (Math.random() - .5) * 22; } g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.LineSegments(g, new T.LineBasicMaterial({ color: '#d5f2ee', transparent: true, opacity: .3 })); m.frustumCulled = false; scene.add(m); return dt => { for (let i = 0, j = 0; i < n * 3; i += 3, j += 6) { let y = a[i + 1] - dt * 19; if (y < -2) y = 10; a[i + 1] = y; p[j] = a[i]; p[j + 1] = y; p[j + 2] = a[i + 2]; p[j + 3] = a[i] + .07; p[j + 4] = y + .55; p[j + 5] = a[i + 2]; } g.attributes.position.needsUpdate = true; }; })();
const sparks = K.buildSparks('#ffe98a', 130); scene.add(sparks);

// comic hit words: jagged burst with cut letters
const words = {}; function word(txt, c1 = '#f5e90a', c2 = '#0a2529') { const k = txt + c1; if (words[k]) return words[k]; const c = document.createElement('canvas'); c.width = 768; c.height = 448; const g = c.getContext('2d'); g.translate(384, 224); g.rotate(-.1); const burst = (s, col) => { g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = (i % 2 ? .68 : .92 + .08 * Math.sin(i * 5.3)) * s; g.lineTo(Math.cos(a) * 340 * r, Math.sin(a) * 200 * r); } g.closePath(); g.fillStyle = col; g.fill(); }; burst(1.06, c2); burst(.97, '#ffffff'); burst(.86, c1);
  let fs = 210; const f = () => g.font = `900 ${fs}px Disp, Impact, sans-serif`; f(); while (g.measureText(txt).width > 500) { fs -= 8; f(); } g.transform(1, 0, -.18, 1, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = c2; g.strokeText(txt, 6, 14); g.strokeText(txt, 0, 4); g.fillStyle = '#ffffff'; g.fillText(txt, 0, 4); g.save(); g.beginPath(); g.rect(-400, 10, 800, 300); g.clip(); g.fillStyle = c1 === '#f5e90a' ? '#ee4f1c' : '#f5e90a'; g.fillText(txt, 0, 4); g.restore(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return words[k] = t; }
const pop = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, toneMapped: false })); pop.renderOrder = 10; pop.visible = false; scene.add(pop); let popT = 9, popS = 1, lastPop = -9;
function say(txt, x, y, z, s = 1, col, top) { if (!me.set.words || (!top && clock - lastPop < 2.4)) return; lastPop = clock + (top ? .6 : 0); s = Math.min(s, 1.1) * (top ? .54 : .31); pop.material.map = word(txt, col); pop.material.needsUpdate = true; pop.position.set(x, y, z); popT = 0; popS = s; pop.visible = true; pop.material.rotation = (Math.random() - .5) * .3; }

/* ---------- a top on stage ---------- */
class Rig { constructor(build, set = scene, surfaces, compact = false) { this.build = { ...build }; this.key = JSON.stringify(build); this.set = set; const type = build.slagring; K.setQuality(compact ? .16 : set === scene ? .36 : .56); this.g = new T.Group(); this.lean = new T.Group(); this.top = K.buildTop(W, this.build, surfaces ? { surfaces } : true); const pc = K.paintOf(build.fin), au = L.get(build.aura), tr = L.get(build.trail), base = pc?.g || HUE[type]; this.aura = K.buildAura(au?.c || base, 0, au || {}); this.blur = K.buildBlur(this.top); this.lean.add(this.top, this.blur); this.g.add(this.lean, this.aura); if (!compact) this.outline(); set.add(this.g); this.trail = tr ? new Trail(tr.c, tr.len, tr.c2, tr.w) : new Trail(base); set.add(this.trail.m); this.a = Math.random() * 6; this.boost = 0; this.x = 0; this.ex = 0; this.sel = null; this.slide = 0; this.reset(); }
  outline() { const m = new T.MeshBasicMaterial({ color: '#06191c', side: T.BackSide }), r = this.top.userData.parts.slagring, src = r.children.filter(o => ['ring', 'over'].includes(o.userData.k)); for (const o of src) { const c = new T.Mesh(o.geometry, m); c.scale.set(1.022, 1.03, 1.022); c.position.y = -.006; r.add(c); } }
  reset() { this.mend(); this.trail.L = 0; this.trail.m.visible = false; this.recoil = 0; this.dead = null; this.tee = null; this.dt = 0; this.fall = null; this.boost = 0; this.lean.rotation.set(0, 0, 0); this.lean.position.set(0, 0, 0); this.lean.visible = true; this.g.rotation.set(0, 0, 0); this.top.userData.wear.value = 0; const p = this.top.userData.parts; for (const k in p) { p[k].position.set(0, 0, 0); p[k].rotation.set(0, 0, 0); p[k].scale.setScalar(1); } this.frag = null; }
  drop() { this.mend(); this.trail.drop(); this.set.remove(this.g); }
  // A burst: each part leaves on its own pivot at its own centre, in world space, fanned out away from the rival.
  // They bounce on the real bowl surface, stop at the rim wall and at the other top, and settle flat. No clipping through the floor.
  shatter(s) { const p = this.top.userData.parts, ks = Object.keys(p), o = rigs.find(r => r !== this && r.g.parent), away = o ? Math.atan2(s.z - o.g.position.z, s.x - o.g.position.x) : Math.random() * 6.283, box = new T.Box3(), c = new T.Vector3(), z = new T.Vector3();
    this.g.updateMatrixWorld(true); this.frag = ks.map((k, i) => { const part = p[k]; box.setFromObject(part); box.getCenter(c); box.getSize(z); const pv = new T.Group(); pv.position.copy(c); this.set.add(pv); pv.updateMatrixWorld(true); pv.attach(part);
      const a = away + (i - (ks.length - 1) / 2) * .7 + (Math.random() - .5) * .35, heavy = k === 'schijf' || k === 'kern', sp = (heavy ? 1.1 : 1.7) + Math.random() * 1.6;
      return { o: part, pv, h: Math.min(.14, z.y / 2) + .015, R: Math.max(z.x, z.z) / 2, v: [Math.cos(a) * sp + s.vx * .25, (heavy ? 2.2 : 3) + Math.random() * 2.2, Math.sin(a) * sp + s.vz * .25], w: [(Math.random() - .5) * 12, (Math.random() - .5) * 22, (Math.random() - .5) * 12], rest: 0 }; }); }
  shards(dt) { const o = rigs.find(r => r !== this && r.g.parent && !r.dead), n = new T.Vector3();
    for (const f of this.frag) { const P = f.pv.position, v = f.v; if (f.rest > 1.2) continue; v[1] -= 9.8 * dt; P.x += v[0] * dt; P.y += v[1] * dt; P.z += v[2] * dt;
      let r = Math.hypot(P.x, P.z); const wall = S.RIM - f.R * .6; if (r > wall) { const nx = P.x / r, nz = P.z / r, vr = v[0] * nx + v[2] * nz; if (vr > 0) { v[0] -= 1.45 * vr * nx; v[2] -= 1.45 * vr * nz; } P.x = nx * wall; P.z = nz * wall; r = wall; }
      if (o) { const dx = P.x - o.g.position.x, dz = P.z - o.g.position.z, d = Math.hypot(dx, dz), m = .62 + f.R * .5; if (d < m && P.y < o.g.position.y + .55) { const nx = dx / (d || 1), nz = dz / (d || 1), vr = v[0] * nx + v[2] * nz; if (vr < 0) { v[0] -= 1.5 * vr * nx; v[2] -= 1.5 * vr * nz; } P.x = o.g.position.x + nx * m; P.z = o.g.position.z + nz * m; } }
      const fy = K.BOWL(r) + f.h; if (P.y <= fy) { const e = .002, sl = (K.BOWL(r + e) - K.BOWL(r - e)) / (2 * e); n.set(-sl * P.x / (r || 1), 1, -sl * P.z / (r || 1)).normalize(); const vn = v[0] * n.x + v[1] * n.y + v[2] * n.z;
        if (vn < 0) { for (let i = 0; i < 3; i++) v[i] -= 1.38 * vn * n.getComponent(i); for (let i = 0; i < 3; i++) v[i] *= .78; f.w = f.w.map(w => w * .55); if (-vn > 1.2) sparks.userData.emit(P.x, fy, P.z, 3); }
        P.y = fy; const sp = Math.hypot(v[0], v[1], v[2]); if (sp < .35) f.rest += dt; else f.rest = 0;
        // on the floor a part lies down flat
        const q = 1 - Math.exp(-dt * 7); f.pv.rotation.x += (Math.round(f.pv.rotation.x / Math.PI) * Math.PI - f.pv.rotation.x) * q; f.pv.rotation.z += (Math.round(f.pv.rotation.z / Math.PI) * Math.PI - f.pv.rotation.z) * q; f.w[0] *= 1 - q; f.w[2] *= 1 - q; }
      f.pv.rotation.x += f.w[0] * dt; f.pv.rotation.y += f.w[1] * dt; f.pv.rotation.z += f.w[2] * dt; f.w[1] *= Math.exp(-dt * .8); } }
  mend() { if (!this.frag) return; const inner = this.top.userData.inner; for (const f of this.frag) { inner.add(f.o); f.pv.removeFromParent(); } this.frag = null; }
  idle(dt, spin = .5) { this.a += spin * dt; this.top.rotation.y = -this.a; this.aura.userData.tick(clock, 0); this.blur.userData.tick(clock, 0); }
  // workshop pose: everything apart, the chosen slot lifted out
  pose(dt, view, sel) { const p = this.top.userData.parts, K2 = 1 - Math.exp(-dt * 6.5), order = ['punt', 'hoogtestuk', 'schijf', 'frame', 'slagring', 'kern'], cy = { punt: -.8, hoogtestuk: -.46, schijf: -.23, frame: -.04, slagring: .2, kern: .42 }, big = { punt: 2.7, hoogtestuk: 2.2, schijf: 1.42, frame: 1.6, slagring: 1.28, kern: 2.5 }; this.slide *= Math.exp(-dt * 6); this.top.rotation.y = 0;
    order.forEach((k, i) => { const o = p[k]; let x = 0, y = 0, z = 0, s = 1; if (view === 'part') { if (k === sel) { s = big[k]; y = .2 - cy[k] * s; x = this.slide * 4; } else { s = .58; x = -1.75; z = -2.7; y = .75 + (i - 2.5) * .42 - cy[k] * s; } } else if (view === 'whole') y = (i - 2.5) * .4 + .7; o.userData.q ??= [0, 0, 0, 1]; const q = o.userData.q; [x, y, z, s].forEach((v, j) => q[j] += (v - q[j]) * K2); o.position.set(q[0], q[1], q[2]); o.scale.setScalar(q[3]); o.rotation.y = -this.a * (view === 'part' && k !== sel ? .5 : 1) + (k === sel ? this.slide * 5 : 0); }); }
  shop(dt, exT, sel) { this.ex += (exT - this.ex) * Math.min(1, dt * 7); this.slide *= Math.exp(-dt * 7); K.explode(this.top, this.ex); const p = this.top.userData.parts; for (const k in p) { p[k].position.x = k === sel ? this.slide * 3.2 : 0; p[k].rotation.y = k === sel ? this.slide * 5 : 0; } }
  fight(s, dt, real) { const r = Math.hypot(s.x, s.z); this.top.userData.wear.value = cl((1 - s.hp) * .85);
    if (!s.alive && !this.dead) { this.dead = s.out; this.dt = 0; this.v = [s.vx, s.out === 'ringout' ? 4.2 : 0, s.vz]; this.pos = [s.x, K.BOWL(r), s.z]; if (s.out === 'burst') this.shatter(s); }
    if (dt > 0) this.trail.tick(s.x, s.z, this.dead ? 0 : (.35 + 1.5 * Math.min(1, Math.hypot(s.vx, s.vz) / 7) + this.boost) * s.spin);
    if (this.dead) { this.dt += dt; const d = this.dt; this.aura.userData.tick(clock, 0); this.blur.userData.tick(clock, 0);
      if (this.dead === 'spinout') { const k = cl(d / 1.1), e = k * k * (3 - 2 * k), w = Math.sin(d * 9) * .1 * Math.max(0, 1.6 - d); this.a += 3 * Math.max(0, 1.4 - d) * dt; this.lean.rotation.set(w, 0, 1.02 * e + w); this.lean.position.y = .3 * e; this.g.position.set(this.pos[0], K.BOWL(r), this.pos[2]); }
      else if (this.dead === 'ringout') { this.v[1] -= 9.8 * dt; this.pos = this.pos.map((p, i) => p + this.v[i] * dt); if (this.pos[1] < -1) { this.pos[1] = -1; this.v = this.v.map((v, i) => i === 1 ? -v * .3 : v * .5); } this.a += 9 * dt; this.g.position.set(...this.pos); this.lean.rotation.z += 3.2 * dt * cl(2 - d); }
      else { this.g.position.set(s.x, K.BOWL(r), s.z); this.shards(dt); }
      this.top.rotation.y = -this.a; return; }
    this.a += s.spin * 46 * dt; this.top.rotation.y = -this.a; const lo = Math.pow(1 - s.spin, 5) * .5, wb = .03 + s.wob * .2 + lo, ph = real * (5 + 7 * s.spin) + s.i * 2; this.lean.rotation.set(Math.sin(ph) * wb - s.vz * -.03, 0, Math.cos(ph) * wb - s.vx * .03);
    if (this.recoil > 0) {
      this.recoil = Math.max(0, this.recoil - dt);
      const age = .32 - this.recoil, k = Math.sin(age*29) * Math.exp(-age*10) * this.kick;
      this.lean.rotation.x += this.knz * k;
      this.lean.rotation.z -= this.knx * k;
      this.lean.position.y = Math.abs(k)*.35;
      if (!this.recoil) this.lean.position.y = 0;
    }
    const f = Math.max(0, 1 - s.T / .42); this.g.position.set(s.x, K.BOWL(r) + f * f * 2.3 + Math.abs(Math.sin(ph)) * wb * .3, s.z); this.boost = Math.max(0, this.boost - dt * .9); if (s.dash > 0) this.boost = 1; this.aura.userData.tick(clock, cl(.3 * s.spin + this.boost)); this.blur.userData.tick(clock, cl(s.spin * .62 - .06, 0, .6)); if (this.tee) teeter(this, s, dt); } }

const gun = K.buildLauncher(W, 'aanval'); gun.visible = false; scene.add(gun); let pull = 0, gunT = 9;
const bigText = (t, sub = '') => { const e = $('#big'); e.replaceChildren(); const a = document.createElement('b'), b = document.createElement('span'); a.textContent = t; b.textContent = sub; e.append(a, b); e.classList.remove('go2'); void e.offsetWidth; e.classList.add('go2'); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ---------- save game ---------- */
const FRESH = () => ({ v: 1, started: false, name: 'You', top: 'Shearbolt', build: P.FAM && S.fullSet('aanval'), owned: Object.fromEntries(S.SLOTS.map(s => [s, []])), scrap: 80, xp: 0, w: 0, l: 0, streak: 0, best: 0, riv: {}, set: { music: 70, sfx: 90, vib: true, words: true, replay: true, gfx: 'auto' } });
let me; try { me = { ...FRESH(), ...JSON.parse(localStorage.getItem('ripstorm') || '{}') }; me.set = { ...FRESH().set, ...me.set }; } catch { me = FRESH(); }
const title = () => L.get(L.state(me).on.title)?.n || ''; function wore() { audio.kit = L.get(L.state(me).on.sound)?.s || null; if (booted) top0(); } let booted = false;
const store = (now = false) => { me.edited = Date.now(); try { localStorage.setItem('ripstorm', JSON.stringify(me)); } catch { } ON.saved(me, now); };
const level = () => 1 + Math.floor(me.xp / 250), have = (s, a) => me.owned[s].includes(a), ownedN = () => S.SLOTS.reduce((n, s) => n + me.owned[s].length, 0), CRAFT = 100;
const vib = n => { if (me.set.vib) navigator.vibrate?.(n); };
function applySet() { audio.vol.music = me.set.music / 100; audio.vol.sfx = me.set.sfx / 100; audio.apply(); const g = me.set.gfx; PR = Math.min(devicePixelRatio || 1, g === 'low' ? 1.25 : g === 'auto' && mobileDisplay ? 1.5 : 2); bloomOn = g !== 'low' && bloomSupported; size(); if (warmed.size && !warmed.has(bloomOn ? 'bloom' : 'direct')) warmScenes(); }

/* ---------- state ---------- */
let mode = 'boot', foe = P.RIVALS[0], rigs = [], show3 = null, F = null, clock = 0, acc = 0, evi = 0, ts = 1, stop = 0, slow = 0, shake = 0, flash = 0, lines = 0, endT = 0, vsT = 0, pts = [0, 0], tune = [{}, {}], prev = {}, round = 1, orbit = .5, zoom = 1, seed = 1, fpsN = 0, fpsT = 0, sel = 'slagring', pick = 0, exT = 0, dropT = 9, dropFrom = null, log = null, inHall = false, hOrb = .4, hOrbT = .4, practice = false;
const cp = new T.Vector3(0, 4, 9), ct = new T.Vector3(), wp = new T.Vector3(), wt = new T.Vector3(), aim = { pos: 0, tilt: .35 };
const show = (...ids) => { document.querySelectorAll('.scr').forEach(e => e.classList.toggle('on', ids.includes(e.id))); if (!ids.includes('hud')) document.getElementById('rres')?.classList.remove('on'); };
function setHall(v) { if (inHall === v) return; inHall = v; const s = v ? hall.scene : scene; rp.scene = s; s.add(sparks); s.add(pop); cut = true; }
let cut = true;
const rip = new Rip({ scene, cam, gun, sparks, ring: ringAt, say, audio, aim0: aim, pad: $('#rip'), kick: (s, f, l = 0) => { shake = Math.max(shake, s); flash = Math.max(flash, f); if (l) lines = Math.max(lines, l); } });
function setRigs(...b) { while (rigs.length > b.length) rigs.pop().drop(); b.forEach((t, i) => { if (rigs[i]?.key !== JSON.stringify(t)) { rigs[i]?.drop(); rigs[i] = new Rig(t); } else rigs[i].reset(); }); }
function stage(b, drop) {
  const surfaces = mode === 'shop' && me.maintenance ? Object.fromEntries(S.SLOTS.map(s => [s, me.maintenance.parts[s + ':' + b[s]]])) : null;
  const k = JSON.stringify([b, surfaces]); if (show3?.key !== k) { const a = show3?.a ?? 0, ex = show3?.ex ?? 0; show3?.drop(); show3 = new Rig(b, hall.scene, surfaces); show3.key = k; show3.a = a; show3.ex = ex; show3.trail.m.visible = false; } if (drop) { dropT = 0; show3.ex = 0; } }
const click = (sel, f) => document.querySelectorAll(sel).forEach(b => b.onclick = e => { audio.init(); audio.play('tick', .8); f(e.currentTarget); });
const bars = (b, cmp) => { const o = cmp && Object.fromEntries(P.uiStats(cmp)); return P.uiStats(b).map(([n, v]) => { const d = o ? v - o[n] : 0; return `<span>${n}</span><i class="sb"><u style="width:${Math.min(v, d ? o[n] : v)}%"></u>${d ? `<em class="${d > 0 ? 'up' : 'dn'}" style="left:${Math.min(v, o[n])}%;width:${Math.abs(d)}%"></em>` : ''}</i><b class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '+' : ''}${d || v}</b>`; }).join(''); };
function top0() { document.querySelectorAll('.who').forEach(e => e.innerHTML = `<b>${esc(me.name)}</b><span>Level ${level()}${title() ? ` · <i class="ttl">${esc(title())}</i>` : ''}</span>${R.xpBar(me.xp)}`); document.querySelectorAll('.scrap').forEach(e => e.innerHTML = `<b>${me.scrap}</b><span>Scrap</span>`); }

/* ---------- first choice: a slow walk around four tops ---------- */
const STARTERS = [
  ['balans', 'Good first pick. Hits hard and holds its ground.'],
  ['aanval', 'Hits hard. A tough start against Mara’s defense.'],
  ['verdediging', 'Holds the rim. Beat Mara with a stronger launch.'],
  ['uithouding', 'Spins longer. Strong against Mara’s defense.']
];
function starter(d = 0) { mode = 'start'; setHall(true); pick = (pick + d + 4) % 4; const [t, l] = STARTERS[pick]; stage(S.fullSet(t), true); if (d) hOrbT += d * 1.7; exT = 0; const y = S.TYPES[t]; $('#sn').textContent = y.name; $('#sc').textContent = y.style; $('#sl').textContent = l; $('#ss').innerHTML = bars(S.fullSet(t)); $('#sd').innerHTML = STARTERS.map((_, i) => `<i class="${i === pick ? 'o' : ''}"></i>`).join(''); const n = $('#sn'); n.classList.remove('in'); void n.offsetWidth; n.classList.add('in'); show('start'); audio.music('menu'); }
const turn = d => gift ? giftPick(d) : starter(d); click('#sp', () => turn(-1)); click('#sx', () => turn(1));
click('#sgo', () => { const takingGift = !!gift; if (takingGift) giftTake(); else { const t = STARTERS[pick][0]; me.build = S.fullSet(t); me.top = S.TYPES[t].name; S.SLOTS.forEach(s => me.owned[s] = [t]); me.started = true; } Maintenance.prepare(me); store(takingGift); audio.play('lock', 1); flash = 1; strikeHall(); setTimeout(home, 650); show(); });
{ let x0 = null; const h = $('#start'); h.addEventListener('pointerdown', e => x0 = e.clientX); addEventListener('pointerup', e => { if (x0 !== null && mode === 'start' && Math.abs(e.clientX - x0) > 50) { audio.play('tick'); turn(e.clientX < x0 ? 1 : -1); } x0 = null; }); }
function strikeHall() { sparks.userData.emit(0, -.4, 0, 60); hall.spark.intensity = 120; audio.play('thunder', .8); }

/* ---------- the gift: a private link opens a personal card and a crate with three tops ---------- */
let gift = null, gT = 0, gHit = 0, gTap = 0, gOpen = -1;
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function findGift() {
  const match = /^#gift-([a-z0-9]{8,24})$/.exec(location.hash);
  if (!match || !crypto.subtle) return null;
  try {
    const code = match[1], raw = new TextEncoder().encode(code);
    const id = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
    const card = (await (await fetch('gifts.json')).json()).find(x => x.id === id);
    if (!card) return null;
    const base = await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(card.salt), iterations: 150000 }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(card.iv) }, key, b64(card.ct));
    return { ...JSON.parse(new TextDecoder().decode(bytes)), id, code };
  } catch { return null; }
}
function giftCard() {
  mode = 'gift'; setHall(true); show3?.drop(); show3 = null; gTap = 0; gOpen = -1;
  showGiftPortrait(gift.id);
  $('#gn').classList.toggle('longName', gift.name.length > 7);
  $('#gn').textContent = gift.name; $('#gline').textContent = gift.line; $('#gf0').textContent = gift.from || '';
  if (me.gift === gift.id && me.started) $('#gopen').textContent = 'Continue playing';
  show('gift'); audio.music('menu');
}
function openCrate() {
  mode = 'crate'; $('#ct').textContent = 'Tap the crate'; show('crate');
}
click('#gopen', async () => {
  const button = $('#gopen');
  if (!gift || button.disabled) return;
  button.disabled = true; button.textContent = 'Opening…'; $('#giftBack').hidden = true;
  try {
    const needsCrate = await ON.claimGift(gift);
    delete gift.code;
    history.replaceState(null, '', location.pathname + location.search);
    if (needsCrate) openCrate();
    else { gift = null; home(); }
  } catch (x) {
    button.disabled = false; button.textContent = 'Try again';
    $('#gf0').textContent = x instanceof TypeError || x.name === 'AbortError' ? 'Could not connect. Check your connection.' : x.message;
    const back = $('#giftBack');
    back.hidden = false;
    back.onclick = () => {
      history.replaceState(null, '', location.pathname + location.search);
      gift = null; home();
    };
  }
});

/* ---------- Opening film. Start on the tap so Safari can play sound. ---------- */
const FILM_URL = 'trailer.mp4?v=20261226-2';
function opening(next) {
  mode = 'opening'; audio.film(true);
  const film = $('#film'), stage = film.querySelector('.filmStage'), video = $('#tv'), fault = film.querySelector('.filmFault');
  let timer = 0, finished = false;
  const clear = () => { clearTimeout(timer); video.onended = video.onerror = video.onstalled = video.onwaiting = video.onplaying = video.ontimeupdate = null; };
  const release = () => { video.pause(); video.removeAttribute('src'); video.load(); };
  const finish = () => {
    if (finished) return;
    finished = true; clear(); release(); audio.film(false);
    stage.classList.remove('playing'); film.classList.remove('on');
    next();
  };
  const stalled = () => { if (finished) return; clearTimeout(timer); video.pause(); stage.classList.remove('playing'); fault.hidden = false; requestAnimationFrame(() => $('#filmRetry').focus()); };
  const watch = () => { clearTimeout(timer); timer = setTimeout(stalled, 7500); };
  const play = () => {
    clearTimeout(timer);
    fault.hidden = true; stage.classList.add('playing');
    video.muted = !me.set.music && !me.set.sfx; video.src = FILM_URL; video.currentTime = 0; audio.init(); watch();
    const attempt = video.play(); if (attempt) attempt.catch(stalled);
  };
  video.onended = finish; video.onerror = stalled; video.onstalled = watch; video.onwaiting = watch; video.onplaying = watch; video.ontimeupdate = watch;
  $('#filmRetry').onclick = play; $('#filmContinue').onclick = finish;
  fault.hidden = true; stage.classList.remove('playing'); release(); show('film'); play();
}
$('#crate').onclick = () => { if (gOpen >= 0) return; gTap++; gHit = 1; hall.spark.intensity = 90; sparks.userData.emit(0, .3, 1, 30); audio.play('big' + gTap % 3, .9, .9 + gTap * .08); vib(30); $('#ct').textContent = ['Tap the crate', 'It moved', 'Once more'][gTap] || ''; if (gTap >= 3) { gOpen = 0; flash = 1; audio.play('burst'); audio.play('thunder'); audio.play('cheer', .5); vib([60, 40, 120]); sparks.userData.emit(0, .4, 0, 110); setTimeout(() => { if (mode === 'crate') { pick = 0; giftPick(); } }, 1500); } };
function giftPick(d = 0) { mode = 'start'; const n = gift.tops.length; pick = (pick + d + n) % n; const g = gift.tops[pick]; stage(g.build, true); if (d) hOrbT += d * 1.7; $('#start h2').textContent = 'Three came out. Keep one.'; $('#start .hd p').textContent = `${pick + 1} of ${n}`; $('#sn').textContent = g.name; $('#sn').classList.toggle('longGiftName', g.name.length >= 13); $('#sc').textContent = pick ? 'Surprise' : `Made for ${gift.name}`; $('#sl').textContent = g.line; $('#ss').innerHTML = bars(g.build); $('#sd').innerHTML = gift.tops.map((_, i) => `<i class="${i === pick ? 'o' : ''}"></i>`).join(''); const e = $('#sn'); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); show('start'); }
function giftTake() { const g = gift.tops[pick]; me.build = g.build; me.top = g.name; me.name = me.account || gift.name; for (const s of S.SLOTS) if (!me.owned[s].includes(g.build[s])) me.owned[s].push(g.build[s]); me.started = true; me.gift = gift.id; gift = null; }

/* ---------- menu ---------- */
function home() {
  if (ON.live()) ON.leave();
  if (!me.started) return starter();
  $('#home').classList.toggle('hasCup', ON.hasCup());
  $('#gCup b').textContent = ON.hasCup() ? 'My cup' : 'Host cup';
  $('#garageOpen i').innerHTML = Garage.badge(me); mode = 'home'; setHall(false); setRigs(me.build); top0(); $('#mt').textContent = me.top; const nx = P.RIVALS.find(r => !me.riv[r.id]?.w); $('#mn').textContent = nx ? `Next: ${nx.name}` : 'All rivals beaten'; $('#mw').textContent = `${ownedN()} of 24 parts`; $('#mlk').textContent = `${L.state(me).own.length} of ${L.ITEMS.length} looks`; $('#ml').textContent = `${me.w} won, ${me.l} lost`; $('#gFriend span').textContent = ON.hint();
  show('home'); audio.crowd(.07); dress.board(); audio.music('menu'); audio.spin(0, 0); audio.spin(1, 0); ON.homeHook(); }
click('.back', home); click('#gCpu', rivals); click('#gShop', () => shop()); click('#gLook', () => LK.open()); click('#gBoard', board); click('#gSet', settings); click('#gFriend', () => ON.open()); click('#gCup', () => ON.host());

/* ---------- rivals ---------- */
const profiles = {
  mara: ['Salvage diver', 'Mara pulled Breakwater from a wreck under the reef. She lets the current do the work. Hit early or she will wait you out.'],
  kade: ['Sky courier', 'Kade races cargo drones between the towers. His fastest delivery took nine seconds. He wants this fight over in eight.'],
  rook: ['Ice pilot', 'Rook spent a winter drifting on a broken icebreaker. He machined Barometer from its last working gauge. Every turn counts.'],
  vex: ['Pit engineer', 'Vex built her first ring from a turbine blade. She rebuilds Riptide after every loss. Nobody has seen the same setup twice.'],
  warden: ['Platform chief', 'The Warden kept Platform 7 running through the blackout. Every challenger since has left a dent in Black Harbor. None has taken the helmet off.']
};
const face = r => `<i class="face" style="--face:${P.RIVALS.indexOf(r)*25}%" aria-hidden="true"></i>`;
const owner = id => P.RIVALS.find(r => homeOf(r) === id);
const unlocked = id => id === 'platform' || !!me.riv[owner(id)?.id]?.w;
const venue = () => Object.hasOwn(ARENAS, me.arena) && unlocked(me.arena) ? me.arena : '';
function rivals() {
  practice = false;
  mode = 'panel';
  $('#venue').innerHTML = `Arena <b>${ARENAS[venue()]?.name || 'Rival home'}</b> Change &rsaquo;`;
  $('#rl').innerHTML = P.RIVALS.map((r, i) => {
    const open = !i || me.riv[P.RIVALS[i-1].id]?.w, v = me.riv[r.id] || {w:0,l:0};
    return `<button data-r="${i}" ${open ? '' : 'disabled'}>${face(r)}<span><b>${r.name}</b>${open ? r.line : 'Beat ' + P.RIVALS[i-1].name + ' first'}<i class="ar">${profiles[r.id][0]} &middot; ${ARENAS[venue() || homeOf(r)].name}</i></span><em>${v.w+v.l ? v.w+' - '+v.l : open ? 'New' : 'Locked'}</em></button>`;
  }).join('');
  show('rivals'); click('#rl button', b => start(P.RIVALS[+b.dataset.r]));
}
let challengePull = null, cancelPull = null, replayDone = null, cupReturn = null;
function challengeAim(submit, cancel) {
  challengePull = submit; cancelPull = cancel;
  practiceLaunch();
  $('#rv').textContent = 'Hidden';
  $('#clk').textContent = '1';
  $('#practiceQuit').textContent = 'Cancel';
}
function watchChallenge({ fight, seat, names, round: number, before }, done) {
  const other = 1 - seat, a = fight.entries[seat], b = fight.entries[other];
  replayDone = done;
  foe = { id: 'exhibition', name: names[other], build: b.type };
  practice = false;
  pts = before || [0, 0]; round = number || 1; tune = [{}, {}];
  AR.use(fight.bowl); setHall(false); setRigs(a.type, b.type);
  compileRigs();
  $('#yn').textContent = names[seat]; $('#rv').textContent = names[other];
  aimUp();
  $('#big').classList.remove('go2');
  netFight({ ...fight, seat }, a.launch);
}
function stopWatching() {
  replayDone = null; F = null; rep = null;
  fin.clearCaption(); rip.off(); pop.visible = false;
  audio.spin(0, 0); audio.spin(1, 0); audio.music('menu'); audio.crowd(.07);
  setRigs(me.build); mode = 'panel'; show('friends');
}
function cupPractice(back) {
  cupReturn = back;
  $('#practiceExit').textContent = 'Back to cup';
  practiceLaunch();
}
function finishPractice() {
  if (!cupReturn) return rivals();
  const back = cupReturn; cupReturn = null; practice = false;
  $('#practiceExit').textContent = 'Back to rivals';
  stopWatching(); back();
}
function practiceLaunch() {
  practice = true; foe = P.RIVALS[0]; round = 1; pts = [0, 0]; AR.use('platform'); setHall(false); setRigs(me.build, foe.build);
  $('#yn').textContent = me.name; $('#rv').textContent = 'Practice'; $('#clk').textContent = 'TRY';
  aimUp();
}
click('#practice', practiceLaunch);

// One-round exhibitions have their own scoreboard and camera. Build the four
// lightweight rigs before the pull, so the launch never has to build geometry.
let squad = null;
function clearFour() {
  setRigs(); squad = null; F = null; setRigs(me.build);
  audio.spin(0, 0); audio.spin(1, 0); audio.music('menu'); audio.crowd(0); rivals();
}
function four(team) {
  const people = [me, P.RIVALS[1], P.RIVALS[0], P.RIVALS[2]];
  const builds = people.map(p => p.build);
  AR.use('platform'); setHall(false); setRigs();
  squad = { team, people, builds, bars: [] };
  const host = $('#fourBars'); host.replaceChildren();
  const colors = ['#fcf21b', '#ff7040', team ? '#fcf21b' : '#45f6ec', team ? '#ff7040' : '#d7b4ff'];
  builds.forEach((build, i) => {
    const r = new Rig(build, scene, null, true);
    r.key = 'four'; rigs.push(r);
    // Keep a solid silhouette for each detachable part. Tiny trim under the
    // disc cannot be seen from this high camera and costs extra shadow passes.
    const bottom = { punt: ['rubber', 'bolt'], hoogtestuk: ['cap'], schijf: ['disc'] };
    for (const [slot, group] of Object.entries(r.top.userData.parts)) {
      for (const mesh of group.children) {
        if (bottom[slot]) mesh.visible = bottom[slot].includes(mesh.userData.k);
        if (slot !== 'slagring') mesh.castShadow = false;
      }
    }
    const line = document.createElement('div'), bar = document.createElement('i');
    line.textContent = i === 0 ? 'You' : people[i].name;
    line.style.setProperty('--ink', colors[i]); line.append(bar); host.append(line); squad.bars.push(bar);
    for (const mesh of r.top.userData.parts.kern.children) if (mesh.userData.k === 'glow' || mesh.userData.k === 'gem') {
      mesh.material.color.set(colors[i]); mesh.material.emissive?.set(colors[i]);
    }
  });
  practice = true; round = 1; pts = [0, 0]; foe = people[1];
  compileRigs(); aimUp();
  $('#yn').textContent = team ? 'You + Mara' : 'You';
  $('#rv').textContent = team ? 'Kade + Rook' : '3 rivals';
  $('#clk').textContent = team ? '2v2' : 'FFA';
  $('#practiceQuit').textContent = 'Cancel';
  $('#fourResult').hidden = true;
}
click('#soloFour', () => four(false)); click('#teamFour', () => four(true));
click('#fourAgain', () => four(squad.team)); click('#fourExit', clearFour);
function launchFour(mine) {
  const sd = crypto.getRandomValues(new Int32Array(1))[0], rand = S.mulberry(sd ^ 77);
  F = S.createFight(squad.builds.map((type, i) => ({ type, team: squad.team ? i % 2 : i,
    launch: i ? S.cpuLaunch(rand, .55) : mine })), sd, 'platform');
  mode = 'four'; practice = false; acc = evi = endT = slow = stop = 0; ts = 1; squad.finishCalled = false;
  rip.off(); cut = true; show('four'); audio.music('battle'); audio.play('rip', 1); vib(24);
}
function tickFour(g, dt) {
  acc += g;
  while (acc >= S.DT && !F.over) { S.step(F); acc -= S.DT; }
  while (evi < F.events.length) {
    const e = F.events[evi++];
    if (e.k !== 'hit' && e.k !== 'burst' && e.k !== 'ringout' && e.k !== 'spinout') continue;
    const power = e.k === 'hit' ? cl(e.p * 6) : 1;
    sparks.userData.emit(e.x, K.BOWL(Math.hypot(e.x,e.z)), e.z, 8 + Math.floor(power * 20));
    audio.hit(power, cl(e.x / 6, -.7, .7)); shake = Math.max(shake, .16 * power);
    const heavy = e.k === 'hit' && ((e.crit && e.p > .9) || e.dash || e.p > 2.2);
    if (heavy) audio.react();
    if (power > .7) { dress.cheer(.8); vib(14); }
  }
  if (F.over && !squad.finishCalled && ['burst', 'ringout', 'spinout'].includes(F.cause)) { squad.finishCalled = true; audio.finishCall(F.cause); }
  F.tops.forEach((t, i) => {
    t.T = F.t; const rig = rigs[i]; rig.fight(t, g, clock);
    rig.aura.visible = rig.blur.visible = rig.trail.m.visible = false;
    squad.bars[i].style.transform = 'scaleX(' + (t.alive ? cl(t.spin) : 0) + ')';
    if (i < 2) audio.spin(i, t.alive && !F.over ? t.spin : 0, t.x);
  });
  if (!F.over) return;
  endT += dt;
  if (endT > 1.1 && $('#fourResult').hidden) {
    $('#fourResult h2').textContent = squad.team ? (F.winner === 0 ? 'Your team wins' : 'Rivals win') :
      F.winner === 0 ? 'You win' : squad.people[F.winner].name + ' wins';
    $('#fourResult').hidden = false; audio.play(F.winner === 0 ? 'win' : 'lose', .8);
    audio.spin(0, 0); audio.spin(1, 0);
  }
}
let previewId, beforePreview, returnFromArena;
function previewArena(id) {
  previewId = id;
  const site = id || homeOf(P.RIVALS.find(r => !me.riv[r.id]?.w) || P.RIVALS[0]);
  AR.use(site);
  $('#vName').textContent = ARENAS[site].name;
  $('#vLine').textContent = (id ? '' : owner(site).name + ' at home. ') + ARENAS[site].line;
  $('#vList').innerHTML = (returnFromArena === rivals ? ['', ...Object.keys(ARENAS)] : Object.keys(ARENAS)).map(k =>
    `<button data-id="${k}" aria-pressed="${id === k}">${ARENAS[k]?.name || 'Rival home'}<small>${!k ? 'Auto' : unlocked(k) ? 'Open' : 'Beat '+owner(k).name}</small></button>`).join('');
  click('#vList button', b => previewArena(b.dataset.id));
  const ok = !id || unlocked(id);
  $('#vUse').disabled = !ok;
  $('#vUse').textContent = ok ? (id ? 'Use ' + ARENAS[id].name : 'Follow each rival') : 'Beat ' + owner(id).name + ' to unlock';
}
function pickArena(done) { returnFromArena = done; beforePreview = AR.id; mode = 'venue'; show('venues'); previewArena(venue() || (done === rivals ? '' : 'platform')); }
click('#venue', () => pickArena(rivals));
click('#vCancel', () => { AR.use(beforePreview); returnFromArena === rivals ? rivals() : ON.open(); });
click('#vUse', () => { me.arena = previewId; store(); if (returnFromArena !== rivals) { mode = 'panel'; show('friends'); } returnFromArena(previewId); });
function start(r) {
  practice = false;
  if (r.id !== 'live' && !Maintenance.canLaunch(me).ok) {
    $('#garageOpen').click();
    $('#serviceAlert').hidden = false;
    $('#serviceAlert').scrollIntoView({ block: 'center' });
    $('#useSpare').onclick = () => {
      const { broken, fallback } = Maintenance.canLaunch(me);
      for (const slot of broken) me.build[slot] = fallback[slot];
      store(); start(r);
    };
    return;
  }
  Garage.begin(); Highlights.begin(); $('#eRe').textContent = ON.inCup() ? 'Back to bracket' : 'Rematch'; AR.use(r.chapter ? r.arena : r.id === 'live' ? r.arena || 'platform' : venue() || homeOf(r));
  const i = r.boss ? r.chapter - 1 : P.RIVALS.indexOf(r);
  $('#vFace').hidden = i < 0;
  $('#vFace').style.setProperty('--face', i*25 + '%');
  foe = r; pts = [0, 0]; round = 1; tune = [{ ...S.NEUTRAL }, { ...S.NEUTRAL }]; prev = { ...S.NEUTRAL }; log = null; setHall(false); setRigs(me.build, r.build);
  compileRigs(); versus(); }
function compileRigs() {
  // New combinations can bring their own transparent front/back passes.
  // Compile after both rigs exist, with the live arena lights and framebuffer.
  ren.setRenderTarget(bloomOn ? comp.readBuffer : null);
  try { ren.compile(scene, cam); } finally { ren.setRenderTarget(null); }
}
function versus() { mode = 'vs'; vsT = 0; F = null; rigs.forEach(r => r.reset()); $('#va').textContent = me.top; $('#vb').textContent = foe.top; $('#vc').innerHTML = esc(me.name) + (title() ? `<small>${esc(title())}</small>` : ''); tint(null); $('#vd').textContent = foe.title ? foe.name + ' / ' + foe.title : foe.name; $('#rv').textContent = foe.name; $('#yn').textContent = me.name; show('vs'); audio.music('battle'); audio.crowd(.32); dress.board(me.name, foe.name, 0, 0); dress.cheer(1.1); audio.play('cheer', .6); audio.play('big1', .7); audio.announce('ready'); flash = .7; }

/* ---------- scouting and tuning ---------- */
function tuneUI() { const c = P.scout(me.build, foe.build), best = muRes && muRes.slice().sort((x, y) => y.match - x.match || y.win - x.win)[0], adv = best ? (best.k ? { k: best.k, v: best.v, why: `measured best, ${Math.round(best.win * 100)}% of rounds against ${foe.name}.` } : { k: '', v: 0, why: '' }) : c.pick; $('#tune').innerHTML = P.TUNE.map(({ k, n, o, t }) => `<div class="tr"><b>${n}</b><div>${o.map((x, i) => `<button data-k="${k}" data-v="${i - 1}" aria-pressed="${tune[0][k] === i - 1}">${x}${adv.k === k && adv.v === i - 1 ? '<small>Scout pick</small>' : ''}</button>`).join('')}</div>${tune[0][k] ? `<p>${t[tune[0][k] + 1]}</p>` : ''}</div>`).join(''); $('#adv').textContent = muRes && adv.k ? 'Scout pick is marked below.' : !adv.k ? 'Scout pick: keep it as it is. No single change measures better.' : `${muRes ? 'Scout pick' : 'Hunch'}: ${P.TUNE.find(t => t.k === adv.k).n} ${P.TUNE.find(t => t.k === adv.k).o[adv.v + 1].toLowerCase()}, ${adv.why.charAt(0).toLowerCase() + adv.why.slice(1)}`; if (muRes) matchCard(); click('#tune button', b => { tune[0] = { ...prev, [b.dataset.k]: +b.dataset.v }; tuneUI(); }); }
// The matchup card: the style rule in one line, then measured odds and the single change that helps most.
let muRes = null, muKey = '';
function matchCard() { const m = P.matchup(me.build, foe.build), r = muRes, baseOdds = r?.find(o => !o.k), cur = r?.find(o => o.k && tune[0][o.k] === o.v) || baseOdds, best = r && r.slice().sort((x, y) => y.match - x.match || y.win - x.win)[0], pct = v => Math.round(v * 100) + '%';
  const lv = !cur ? '' : cur.match < .35 ? 'bad' : cur.match > .65 ? 'good' : '', big = cur && Object.entries(cur.lost).sort((x, y) => y[1] - x[1])[0], lossW = { burst: 'bursts (2 points)', ringout: 'ring outs (2 points)', spinout: 'running out of spin' };
  const el = $('#match'); el.className = lv;
  const tag = cur ? `${pct(cur.match)} estimated match chance` : 'Matchup';
  const base = me.pwAvg == null ? 'Sample launch' : 'Your usual power';
  el.innerHTML = `<span class="tag">${tag}</span><b>${m.head}</b><p>${m.why}</p>` +
    (cur ? `<p class="n">${base} · ${pct(cur.win)} of rounds won in simulation.${cur.win < .6 && big ? ` Most losses: ${lossW[big[0]]}.` : ''}</p>` : '<p class="n">Measuring your odds…</p>') +
    (lv === 'bad' && m.counter ? `<p class="how">In the workshop: ${m.counter}</p>` : '');
  scoutPick(best, cur, baseOdds); }
// The comparison uses the same score, launches and seeds for both settings.
function scoutPick(best, cur, baseOdds) {
  if (!best?.k || best.match <= baseOdds.match + .03) return;
  const setting = P.TUNE.find(t => t.k === best.k);
  const label = setting.n + ' · ' + setting.o[best.v + 1];
  const button = document.createElement('button');
  button.className = 'alt';
  button.id = 'applyScout';
  const active = best === cur;
  const target = active ? baseOdds : best;
  button.textContent = (active ? 'Undo' : 'Try') + ' ' + label + ' · ' +
    Math.round(cur.match * 100) + '% → ' + Math.round(target.match * 100) + '%';
  if (active) $('#adv').textContent = setting.t[best.v + 1];
  button.setAttribute('aria-pressed', String(active));
  button.onclick = () => {
    tune[0] = tune[0][best.k] === best.v ? { ...prev } : { ...prev, [best.k]: best.v };
    tuneUI();
  };
  $('#match').append(button);
}
function scoutRun() { const q = { parts: ON.live() ? undefined : me.maintenance?.parts, me: me.build, foe: foe.build, prev: { ...prev }, ftune: ON.live() ? S.NEUTRAL : tune[1], skill: foe.skill, bowl: AR.bowl, power: me.pwAvg ?? .8, straight: .85, pts: [...pts] }, k = JSON.stringify(q); if (k === muKey && muRes) return; muKey = k; muRes = null; matchCard();
  const done = r => { if (muKey !== k) return; muRes = r; if (mode !== 'brief') return; tuneUI(); }; try { if (!bench) { bench = new Worker('bench.js', { type: 'module' }); bench.w = {}; bench.onmessage = e => { bench.w[e.data.id]?.(e.data.r); delete bench.w[e.data.id]; }; bench.onerror = () => { bench.bad = true; }; } if (bench.bad) throw 0; const id = ++benchId; bench.w[id] = done; bench.postMessage({ id, scout: q }); } catch { import('./bench.js').then(m => done(m.options({ ...q, n: 16 }))); } }
function brief() { mode = 'brief';
  const profile = foe.chapter ? [foe.lesson, foe.line] : profiles[foe.id];
  $('#bio').innerHTML = profile && round === 1 ? `${foe.chapter ? '' : face(foe)}<div><b>${profile[0]} &middot; ${foe.top}</b>${profile[1]}</div>` : '';
  const c = P.scout(me.build, foe.build); scoutRun(); $('#bh').textContent = round === 1 ? `Scouting ${foe.name}` : $('#bh').textContent; if (round === 1) { $('#roundScore').textContent = ''; $('#obs').textContent = ''; $('#did').replaceChildren(); }
  $('#cmp').innerHTML = `<b>${esc(me.name)}</b><span></span><b>${esc(foe.name)}</b>` + P.STAT.map(([n]) => { const a = c.a[n], b = c.b[n]; return `<i class="l"><u style="width:${a}%" class="${a >= b ? 'o' : ''}"></u></i><span>${n}</span><i><u style="width:${b}%" class="${b > a ? 'o' : ''}"></u></i>`; }).join('');
  $('#prts').innerHTML = S.SLOTS.map(s => `<figure><img src="img/${s}-${foe.build[s]}.webp" alt=""><figcaption>${P.PART[s][foe.build[s]].n}</figcaption></figure>`).join(''); $('#exp').textContent = c.expect; tuneUI(); $('#bgo').textContent = round === 1 ? 'To the launch' : `Launch round ${round}`; $('#brief .p').scrollTop = 0; show('brief'); }
click('#bgo', () => { prev = { ...tune[0] }; aimUp(); });

/* ---------- launch ---------- */
function drawPts() {
  for (let i = 0; i < pts.length; i++) {
    const score = $('#p' + i);
    score.textContent = pts[i];
    score.setAttribute('aria-label', `${pts[i]} points`);
  }
}
let launchAnnounced = false;
const announceLaunch = () => {
  if (launchAnnounced) return;
  launchAnnounced = true;
  audio.announce('launch');
};
function aimUp() { pull = 0; gunT = 9; launchAnnounced = false; if (!practice) bigText('Round ' + round, round > 1 ? `${pts[0]} to ${pts[1]}` : 'First to 3'); mode = 'aim'; F = null; rigs.forEach(r => r.reset()); drawPts(); hudV[0].length = hudV[1].length = 0; $('#f0').textContent = $('#f1').textContent = ''; pop.visible = false; [0, 1].forEach(i => { $('#s' + i).style.transform = 'scaleX(1)'; $('#g' + i).style.transform = 'scaleX(1)'; $('#c' + i).style.transform = 'scaleX(0)'; }); $('#clk').textContent = practice ? 'TRY' : 'R' + round; $('#rt').textContent = practice || (me.rips || 0) < 3 ? 'Flick straight down' : 'Flick down'; $('#practiceQuit').hidden = !practice; $('#practiceQuit').textContent = 'Exit practice'; $('#knob').style.transform = ''; aimTxt(); show('hud', 'aim'); $('#rot').style.opacity = !practice && innerHeight > innerWidth && round === 1 ? 1 : 0; rip.aim(practice || (me.rips || 0) < 3); if (!practice && !squad && !challengePull && pts[0] === 2 && pts[1] === 2) audio.announce('final'); }
const aimTxt = () => { $('#tx').textContent = aim.tilt < .3 ? 'Flat: wide orbit, more stamina' : aim.tilt < .65 ? 'Angled: early contact' : 'Steep: straight for the middle'; $('#px').textContent = Math.abs(aim.pos) < .2 ? 'Opposite your rival' : aim.pos < 0 ? 'From the left' : 'From the right'; };
$('#pos').oninput = e => { aim.pos = e.target.value / 100; aimTxt(); }; $('#tilt').oninput = e => { aim.tilt = e.target.value / 100; aimTxt(); };
{ const pad = $('#rip'), kn = $('#knob'); let s = null; const end = () => { if (!s) return; const q = s; s = null; const d = q.y - q.y0, dt = Math.max(30, q.t - q.t0); if (d < 45) { pull = 0; kn.style.transform = ''; $('#rt').textContent = 'Pull all the way down'; return; } announceLaunch(); const l = rip.result(); if (!practice && l.power > .8 && l.straight > .7) { me.rips = (me.rips || 0) + 1; store(); } launch(l); };
  pad.onpointerdown = e => { if (mode !== 'aim' || e.isPrimary === false) return; audio.init(); try { pad.setPointerCapture?.(e.pointerId); } catch { } s = { id: e.pointerId, x0: e.clientX, y0: e.clientY, y: e.clientY, t0: e.timeStamp, t: e.timeStamp, dev: 0 }; }; pad.onpointermove = e => { if (!s || s.id !== e.pointerId || mode !== 'aim') return; const d = e.clientY - s.y0; if (d >= 45) announceLaunch(); if (d < 6) { s.t0 = e.timeStamp; s.x0 = e.clientX; } s.y = Math.max(s.y, e.clientY); s.t = e.timeStamp; s.dev = Math.max(s.dev, Math.abs(e.clientX - s.x0)); pull = cl(d / (pad.clientHeight - 94)); kn.style.transform = `translate(${cl(e.clientX - s.x0, -50, 50)}px,${cl(d, 0, pad.clientHeight - 94)}px)`; if (d > pad.clientHeight - 60) end(); }; pad.onpointerup = e => { if (s?.id === e.pointerId && mode === 'aim') end(); };
  pad.onpointercancel = pad.onlostpointercapture = e => {
    if (s?.id !== e.pointerId) return;
    s = null; pull = 0; kn.style.transform = '';
    if (mode === 'aim') $('#rt').textContent = 'Flick again';
  };
  pad.onkeydown = e => { if (mode === 'aim' && (e.key === 'Enter' || e.key === ' ')) { announceLaunch(); launch({ power: .8, straight: .8 }); } }; }
// a clean slow-motion replay of the deciding hit
let hist = [], rep = null; const snap = s => ({ x: s.x, z: s.z, vx: s.vx, vz: s.vz, spin: s.spin, wob: s.wob, hp: s.hp, dash: s.dash, alive: s.alive, out: s.out, i: s.i });
const viewOf = s => { const o = Object.create(s); o.x = s.rx ?? s.x; o.z = s.rz ?? s.z; return o; };
function replay() { if (F.cause !== 'burst') { rep = null; return fin.replay(); } fin.clearCaption(); const L = F.tops.find(t => !t.alive), W2 = F.tops.find(t => t !== L), T0 = F.t; mode = 'replay'; rep = { t: T0 - .95, end: T0 + 1.0, T0, ev: F.events.findIndex(e => e.t > T0 - .95), L, W2, a: Math.atan2(L.z, L.x) + (L.out === 'ringout' ? 2.5 : 1.35) }; if (rep.ev < 0) rep.ev = F.events.length; rigs.forEach(r => r.reset()); pop.visible = false; cut = true; show('rep'); audio.spin(0, .2); audio.spin(1, 0); }
function stepReplay(dt) { if (!rep) return fin.step(dt); const p = rep.t; rep.t += dt * (rep.t > rep.T0 - .12 && rep.t < rep.T0 + .35 ? .2 : .5); const g = rep.t - p; let h = hist.at(-1), h0 = h, q = 0; for (let i = 1; i < hist.length; i++) if (hist[i].t >= rep.t) { h = hist[i]; h0 = hist[i - 1]; q = cl((rep.t - h0.t) / (h.t - h0.t || 1)); break; } rigs.forEach((r, i) => { const a = h0.s[i], b = h.s[i], o = { ...b, x: lerp(a.x, b.x, q), z: lerp(a.z, b.z, q), T: 9 }; if (rep.t >= rep.T0) o.alive = F.tops[i].alive; else o.alive = true; o.out = F.tops[i].out; r.fight(o, g, clock); });
  while (rep.ev < F.events.length && F.events[rep.ev].t <= rep.t) { const e = F.events[rep.ev++], y = K.BOWL(Math.hypot(e.x, e.z)); if (e.k === 'hit') { const k = Math.atan2(e.nz, e.nx); impact(e, y, .85); sparks.userData.emit(e.x, y + .2, e.z, 26, k + 1.57); sparks.userData.emit(e.x, y + .2, e.z, 18, k - 1.57); hitL.position.set(e.x, y + .5, e.z); hitI = 60; audio.play('hit2', .8, .5); } else if (e.k === 'burst' || e.k === 'ringout') { impact(e, y, 1.5); sparks.userData.emit(e.x, y + .3, e.z, 70); hitI = 110; hitL.position.set(e.x, y + .6, e.z); shake = .2; audio.play('big0', 1, .6); dress.cheer(1.2); } }
  sparks.userData.tick(g * 1.2); const l = h.s[rep.L.i], a = rep.a + (rep.t - rep.T0) * .35, D = cam.aspect < 1 ? 6.4 : 4.6; wp.set(l.x + Math.cos(a) * D, K.BOWL(Math.hypot(l.x, l.z)) + 1.0, l.z + Math.sin(a) * D); wt.set(l.x * .92, K.BOWL(Math.hypot(l.x, l.z)) + .15, l.z * .92); if (rep.t > rep.end) finish(); }
$('#rep').onclick = () => mode === 'replay' && finish();
// spin out and ring out replays, and the edge catch teeter, live in finish.js
const fin = makeFinish({ K, impact, cam, wp, wt, sparks, hitL, audio, dress, ringAt, scratch, finish, show, pop, feed: (i, t) => feed(i, t), names: () => [replayDone ? $('#yn').textContent : me.name, foe.name], get F() { return F; }, get hist() { return hist; }, get rigs() { return rigs; }, get clock() { return clock; }, set mode(v) { mode = v; }, fx: { set slow(v) { slow = v; }, set zoom(v) { zoom = v; }, set hitI(v) { hitI = v; }, set shake(v) { shake = v; }, set flash(v) { flash = v; }, set cut(v) { cut = v; } } });
function practiceReport(l) {
  const power = Math.round(l.power * 100), straight = Math.round(l.straight * 100);
  const { grade, tip } = rip.feedback(l);
  $('#practiceGrade').textContent = grade; $('#practiceStats').textContent = `Power ${power}% · Straight ${straight}%`; $('#practiceTip').textContent = tip;
  pull = 0; gunT = 9; mode = 'aim'; show('practiceResult');
}
function launch(l) { const mine = { ...l, pos: aim.pos, tilt: aim.tilt }; if (squad) return launchFour(mine); if (challengePull) {
    const send = challengePull;
    challengePull = cancelPull = null; practice = false;
    return send(mine);
  }
  if (practice) return practiceReport(l); if (ON.live()) { mode = 'wait'; pull = 1; gunT = 9; audio.play('rip', .7); vib(20); show('hud'); return ON.rip(mine, round, tune[0]); } hist = []; seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0; const R = S.mulberry(seed ^ 77), rivalLaunch = S.cpuLaunch(R, foe.skill); F = S.createFight([{ ...Maintenance.prepare(me), tune: tune[0], launch: mine }, { type: foe.build, tune: tune[1], launch: rivalLaunch }], seed, AR.bowl); F.launch = mine; F.rivalLaunch = rivalLaunch; go(l); }
click('#practiceRetry', () => aimUp()); click('#practiceExit', finishPractice); click('#practiceQuit', () => {
  if (squad) return clearFour();
  if (!cancelPull) return finishPractice();
  const cancel = cancelPull;
  challengePull = cancelPull = null; practice = false; mode = 'panel'; show('friends'); cancel();
});
// a live round: the server sent seed, both launches and the whole track. Your top is always index 0 here.
function netFight(m, mine) { if (m.before) { pts = [...m.before]; drawPts(); } hist = []; seed = m.seed; const a = m.entries[m.seat], b = m.entries[1 - m.seat]; tune[1] = { ...b.tune }; F = S.createFight([{ type: a.type || me.build, tune: a.tune, launch: mine }, { type: foe.build, tune: b.tune, launch: b.launch }], m.seed, AR.bowl); F.net = { m, flip: m.seat === 1, ev: 0 }; F.launch = mine; F.rivalLaunch = b.launch; netStep(F, 0); go(mine); }
// play the server's track: interpolate the frames, add its events on time, end with its final state. Seat 1 sees the bowl turned half a circle.
const FLIPK = new Set(['x', 'z', 'vx', 'vz']), flipEv = e => { const o = { ...e }; for (const k of ['x', 'z', 'nx', 'nz', 'vx', 'vz']) if (typeof o[k] === 'number') o[k] = -o[k]; for (const k of ['i', 'by']) if (o[k] === 0 || o[k] === 1) o[k] = 1 - o[k]; return o; };
function netStep(F, g) { const N = F.net, m = N.m, T = Math.min(F.t + g, m.dur), tr = m.track, D = m.DYN.length, Wd = D + m.FLAG.length, k = T / m.dt, i0 = Math.min(Math.floor(k), tr.length - 1), i1 = Math.min(i0 + 1, tr.length - 1), q = cl(k - Math.floor(k)); F.t = T;
  F.tops.forEach((s, j) => { const o = (N.flip ? 1 - j : j) * Wd, a = tr[i0], b = tr[i1]; m.DYN.forEach((key, d) => { let v = key === 'pulses' ? a[o + d] : a[o + d] + (b[o + d] - a[o + d]) * q; if (N.flip && FLIPK.has(key)) v = -v; s[key] = v; }); m.FLAG.forEach((key, d) => { s[key] = !!a[o + D + d]; }); s.px = s.rx = s.x; s.pz = s.rz = s.z; });
  while (N.ev < m.events.length && m.events[N.ev].t <= T) F.events.push(N.flip ? flipEv(m.events[N.ev++]) : m.events[N.ev++]);
  if (hist.length > 420) hist.shift(); hist.push({ t: F.t, s: F.tops.map(snap) });
  if (T >= m.dur) { F.tops.forEach((s, j) => { const e = m.end[N.flip ? 1 - j : j]; for (const key in e) if (key !== 'i' && key !== 'team') s[key] = N.flip && FLIPK.has(key) ? -e[key] : e[key]; s.px = s.rx = s.x; s.pz = s.rz = s.z; }); F.winner = m.winner === null ? null : N.flip ? 1 - m.winner : m.winner; F.cause = m.cause; F.over = true; } }
function go(l) {
  if (!replayDone && ON.cupFinal() && pts[0] === 2 && pts[1] === 2) {
    dress.cheer(1.6); audio.crowd(.7); audio.play('cheer', .9);
  }
  if (!replayDone) me.pwAvg = (me.pwAvg ?? .8) * .7 + l.power * .3; mode = 'fight'; gunT = 0; pull = 1; shake = .22; fovK = 1; acc = evi = 0; ts = 1; stop = slow = endT = 0; zoom = .8; finishCalled = false; $('#ko').classList.remove('in'); log = { hits: [0, 0], big: [0, 0] }; $('#rt').textContent = ''; show('hud'); audio.play('rip', 1); vib(30); slow = rip.go(F, l); $('#rot').style.opacity = 0; }

/* ---------- fight events ---------- */
// scratches the hits leave on the bowl, recycled so they never pile up
const SC = 70, scr = add3(new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#e9fbf7', transparent: true, opacity: .32, depthWrite: false }), SC)), scO = new T.Object3D(); let scI = 0; for (let i = 0; i < SC; i++) scr.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0));
function scratch(x, z, a, p) { for (let i = 0; i < 2; i++) { const X = x + (Math.random() - .5) * .7, Z = z + (Math.random() - .5) * .7, r = Math.hypot(X, Z); scO.position.set(X, K.BOWL(r) - .962, Z); scO.rotation.set(0, -a + 1.57 + (Math.random() - .5) * .7, 0); scO.scale.set(.3 + p * .7 * Math.random(), 1, .012 + Math.random() * .018); scO.updateMatrix(); scr.setMatrixAt(scI++ % SC, scO.matrix); } scr.instanceMatrix.needsUpdate = true; }
const feed = (i, t) => { const e = $('#f' + i), a = e.classList.contains('go3'); e.textContent = t; e.classList.toggle('go3', !a); e.classList.toggle('go4', a); };
const cheerWin = i => { dress.cheer(1.25); audio.play('cheer', i === 1 ? 1 : .7); };
let lastBig = -9, finishCalled = false; const big = ['POW!', 'BANG!', 'CRACK!', 'CLANG!'];
function onEvent(e) { const y = K.BOWL(Math.hypot(e.x, e.z)), pan = cl(e.x / 6, -.7, .7);
  if (e.k === 'hit') { const p = cl(e.p / 1.5, .1, 1.6), a = Math.atan2(e.nz, e.nx), B = (e.crit && e.p > .9) || e.dash || e.p > 2.2; if (!reduce) for (let i=0; i<2; i++) {
      const rig = rigs[i];
      rig.knx = e.nx; rig.knz = e.nz;
      rig.kick = (i ? 1 : -1) * (e.by === i ? .11 : .24) * p;
      rig.recoil = .32;
    }
    log.hits[e.by]++; if (B) log.big[e.by]++; sparks.userData.emit(e.x, y + .2, e.z, 8 + p * 22 | 0, a + Math.PI / 2); sparks.userData.emit(e.x, y + .2, e.z, 4 + p * 12 | 0, a - Math.PI / 2); shake = Math.max(shake, p * .11); hitL.position.set(e.x, y + .5, e.z); hitI = Math.max(hitI, 14 + 46 * p); ringAt(e.x, y - .5, e.z, 1 + p * 1.5); dress.pulse(e.x, e.z, p); scratch(e.x, e.z, a, p);
    if (B) { impact(e, y, .7 + p * .35); audio.big(pan); if (mode === 'fight') audio.react(); say(big[Math.random() * 4 | 0], e.x, y + 1.7, e.z, .85 + p * .3); if (clock - lastBig > 1.6) { lastBig = clock; slow = .16; lines = .7; zoom = .88; fovK = .6; dress.cheer(.75); audio.play('ooh', .5, .95 + Math.random() * .1); } shake = .26; ringAt(e.x, y + .3, e.z, 2.6); vib(25); } else audio.hit(p, pan); }
  else if (e.k === 'discharge') { rigs[e.i].boost = 1.6; feed(e.i, P.PART.kern[F.tops[e.i].b.kern].n + ' unleashed'); dress.cheer(.8); slow = .22; flash = .55; lines = 1; fovK = 1; audio.play('thunder'); strike([e.x + 2, 12, e.z - 2], [e.x, y + .5, e.z], .1); ringAt(e.x, y - .4, e.z, 3.4); }
  else if (e.k === 'lunge') rigs[e.i].boost = Math.max(rigs[e.i].boost, .55);
  else if (e.k === 'edge') fin.edge(e);
  else if (e.k === 'shock') { rigs[e.i].boost = 1.5; feed(e.i, 'Crossfire shockwave'); ringAt(e.x, y - .4, e.z, 3.6); ringAt(e.x, y, e.z, 3); flash = .5; shake = .3; dress.cheer(.8); audio.big(pan); }
  else if (e.k === 'trait') feed(e.i, e.s === 'frame' ? 'Bulkhead took the blow' : 'Buoy Spacer held the rim');
  else if (e.k === 'pulse') { feed(e.i, P.PART.kern[F.tops[e.i].b.kern].n); rigs[e.i].boost = .8; ringAt(e.x, y - .3, e.z, 2.2); }
  else if (e.k === 'surge') { rigs[e.i].boost = 1.2; flash = .8; feed(e.i, 'Lightning surge'); dress.cheer(.7); audio.play('thunder'); strike([e.x - 3, 13, e.z - 3], [e.x, y + .5, e.z], .12); hitL.position.set(e.x, y + 1, e.z); hitI = 90; }
  else if (e.k === 'save') { feed(e.i, 'Caught itself'); dress.cheer(.9); audio.play('ooh', .7); rigs[e.i].boost = 1; }
  else if (e.k === 'rim') { audio.hit(.12, pan); sparks.userData.emit(e.x, y + .1, e.z, 6); dress.pulse(e.x, e.z, .5); }
  else if (e.k === 'burst') { impact(e, y, 1.65); say('BURST!', e.x, y + 2.1, e.z, 1.35, '#ee4f1c', true); sparks.userData.emit(e.x, y + .3, e.z, 90); audio.play('burst'); audio.dip(.3, .9); cheerWin(e.i); flash = 1; slow = 1.1; shake = .5; lines = 1; zoom = .7; hitI = 120; hitL.position.set(e.x, y + .6, e.z); ringAt(e.x, y, e.z, 3.6); strike([e.x + 3, 13, e.z + 1], [e.x, y, e.z], .14); vib([40, 30, 80]); }
  else if (e.k === 'ringout') { impact(e, y, 1.25); say('RING OUT!', e.x * .7, y + 1.7, e.z * .7, 1.3, undefined, true); audio.big(pan); audio.play('thunder', .7); cheerWin(e.i); dress.pulse(e.x, e.z, 3); flash = 1; slow = 1; shake = .45; lines = 1; zoom = .85; vib([40, 30, 80]); }
  else if (e.k === 'spinout') { say('SPIN OUT!', e.x, y + 1.9, e.z, 1.2, '#a9e9e0', true); audio.hit(.8, pan); cheerWin(e.i); slow = .6; zoom = .8; } }
const lossWhy = { burst: 'A burst gives them 2 points. A tight clamp adds 16% burst guard.', ringout: 'A ring out gives them 2 points. Defense keeps you in the bowl; a loose clamp adds 5%.', spinout: 'Every hit and the floor cost spin. Outside weight or a round tip spins longer.' };
const causeTxt = { spinout: ['You out-spun them.', 'You ran out of spin first.'], ringout: ['Clean knockout over the rim.', 'You were knocked over the rim.'], burst: ['Their top came apart.', 'Your top burst open.'] };
function knockout() {
  rip.res?.classList.remove('on');
  const { x, y, z } = rigs[1].g.position;
  if (!reduce) {
    ringAt(x, y + .08, z, 2.8);
    sparks.userData.emit(x, y + .16, z, F.cause === 'spinout' ? 16 : 38);
    hitL.position.set(x, y + 1, z); hitI = 54;
  }
  audio.play('lock', .58, .85); vib(24);
  if (!me.set.words) return;
  const ko = $('#ko'), points = S.POINTS[F.cause];
  ko.firstElementChild.textContent = '+' + points;
  ko.lastElementChild.textContent = pts[0] + points >= 3 ? 'Match secured' : 'Round won';
  ko.classList.add('in');
}

// Track the actual tumbling top or the centre of its flying parts.
function knockoutCamera(port, dt) {
  const r = rigs[1], burst = r.dead === 'burst', out = r.dead === 'ringout';
  if (burst && r.frag?.length) {
    wt.set(0, 0, 0);
    for (const f of r.frag) wt.add(f.pv.position);
    wt.multiplyScalar(1 / r.frag.length);
  } else { wt.copy(r.g.position); wt.y += .35; }
  const angle = orbit + .38 * endT, d = (port ? 6.7 : 4.2) + (burst ? 1.5 : 0) + (out ? .75 : 0);
  wp.set(wt.x + Math.sin(angle) * d, wt.y + (out ? 2.8 : 1.65) + .65 * endT, wt.z + Math.cos(angle) * d);
  return 1 - Math.exp(-dt * (out ? 15 : 9));
}
function finish() {
  $('#big').classList.remove('go2');
  if (replayDone) {
    const done = replayDone; replayDone = null;
    audio.spin(0, 0); audio.spin(1, 0); audio.music('menu');
    done(); return;
  }
  dress.board(me.name, foe.name, Math.min(3, pts[0] + (F.winner === 0 ? S.POINTS[F.cause] : 0)), Math.min(3, pts[1] + (F.winner === 1 ? S.POINTS[F.cause] : 0))); $('#did').innerHTML = P.report(F.tops[0]).map(([s, a, n, t]) => `<li><img src="img/${s}-${a}.webp" alt=""><span><b>${n}</b>${t}</span></li>`).join(''); const w = F.winner, p = S.POINTS[F.cause], won = w === 0; pts[w] = Math.min(3, pts[w] + p); drawPts(); const L = F.launch, h = Math.round(F.tops[0].hp * 100), obs = [causeTxt[F.cause][won ? 0 : 1], `You won ${log.hits[0]} of ${log.hits[0] + log.hits[1]} clashes.`, `Your top has ${Math.max(0, h)}% of its hold left.`]; if (!won) obs.push(lossWhy[F.cause]); obs.push(`Pull power: ${Math.round(L.power * 100)}% vs ${Math.round(F.rivalLaunch.power * 100)}%.`); if (!won && L.straight < .55) obs.push('Your pull was crooked, so you started with a wobble.'); else if (!won && L.power < .6) obs.push('A faster pull gives you more spin at the start.');
  Garage.round(won, F.cause); Highlights.score(pts);
  audio.play(won ? 'win' : 'lose', .8); if (pts[w] < 3) { round++; if (ON.live()) ON.roundReady(); const rng = S.mulberry(seed ^ 907); if (!ON.live() && rng() < .3 + foe.skill * .6) { const k = P.TUNE[rng() * 3 | 0].k; tune[1] = { ...tune[1], [k]: (rng() * 3 | 0) - 1 }; } prev = { ...tune[0] }; $('#bh').textContent = `${won ? 'Your' : foe.name + "'s"} round, +${p}`; brief(); $('#roundScore').textContent = `${me.name} ${pts[0]} – ${pts[1]} ${foe.name}`; $('#obs').textContent = obs.join(' '); return; }
  Highlights.save(me, foe, AR.id, F, hist, pts, snap);
  if (!F.net) Maintenance.after(me, F);
  if (ON.live()) ON.finished();
  const prize = won && Story.prize(me, foe);
  mode = 'end'; Garage.complete(me, won, F); R.end(won, obs[0]);
  if (prize) $('#es').textContent += ' ' + prize;
  if (won && !foe.chapter && foe.id !== 'live' && me.riv[foe.id]?.w === 1 && homeOf(foe) !== 'platform')
    $('#es').textContent += ' Arena unlocked: ' + ARENAS[homeOf(foe)].name + '.'; }
click('#eRe', () => ON.live() ? ON.again() : start(foe)); click('#eHm', () => { ON.leave(); home(); });
function highlight(clip, done) {
  AR.use(clip.arena); setHall(false); setRigs(...clip.builds); compileRigs();
  foe = { name: clip.names[1], build: clip.builds[1] };
  F = clip.result; hist = clip.frames;
  replayDone = () => { fin.clearCaption(); F = null; setRigs(me.build); done(); };
  replay();
}
// Photograph the equipped rig in the arena while the settings panel is open.
function renderTop(ctx, x, y, side, build) {
  if (build && mode !== 'panel') return;
  try {
    if (build && mode === 'panel') {
      setRigs(build);
      rigs[0].idle(.016, 0);
      rigs[0].g.position.set(0, .02, 0);
    }
    const view = cam.clone(), canvas = ren.domElement;
    const { width, height } = canvas, crop = Math.min(width, height);
    view.position.set(1.8, 3.2, 5.2);
    view.lookAt(0, .66, 0);
    view.fov = 2 * Math.atan(.34 * height / crop) * 180 / Math.PI;
    view.updateProjectionMatrix();
    ren.render(scene, view);
    ctx.drawImage(canvas, (width - crop) / 2, (height - crop) / 2, crop, crop, x, y, side, side);
  } finally {
    if (build) setRigs(me.build);
    ren.render(scene, cam);
  }
}

const RC = { cupStage: ON.cupStage, reduce, renderTop, highlight, challengeAim, watchChallenge, fresh: FRESH, get me() { return me; }, store, level, have, S, get foe() { return foe; }, get pts() { return pts; }, get F() { return F; }, get rigs() { return rigs; }, get show3() { return show3; }, get mode() { return mode; }, get clock() { return clock; }, get bowl() { return AR.bowl; }, get tune() { return tune; }, hall, sparks, audio, dress, stage, setHall, show, start, shop, bars, vib, strike, tint, wore, setMode: m => { mode = m; }, restage: () => stage(draft ? { ...me.build, [sel]: draft } : me.build), refit: () => { const r = rigs[0]; if (r && r.key !== JSON.stringify(me.build)) { const n = new Rig(me.build); n.a = r.a; r.drop(); rigs[0] = n; } }, fx: o => { if (o.flash) flash = Math.max(flash, o.flash); if (o.shake) shake = Math.max(shake, o.shake); }, light: (x, y, z, i) => { hitL.position.set(x, y, z); hitI = Math.max(hitI, i); }, ring: ringAt, home, top0, demo: it => R.demo(it), lock: k => LK.open(k), rivals, pickArena, netFight, get round() { return round; },
  stopWatching, cupPractice, finishPractice,
  startLive: (r, p, n) => {
    start(r); pts = [...p]; round = n || 1;
    if (round > 1) restoredBrief();
  },
  waitLive: () => { mode = 'wait'; F = null; drawPts(); show('hud'); },
  forfeit: (p, n, over, quiet) => {
    $('#big').classList.remove('go2');
    pts = [...p]; round = n; F = null; rep = null;
    fin.clearCaption(); drawPts(); audio.spin(0, 0); audio.spin(1, 0);
    if (over) {
      mode = 'end'; Garage.complete(me, pts[0] >= 3, null);
      R.end(pts[0] >= 3, quiet ? 'Final score restored.' : `${foe.name} left the match.`);
    } else restoredBrief();
  } };
function restoredBrief() {
  $('#bh').textContent = 'Round ' + round;
  $('#roundScore').textContent = `${me.name} ${pts[0]} – ${pts[1]} ${foe.name}`;
  $('#obs').textContent = 'Score restored. Choose your next launch.';
  $('#did').replaceChildren(); brief();
}
Builder.init(RC); Story.init(RC); Garage.init(RC); Maintenance.init(RC); R.init(RC); LK.init(RC); ON.init(RC); $('.fitRow').append($('#fins')); booted = true; wore();

/* ---------- workshop ---------- */
let draft = null, afterFit = null; function shop(s, a, after) { if (ON.live()) ON.leave(); mode = 'shop'; afterFit = after || null; setHall(true); if (s) sel = s; draft = s && a && a !== me.build[s] ? a : null; setView(s ? 'part' : 'whole'); stage(draft ? { ...me.build, [sel]: draft } : me.build, true); audio.music('menu'); audio.crowd(0); top0(); drawShop(); R.fins(); show('shop'); if (!s) setTimeout(() => { if (mode === 'shop' && view === 'whole') setView('part'); }, 1500); }
let view = 'part', bench = null, benchId = 0, benchFor = {}; const setView = v => { view = v; hall.holo(v === 'part' ? 1 : 0); $('#vw').textContent = v === 'part' ? 'Whole top' : 'This part'; };
click('#vw', () => setView(view === 'part' ? 'whole' : 'part'));
function shopStats(build) {
  const fitted = Object.fromEntries(P.uiStats(me.build));
  return P.uiStats(build).map(([label, value]) => {
    const delta = value - fitted[label];
    return `<div><span>${label}</span><b>${value}</b><em class="${delta > 0 ? 'up' : delta < 0 ? 'dn' : ''}">${delta ? (delta > 0 ? '+' : '') + delta : ''}</em><i class="sb"><u style="width:${value}%"></u></i></div>`;
  }).join('');
}
function drawShop() { $('#tn').value = me.top; $('#slots').innerHTML = S.SLOTS.map(s => `<button data-s="${s}" aria-pressed="${s === sel}"><img src="img/${s}-${me.build[s]}.webp" alt=""><span>${P.SLOT[s]}</span></button>`).join(''); $('#wh').textContent = P.WHAT[sel]; const cur = draft || me.build[sel], t = P.PART[sel][cur], own = have(sel, cur), nb = { ...me.build, [sel]: cur };
  $('#cards').innerHTML = P.FAM.map(a => `<button data-a="${a}" class="${have(sel, a) ? '' : 'no'}" aria-pressed="${a === cur}"><img src="img/${sel}-${a}.webp" alt=""><b>${P.PART[sel][a].n}</b><span>${a === me.build[sel] ? 'Fitted' : have(sel, a) ? 'Owned' : CRAFT + ' scrap'}</span></button>`).join(''); $('#pn').textContent = t.n; $('#pt').textContent = t.t; $('#pk').textContent = P.SLOT[sel]; $('#sts').innerHTML = shopStats(nb); const f = $('#fit'); f.disabled = cur === me.build[sel] || (!own && me.scrap < CRAFT); f.textContent = cur === me.build[sel] ? 'Fitted' : own ? 'Fit part' : me.scrap < CRAFT ? `Need ${CRAFT - me.scrap} more scrap` : `Craft for ${CRAFT} scrap`;
  runBench(cur); click('#slots button', b => { sel = b.dataset.s; setView('part'); if (draft) { draft = null; stage(me.build); } drawShop(); }); click('#cards button', b => { draft = b.dataset.a; const nb2 = { ...me.build, [sel]: draft }; setView('part'); stage(nb2); show3.slide = 1; drawShop(); }); }
// measured on the test bench: real fights against all five rivals, fitted build versus the part on show
function measured(b, cb) { const parts = me.maintenance?.parts, k = JSON.stringify([b, parts]); if (benchFor[k]) return cb(benchFor[k]); const done = r => { benchFor[k] = r; cb(r); }; try { if (!bench) { bench = new Worker('bench.js', { type: 'module' }); bench.w = {}; bench.onmessage = e => { bench.w[e.data.id]?.(e.data.r); delete bench.w[e.data.id]; }; bench.onerror = () => { bench.bad = true; }; } if (bench.bad) throw 0; const id = ++benchId; bench.w[id] = done; bench.postMessage({ id, build: b, parts }); setTimeout(() => { if (bench.w[id]) import('./bench.js').then(m => done(m.measure(b, 6, parts))); }, 6000); } catch { import('./bench.js').then(m => done(m.measure(b, 6, parts))); } }
function runBench(cur) { const now = me.build, nb = { ...now, [sel]: cur }, key = JSON.stringify(nb), el = $('#bench'); el.dataset.k = key; const rows = [['Wins', 'win', '%'], ['Hit power', 'hit', ''], ['KO dealt', 'ko', '%'], ['KO taken', 'out', '%', 1]], draw = (a, b) => { if (el.dataset.k !== key) return; el.innerHTML = rows.map(([n, k, u, bad]) => { const v = b ? b[k] : a?.[k], d = b && a ? Math.round(b[k]) - Math.round(a[k]) : 0; return `<div><b>${v === undefined ? '...' : Math.round(v) + u}</b><span>${n}</span>${d ? `<em class="${(d > 0) !== !!bad ? 'up' : 'dn'}">${d > 0 ? '+' : ''}${d}${u}</em>` : ''}</div>`; }).join(''); }; draw(); measured(now, a => { if (key === JSON.stringify(now)) return draw(a); if (el.dataset.k === key) measured(nb, b => draw(a, b)); }); }
click('#fit', () => { const own = have(sel, draft), follow = afterFit; afterFit = null; if (!own) { me.scrap -= CRAFT; me.owned[sel].push(draft); } me.build = { ...me.build, [sel]: draft }; draft = null; afterFit = null; store(); setView('join'); hall.work(); vib(20); setTimeout(() => { if (mode !== 'shop') return; audio.play('lock', 1); audio.play('weld', .9); shake = .2; for (let i = 0; i < 6; i++) setTimeout(() => { hall.spark.intensity = 110; const a = Math.random() * 6.28; sparks.userData.emit(Math.cos(a) * .9, -.1, Math.sin(a) * .9, 14, a); }, i * 110); }, 420); setTimeout(() => { if (mode === 'shop' && view === 'join') setView('whole'); }, 2200); if (follow === 'rematch' && !ON.live()) { const fitted = me.build, rival = foe; setTimeout(() => { if (mode === 'shop' && me.build === fitted && !draft && foe === rival) start(rival); }, 2350); } top0(); drawShop(); });
$('#tn').onchange = e => { me.top = e.target.value.trim().slice(0, 16) || me.top; e.target.value = me.top; store(); };

/* ---------- leaderboard and settings ---------- */
function board() { mode = 'panel'; show('board'); R.board(); }
function settings() { mode = 'panel'; $('#nm').value = me.name; $('#mu').value = me.set.music; $('#fx').value = me.set.sfx; $('#vb1').checked = me.set.vib; $('#wd').checked = me.set.words; $('#rp').checked = me.set.replay; document.querySelectorAll('#gf button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === me.set.gfx)); $('#rs').textContent = 'Erase progress'; $('#rs').dataset.s = ''; show('settings'); }
$('#nm').onchange = e => { me.name = e.target.value.trim().slice(0, 14) || 'You'; store(); }; $('#mu').oninput = e => { me.set.music = +e.target.value; audio.vol.music = me.set.music / 100; audio.apply(); store(); }; $('#fx').oninput = e => { me.set.sfx = +e.target.value; audio.vol.sfx = me.set.sfx / 100; audio.apply(); store(); }; $('#fx').onchange = () => audio.big(0); $('#wd').onchange = e => { me.set.words = e.target.checked; store(); }; $('#rp').onchange = e => { me.set.replay = e.target.checked; store(); }; $('#vb1').onchange = e => { me.set.vib = e.target.checked; store(); vib(40); };
$('#testVoice').onclick = e => audio.testVoice(e.currentTarget);
$('#watchFilm').onclick = () => opening(settings);
click('#gf button', b => { me.set.gfx = b.dataset.g; store(); applySet(); settings(); }); click('#rs', b => { if (!b.dataset.s) { b.dataset.s = 1; b.textContent = 'Tap again to erase everything'; return; } const s = me.set, account = me.account;
  try { localStorage.removeItem('ripstorm-highlights:' + (account || 'guest')); if (account) localStorage.removeItem('ripstorm-local:' + account); } catch { }
  me = FRESH(); me.set = s; if (account) me.account = account; store(); pick = 0; starter(); });


/* ---------- loop ---------- */
const lc = $('#lines'), lg = lc.getContext('2d');
function drawLines() { const w = lc.width, h = lc.height; lg.setTransform(1, 0, 0, 1, 0, 0); lg.clearRect(0, 0, w, h); lg.translate(w / 2, h * .48); lg.fillStyle = '#f4fffb'; const R = Math.hypot(w, h) / 2; for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, d = .006 + Math.random() * .022, r = R * (.62 + Math.random() * .25); lg.beginPath(); lg.moveTo(Math.cos(a) * r, Math.sin(a) * r); lg.lineTo(Math.cos(a - d) * R * 1.1, Math.sin(a - d) * R * 1.1); lg.lineTo(Math.cos(a + d) * R * 1.1, Math.sin(a + d) * R * 1.1); lg.fill(); } }
let lw = 0, viewportKey = '', resizeJob = 0;
function size() {
  const w = innerWidth, h = innerHeight, next = [w, h, PR, bloomOn].join('/');
  if (!w || !h || viewportKey === next) return;
  viewportKey = next;
  if (ren.getPixelRatio() !== PR) ren.setPixelRatio(PR);
  ren.setSize(w, h, false);
  // Safari sends several resize events during rotation and toolbar changes.
  comp.setSize(bloomOn ? Math.round(w * PR) : 4, bloomOn ? Math.round(h * PR) : 4);
  bloom.resolution.set(w / 2, h / 2);
  cam.aspect = w / h; cam.updateProjectionMatrix(); lc.width = w >> 1; lc.height = h >> 1;
}
function resizeView() {
  cancelAnimationFrame(resizeJob);
  resizeJob = requestAnimationFrame(size);
}
addEventListener('resize', resizeView);
addEventListener('pageshow', resizeView);
let flashO = -1; const flashE = $('#flash'), gb = [1, 1], hudE = [0, 1].map(i => [$('#s' + i), $('#g' + i), $('#c' + i)]), hudV = [[], []], clkE = $('#clk'), setX = (i, j, v) => { v = Math.round(v * 500); if (hudV[i][j] !== v) { hudV[i][j] = v; hudE[i][j].style.transform = `scaleX(${v / 500})`; } }, popV = new T.Vector3();
const lensPoint = new T.Vector3();
let clearance = 0;
function frame(dt) { clock += dt; const port = cam.aspect < 1, far = port ? 1.5 : 1, L = 3.5;
  if (stop > 0) { stop -= dt; ts = .04; } else if (slow > 0) { slow -= dt; ts = .28; } else ts = Math.min(1, ts + dt * 5); const g = dt * ts; let k = 1 - Math.exp(-dt * 5);
  if (inHall) { dropT += dt; const d = dropT, f = d < .32 ? 1 - (d / .32) ** 2 : 0; if (d - dt < .32 && d >= .32) { audio.play('lock', .9); shake = .16; hall.spark.intensity = 70; sparks.userData.emit(0, -.8, 0, 26); } hall.spark.intensity *= Math.exp(-dt * 8); if (show3) { show3.idle(dt, mode === 'shop' ? .35 : .6); if (mode === 'shop') show3.pose(dt, dropT < .5 ? 'join' : view, sel); hall.holo(mode === 'shop' && view === 'part' ? 1 : 0); show3.g.position.set(0, f * 5, 0); show3.aura.userData.tick(clock, mode === 'start' ? cl(1.1 - d * .9) : 0); } hall.tick(clock, flash, dt); hall.snow(dt, clock); gHit *= Math.exp(-dt * 5); if (gOpen >= 0) gOpen += dt; hall.crate(mode === 'gift' || mode === 'crate' ? { k: gOpen >= 0 ? cl(gOpen / 1.3) || .001 : 0, hit: gHit, t: clock } : gift ? 0 : null); if (gOpen < 0) shake = Math.max(shake, gHit * .12);
    if (mode === 'gift' || mode === 'crate') { const o = Math.sin(clock * .3) * .22 + .1, c = mode === 'crate', D = (port ? (c ? 9.4 : 13) : (c ? 6.8 : 8.4)) - (gOpen > 0 ? Math.min(1.2, gOpen) : 0); wp.set(Math.sin(o) * D, port ? 2.4 : 1.9, Math.cos(o) * D); wt.set(port || c ? 0 : -2, port ? (c ? .2 : -1.9) : .3, 0); }
    else if (mode === 'reveal') R.hall(dt, wp, wt, port);
    else if (mode === 'lock') LK.hall(dt, wp, wt, port);
    else if (mode === 'start') { hOrbT += dt * .1; hOrb += (hOrbT - hOrb) * Math.min(1, dt * 3.2); const o = Math.sin(hOrb) * 1.05, D = port ? 8.6 : 6.2; wp.set(Math.sin(o) * D, port ? 1.6 : 1.2, Math.cos(o) * D); wt.set(port ? 0 : 1.1, port ? -.75 : 0, 0); }
    else { const o = .2 + Math.sin(clock * .25) * .1, pv = view === 'part', low = pv && (sel === 'punt' || sel === 'hoogtestuk'), D = port ? (pv ? 10.6 : 15) : (pv ? 6.4 : 8.4); wp.set(Math.sin(o) * D, low ? .1 : pv ? 2.3 : 1.7, Math.cos(o) * D); wt.set(port ? 0 : D * .27, port ? (pv ? -1.85 : -1.75) : .25, 0); } }
  else { if (F && (mode === 'fight' || mode === 'end' || mode === 'brief')) { if (!F.over && F.net) netStep(F, g); else if (!F.over) { acc += g; while (acc >= S.DT && !F.over) { S.step(F); acc -= S.DT; if (hist.length > 420) hist.shift(); hist.push({ t: F.t, s: F.tops.map(snap) }); } const q = F.over ? 1 : cl(acc / S.DT); F.tops.forEach(s => { s.rx = s.px + (s.x - s.px) * q; s.rz = s.pz + (s.z - s.pz) * q; }); } while (evi < F.events.length) onEvent(F.events[evi++]);
      F.tops.forEach((s, i) => { s.T = F.t; rigs[i].fight(viewOf(s), g, clock); const v = cl(s.spin); if (mode === 'fight') { gb[i] += (v - gb[i]) * Math.min(1, dt * 2.2); setX(i, 0, v); setX(i, 1, Math.max(v, gb[i])); setX(i, 2, s.s.core === 'pulse' ? 1 - s.pulses / 4 : s.used ? 0 : cl(s.charge)); } audio.spin(i, s.alive ? s.spin : 0, s.rx); }); if (mode === 'fight') { { const c = String(Math.floor(F.t)); if (clkE.textContent !== c) clkE.textContent = c; } if (F.over) { if (!finishCalled) { finishCalled = true; audio.finishCall(F.cause); }
        if (!replayDone && F.winner === 0 && endT < .28 && endT + dt >= .28) knockout();
        endT += dt; if (endT > (F.cause === 'spinout' ? 1.5 : 1.25)) { if (!me.set.replay) finish(); else replay(); } } } }
    else if (mode === 'four') tickFour(g, dt);
    else if (mode === 'replay') stepReplay(dt);
    else if (mode === 'vs') { vsT += dt; rigs.forEach((r, i) => { r.idle(dt, 5 + vsT * 12); r.g.position.set((i ? 1 : -1) * (port ? .75 : 1.75), port ? (i ? -.35 : 2.0) : .55, port ? (i ? .8 : -.4) : 0); r.aura.userData.tick(clock, cl(vsT * 1.2)); r.lean.rotation.set(.16, 0, i ? .16 : -.16); }); if (vsT > 2.1) { $('#obs').textContent = ''; $('#did').innerHTML = ''; brief(); } }
    else if (mode === 'aim' || mode === 'brief' || mode === 'wait') { const a = [Math.PI / 2 - aim.pos * .7, -Math.PI / 2, Math.PI, 0]; gb[0] = gb[1] = 1; rigs.forEach((r, i) => { r.idle(dt, .7); r.g.position.set(L * Math.cos(a[i]), K.BOWL(L) + (i ? .9 : 1.15), L * Math.sin(a[i])); r.lean.rotation.set(i ? .15 : -.12 - aim.tilt * .45, 0, 0); }); }
    else if (rigs[0]) { rigs[0].idle(dt, .55); rigs[0].g.position.set(0, .02, 0); if (rigs[1]) rigs[1].g.position.set(0, -20, 0); }
    gunT += dt; gun.visible = mode === 'aim' || (mode === 'fight' && gunT < .5); if (gun.visible) { const a = Math.PI / 2 - aim.pos * .7, up = gunT < 9 ? gunT * gunT * 26 : 0; if (mode === 'aim') { gun.position.set(L * Math.cos(a), K.BOWL(L) + 2.12, L * Math.sin(a)); gun.rotation.set(-.12 - aim.tilt * .45, Math.PI / 2 - .55, 0, 'XYZ'); } else gun.position.y = K.BOWL(L) + 2.12 + up; gun.userData.cord.position.x = -pull * 1.9; if (mode === 'aim' && pull > 0) rigs[0].a += pull * dt * 16; }
    rip.tick(dt, g, mode, F, rigs, clock);
    if (rigs[1]) rigs[0].g.visible = !(mode === 'brief' && !F);
    dress.tick(clock, dt, flash, cam); rain(dt); scene.userData.arena.userData.rodM.forEach(m => m.visible = m.position.x * cp.x + m.position.z * cp.z < 0);
    if (mode === 'replay') k = 1 - Math.exp(-dt * 9); else if (mode === 'vs') { const q = vsT; wp.set(Math.sin(q * .5 - .5) * 1.8, port ? 2.6 : 1.9, (port ? 10.6 : 7.4) - q * .6); wt.set(0, port ? 1 : .45, 0); }
    else if (mode === 'four') {
      const d = port ? (F.over ? 19 : 14) : 10;
      wp.set(0, d * .85, d * .8); wt.set(0, 0, 0);
    }
    else if (mode === 'venue') {
      orbit += dt * .12;
      const d = port ? 15 : 12;
      wp.set(Math.sin(orbit)*d, port ? 10 : 9, Math.cos(orbit)*d);
      wt.set(port ? 0 : 4*Math.cos(orbit), port ? -4 : 0, port ? 0 : -4*Math.sin(orbit));
    }
    else if (mode === 'home' || mode === 'panel') { orbit += dt * .1; const d = port ? 12.6 : 8.9, s = port ? -.93 : .81; wp.set(Math.sin(orbit) * d, 2.2, Math.cos(orbit) * d); wt.set(-Math.cos(orbit) * s, port ? -.7 : .1, Math.sin(orbit) * s); }
    else if (mode === 'aim' || mode === 'wait') { wp.set(aim.pos * 1.6 + (port ? 1 : 1.5), port ? 6.4 : 4.2, port ? 14.6 : 10); wt.set(port ? .1 : .5, port ? -1.6 : .1, port ? 1.4 : .5); }
    else if (mode === 'brief' && !F) { wp.set(port ? 1.5 : 1, 2.4, port ? 5 : 3.4); wt.set(port ? 0 : 2.3, port ? -1.75 : .9, -3.5); }
    else if (mode === 'end' && R.hero(dt, wp, wt, port)) k = 1 - Math.exp(-dt * (R.celebrating() ? 9 : 2.4));
    else if (F) { { const a = Math.atan2(F.tops[1].x - F.tops[0].x, F.tops[1].z - F.tops[0].z) + Math.PI / 2; let q = (a - orbit) % Math.PI; if (q > Math.PI / 2) q -= Math.PI; if (q < -Math.PI / 2) q += Math.PI; orbit += cl(q * .7, -.55, .55) * dt; } let x = 0, z = 0, n = 0; F.tops.forEach(s => { const q = s.alive || endT < 1 ? 1 : .3; x += s.x * q; z += s.z * q; n += q; }); x /= n; z /= n; const sp = Math.hypot(F.tops[0].x - F.tops[1].x, F.tops[0].z - F.tops[1].z), d = (port ? 6 + sp * .62 : 5.8 + sp * .78) * zoom * far * (F.over ? .85 : 1), el = port ? .56 : .34; wp.set(x * .6 + Math.sin(orbit) * d * Math.cos(el), .4 + d * Math.sin(el), z * .6 + Math.cos(orbit) * d * Math.cos(el)); wt.set(x * .85, port ? .1 : .25, z * .85); k = 1 - Math.exp(-dt * 4.4); }
    k = rip.view(wp, wt, k, port, dt);
    if (!reduce && mode === 'fight' && F?.over && !replayDone && F.winner === 0 && endT > .08) k = knockoutCamera(port, dt);
    if (Math.random() < dt * AR.zap && !flash) { flash = .6; const r = scene.userData.arena.userData.rods, q = r[Math.random() * r.length | 0]; strike([q[0] + 3, 15, q[2] - 2], [q[0], q[1] + .9, q[2]], .11); if (mode === 'fight' || mode === 'aim') audio.play('thunder', .35); } }
  mark.forEach((m, i) => { const r = rigs[i]; m.visible = !inHall && !!r && (mode === 'fight' || mode === 'aim' || mode === 'replay') && !r.dead; if (m.visible) { const q = Math.hypot(r.g.position.x, r.g.position.z); m.position.set(r.g.position.x, K.BOWL(q) - .86, r.g.position.z); const sl = .13 * q / 5.4; m.rotation.set(-r.g.position.z / (q || 1) * sl, 0, r.g.position.x / (q || 1) * sl); } });
  shock.tick(mode === 'replay' ? dt*.45 : Math.max(g, dt*.56));
  rings.forEach(m => { const u = m.userData; if (!m.visible) return; u.t += dt; const q = u.t / .38; if (q >= 1) { m.visible = false; return; } const s = u.s * (1 - (1 - q) ** 3); m.scale.set(s, s, 1); m.material.opacity = (1 - q) ** 2 * .55; });
  bolts.forEach(m => { const u = m.userData; if (!m.visible) return; u.t += dt; m.material.opacity = u.t < .05 || (u.t > .09 && u.t < .16) ? 1 : cl(.5 - u.t); if (u.t > .4) m.visible = false; });
  hitI *= Math.exp(-dt * 11); hitL.intensity = Math.min(hitI * .32, 30); fovK *= Math.exp(-dt * 5); const bf = 40 - (reduce ? 0 : fovK * 5); if (Math.abs(cam.fov - bf) > .02) { cam.fov = bf; cam.updateProjectionMatrix(); }
  rip.lens(cam);
  if (window.__cam) { window.__cam(wp, wt, dt); k = 1; cut = false; }
  zoom += (1 - zoom) * Math.min(1, dt * 1.6); if (cut) { cut = false; cp.copy(wp).multiplyScalar(1.25); ct.copy(wt); } cp.lerp(wp, k); ct.lerp(wt, k); shake *= Math.exp(-dt * 7); cam.position.copy(cp); if (!reduce) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; } cam.lookAt(ct);
  // A portrait lens can lose the outside rim of a top on a fast break.
  // Use the actual camera axes so a chase along the lens stays close.
  if ((mode === 'fight' || mode === 'four') && !F.over && !rip.fov) {
    cam.updateMatrixWorld();
    const half = Math.tan(cam.fov * Math.PI / 360);
    let retreat = 0;
    for (const rig of rigs) {
      if (rig.dead) continue;
      lensPoint.copy(rig.g.position).applyMatrix4(cam.matrixWorldInverse);
      retreat = Math.max(retreat, lensPoint.z + Math.max((Math.abs(lensPoint.x)+1.35)/(half*cam.aspect), (Math.abs(lensPoint.y)+1.1)/(half*.78)));
    }
    clearance = Math.max(retreat, clearance * Math.exp(-dt*3.5));
    cam.translateZ(clearance);
  } else clearance = 0;
  flash = Math.max(0, flash - dt * 2.4); scene.environmentIntensity = 1 + flash * .55; { const o = reduce ? 0 : Math.round(flash * 160) / 1000; if (o !== flashO) { flashO = o; flashE.style.opacity = o; } }
  if (lines > 0) { if (lines === 1) lw = 0; if (!reduce && (lw -= dt) <= 0) { drawLines(); lw = .05; } lines = Math.max(0, lines - dt * 3.2); lc.style.opacity = reduce ? 0 : cl(lines * 1.3) * .85; if (lines === 1) lines = .99; }
  popT += dt; if (pop.visible) { const a = popT, s = (a < .09 ? a / .09 * 1.35 : a < .18 ? lerp(1.35, 1, (a - .09) / .09) : 1 + (a - .18) * .1) * popS * (port ? 2.0 : 1.7) * cam.position.distanceTo(pop.position) / 9; pop.scale.set(1.72 * s, s, 1); const v = popV.copy(pop.position).project(cam), dd = cam.position.distanceTo(pop.position), hh = Math.tan(cam.fov * Math.PI / 360) * dd, my = Math.max(0, .7 - s * .5 / hh), mx = Math.max(0, .97 - .86 * s / (hh * cam.aspect)); if (Math.abs(v.x) > mx || v.y > my || v.y < -my) { v.x = cl(v.x, -mx, mx); v.y = cl(v.y, -my, my); pop.position.copy(v.unproject(cam)); } pop.material.opacity = cl((.95 - a) * 5); if (a > .95) pop.visible = false; }
  if (mode !== 'replay') sparks.userData.tick(inHall ? dt : g); if (!window.__skip) bloomOn ? comp.render() : ren.render(inHall ? hall.scene : scene, cam); }
const ready = document.fonts?.load ? Promise.all([document.fonts.load('900 40px Disp'), document.fonts.load('700 16px Txt')]).catch(() => { }) : Promise.resolve();
const tick0 = () => new Promise(r => setTimeout(r, 0));
// Shaders compile for the render path in use only (bloom or direct), in parallel where the browser allows it.
async function compileFor(s) { if (window.__skip) return; ren.setRenderTarget(bloomOn ? comp.readBuffer : null); try { await ren.compileAsync(s, cam); } catch (e) { } ren.setRenderTarget(null); }
const draw1 = s => { if (window.__skip) return; rp.scene = s; bloomOn ? comp.render() : ren.render(s, cam); };
const show1 = o => { const L = []; o.traverse(m => { L.push([m, m.visible, m.frustumCulled]); m.visible = true; m.frustumCulled = false; }); return () => L.forEach(([m, v, f]) => { m.visible = v; m.frustumCulled = f; }); };
// draw everything once behind a cover, so nothing compiles or uploads later in a fight
async function warmScenes() { const r = new Rig({ ...S.fullSet('aanval'), fin: L.get('paint.blackice').c }); r.aura.userData.tick(0, 1); r.blur.userData.tick(0, .5); pop.material.map = word('POW!'); const r2 = new Rig({ ...S.fullSet('balans'), fin: L.get('paint.blackice').c }, hall.scene); r2.aura.userData.tick(0, 1);
  // A quality change can finish while a match result is still on screen.
  // Compile with temporary models so both live tops survive the reward reveal.
  const preview = [new Rig(me.build), new Rig(P.RIVALS[0].build)];
  rip.aim(); rip.tick(.016, .016, 'aim', null, preview, 0); rip.view(wp, wt, 1, cam.aspect < 1, .016);
  const u1 = show1(scene); cam.position.set(6, 5, 9); cam.lookAt(0, 0, 0); const cs = [sparks.clone(), pop.clone()]; hall.scene.add(...cs); const u2 = show1(hall.scene);
  await Promise.all([compileFor(scene), compileFor(hall.scene)]); hall.scene.remove(...cs);
  draw1(scene); u1(); r.drop(); hall.scene.add(sparks); hall.scene.add(pop); draw1(hall.scene); u2(); r2.drop(); scene.add(sparks); scene.add(pop);
  cam.position.copy(wp); cam.lookAt(wt); rip.lens(cam); draw1(scene); rip.off(); preview.forEach(model => model.drop()); rp.scene = inHall ? hall.scene : scene; warmed.add(bloomOn ? 'bloom' : 'direct'); }
async function warm() { const lt = $('#lt'); lt.textContent = 'Casting parts'; await tick0();
  for (const t of ['POW!', 'BANG!', 'CRACK!', 'CLANG!', 'BURST!', 'RING OUT!', 'SPIN OUT!', 'PERFECT!', 'RIP!', 'LAUNCH']) { const c = t === 'BURST!' ? '#ee4f1c' : t === 'SPIN OUT!' ? '#a9e9e0' : ['PERFECT!', 'RIP!', 'LAUNCH'].includes(t) ? '#dff7f2' : undefined; ren.initTexture(word(t, c)); }
  lt.textContent = 'Lighting the arena'; await tick0(); await warmScenes(); }
// The other parts are cast one at a time while the phone has nothing to do, never during a launch or a fight.
const warmed = new Set();
function castRest() { const q = []; for (const v of [.36, .56]) for (const a of P.FAM) for (const s of S.SLOTS) q.push([v, a, s]); const busy = () => ['aim', 'fight', 'replay', 'vs', 'opening', 'four', 'wait'].includes(mode);
  const go = d => { if (!q.length) return; if (busy() || (d && d.timeRemaining && d.timeRemaining() < 8)) return later(); const [v, a, s] = q.shift(); K.setQuality(v); K.buildTop(W, a, { only: s }); later(); }, later = () => window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 120); later(); }
// Auto quality may turn bloom off. That never happens mid-fight: it waits for a quiet screen and compiles the direct path first.
let wantFast = false; async function goFast() { if (!wantFast || !bloomOn || !['home', 'panel', 'shop', 'start', 'gift'].includes(mode)) return; wantFast = false; bloomOn = false; if (!warmed.has('direct')) await warmScenes(); size(); }
const pendingGift = findGift();
ready.then(async () => {
  applySet(); await warm(); gift = await pendingGift; castRest(); audio.load();
  const next = () => {
    if (gift) return giftCard();
    if (me.started) return home();
    if (location.hash === '#storm-cup' || ON.hasCup()) return ON.homeHook();
    starter();
  };
  mode = 'boot'; setRigs(me.build); wp.set(3, 2.2, 8); frame(.016);
  const cover = $('#load');
  cover.classList.add('rdy'); cover.setAttribute('role', 'button');
  const fast = me.started && ON.fastEntry();
  $('#lt').textContent = fast ? (ON.hasCup() ? 'Resume cup' : 'Resume duel') : 'Tap to start';
  cover.onclick = () => {
    cover.onclick = cover.onkeydown = null;
    audio.init();
    if (fast || window.__hold) next(); else opening(next);
    cover.style.opacity = 0; cover.style.pointerEvents = 'none';
    setTimeout(() => cover.remove(), 700);
  };
  cover.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') cover.click(); };
  window.__g = { frame, T, cam, canvas: ren.domElement, get rigs() { return rigs; }, get show3() { return show3; }, stage, hall, dress, strike, setHall, setView, setSel: s => { sel = s; }, foe: i => { foe = P.RIVALS[i]; }, setRigs, S, P, set mode(m) { mode = m; }, set pull(v) { pull = v; }, get rep() { return rep; }, set flash(v) { flash = v; }, get gift() { return gift; }, get F() { return F; }, get mode() { return mode; }, get me() { return me; }, launch, start: i => start(P.RIVALS[i]), shop, home, aimUp, stats: () => ren.info.render.triangles };
  if (!window.__hold) { let last = performance.now(); ren.setAnimationLoop(n => { const ms = n - last; last = n; if (document.hidden || mode === 'opening' || (mode === 'panel' && ($('#friends.on .stormCup') || $('#stands')))) return; frame(Math.min(.05, ms / 1000)); if (me.set.gfx === 'auto' && ms < 200 && mode !== 'boot') { fpsT += ms; if (++fpsN >= 90) { const a = fpsT / fpsN; if (a > 21) { if (PR > 1.5) PR = 1.5; else if (bloomOn) wantFast = true; else PR = Math.max(1, PR - .25); size(); } fpsN = fpsT = 0; } } if (wantFast) goFast(); }); } });
