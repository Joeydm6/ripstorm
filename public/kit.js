// 3D-bouwstenen: tollen, kommen, werelden en effecten. Alles wordt in code gemodelleerd.
import * as THREE from 'three';
import { toCreasedNormals, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { THREE };
const TAU = Math.PI * 2, { sin, cos, abs, min, max, pow, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const frac = x => x - Math.floor(x);
export function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- texturen ---------- */
const texCache = {};
function canvasTex(key, w, h, draw, srgb = false) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; return texCache[key] = t;
}
function noiseField(n, seed, octs) { // naadloze ruis
  const out = new Float32Array(n * n); let amp = 1, tot = 0; const r = rng(seed);
  for (const c of octs) { const g = Float32Array.from({ length: c * c }, r); tot += amp;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const fx = x / n * c, fy = y / n * c, x0 = fx | 0, y0 = fy | 0, u = sm(0, 1, fx - x0), v = sm(0, 1, fy - y0), x1 = (x0 + 1) % c, y1 = (y0 + 1) % c;
      out[y * n + x] += amp * ((g[y0 * c + x0] * (1 - u) + g[y0 * c + x1] * u) * (1 - v) + (g[y1 * c + x0] * (1 - u) + g[y1 * c + x1] * u) * v); } amp *= .55; }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function fieldTex(key, n, f) { return canvasTex(key, n, n, (g) => { const im = g.createImageData(n, n), d = im.data; for (let i = 0; i < n * n; i++) { const v = clamp(f[i]) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }); }
const brushed = () => canvasTex('brush', 512, 512, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 2600; i++) { const v = r() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},${.05 + r() * .13})`; const x = r() * w, l = 60 + r() * 420, y = r() * h; g.fillRect(x, y, l, 1); g.fillRect(x - w, y, l, 1); } });
const cast = () => fieldTex('cast', 256, noiseField(256, 7, [24, 52, 110]).map(v => .5 + (v - .5) * .9));
const wearTex = () => fieldTex('wear', 256, (() => { const f = noiseField(256, 21, [5, 13, 31, 90]); let lo = 1, hi = 0; f.forEach(v => { lo = min(lo, v); hi = max(hi, v); }); const r = rng(8); const g = f.map(v => (v - lo) / (hi - lo) * .86);
  for (let i = 0; i < 120; i++) { let x = r() * 256, y = r() * 256, a = r() * TAU, l = 15 + r() * 60; const s = .7 + r() * .3; for (let k = 0; k < l; k++) { x += cos(a); y += sin(a); const j = ((y | 0) & 255) * 256 + ((x | 0) & 255); g[j] = max(g[j], s); } } return g; })());

/* ---------- materialen met slijtage ---------- */
export const wearUniform = { value: 0 }; let WU = wearUniform, Q = 1;
export const setQuality = q => { Q = q; };
export function metal(o) {
  const { wear = 1, bare = '#8d9296', brush, casting, rep = [3, 3], bump = .6, ...p } = o;
  const m = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: .3, ...p });
  const t = brush ? brushed() : casting ? cast() : null;
  if (t) { const c = t.clone(); c.repeat.set(...rep); c.needsUpdate = true; m.bumpMap = c; m.bumpScale = bump; m.roughnessMap = c; m.roughness = min(1, m.roughness * 1.6); }
  if (wear) { const mine = WU; m.onBeforeCompile = s => { s.uniforms.uWear = mine; s.uniforms.uWT = { value: wearTex() }; s.uniforms.uBare = { value: new THREE.Color(bare) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;uniform float uWear;uniform sampler2D uWT;uniform vec3 uBare;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      float wn=texture2D(uWT,vOP.xz*.75+vOP.y*.6).r+smoothstep(.75,1.25,length(vOP.xz))*.16; float wt=1.02-uWear*.62;
      float wc=uWear<.01?0.:smoothstep(wt,wt+.05,wn); float rim=uWear<.01?0.:smoothstep(wt-.07,wt,wn)*(1.-wc);
      diffuseColor.rgb=mix(diffuseColor.rgb,uBare,wc)*(1.-.55*rim)*(1.-.18*uWear); roughnessFactor=mix(roughnessFactor+.18*uWear,.5,wc); metalnessFactor=mix(metalnessFactor,1.,wc);`);
  }; m.customProgramCacheKey = () => 'wear'; }
  return m;
}
export const glowMat = (c, i = 3) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: true });

/* ---------- vormen ---------- */
// Gesloten lichaam in poolcoordinaten: de rand R(θ) en de hoogte top(θ,t) mogen vrij verlopen.
export function polarSolid({ R, r0 = .3, top, bot, n = 360, k = 12, bev = .02, twist = 0, crease = .55 }) {
  n = Math.round(n * Q); k = Math.max(2, Math.round(k * Math.min(1, Q * 1.5)));
  const P = [], UV = [], I = [], S = []; const T = i => i / k;
  for (let i = 0; i <= k; i++) S.push([T(i), 0]); for (let i = k; i >= 0; i--) S.push([T(i), 1]);
  const m = S.length + 4, ring = [];
  for (let a = 0; a < n; a++) { const th = a / n * TAU, Ro = R(th), Ri = typeof r0 === 'function' ? r0(th) : r0; const row = [];
    const y = (t, s) => s ? bot(th, t) : top(th, t);
    const add = (r, yy, t) => row.push([r, yy, t]);
    add(Ri, y(0, 0) - bev, 0); for (let i = 0; i <= k; i++) { const t = T(i); add(Ri + bev + t * (Ro - Ri - 2 * bev), y(t, 0), t); } add(Ro, y(1, 0) - bev, 1);
    add(Ro, y(1, 1) + bev, 1); for (let i = k; i >= 0; i--) { const t = T(i); add(Ri + bev + t * (Ro - Ri - 2 * bev), y(t, 1), t); } add(Ri, y(0, 1) + bev, 0); ring.push(row); }
  const M = ring[0].length;
  for (let a = 0; a <= n; a++) { const row = ring[a % n], th = a / n * TAU; let L = 0; for (let j = 0; j <= M; j++) { const [r, y, t] = row[j % M]; if (j) { const q = row[j - 1]; L += Math.hypot(r - q[0], y - q[1]); } const h = th + twist * t; P.push(r * cos(h), y, r * sin(h)); UV.push(a / n * 4, L); } }
  for (let a = 0; a < n; a++) for (let j = 0; j < M; j++) { const p = a * (M + 1) + j, q = p + M + 1; I.push(p, q, p + 1, q, q + 1, p + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
  return toCreasedNormals(g, crease);
}
export function lathe(pts, seg = 128, crease = .5) { seg = Math.max(24, Math.round(seg * Math.min(1, Q * 1.4))); const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(max(p[0], 1e-4), p[1])), seg); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4); return toCreasedNormals(g, crease); }
function polarShape(R, n = 300) { n = Math.round(n * Math.min(1, Q * 1.4)); const s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = R(a); i ? s.lineTo(r * cos(a), r * sin(a)) : s.moveTo(r, 0); } return s; }
function kidney(r1, r2, a1, a2) { const p = new THREE.Path(), n = 24, c = (r2 - r1) * .35; for (let i = 0; i <= n; i++) { const a = a1 + (a2 - a1) * i / n, e = min(i, n - i) / 4, r = r2 - c * pow(1 - clamp(e), 2); i ? p.lineTo(r * cos(a), r * sin(a)) : p.moveTo(r * cos(a), r * sin(a)); } for (let i = n; i >= 0; i--) { const a = a1 + (a2 - a1) * i / n, e = min(i, n - i) / 4, r = r1 + c * pow(1 - clamp(e), 2); p.lineTo(r * cos(a), r * sin(a)); } p.closePath(); return p; }
function plate(shape, depth, y, bev = .02) { const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bev, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: Q < .5 ? 1 : 2, curveSegments: Q < .5 ? 20 : 36 }); g.rotateX(-PI / 2); g.translate(0, y + bev, 0); return toCreasedNormals(g, .5); }
function bolts(n, r, y, size, mat, sides = 6, phase = 0) { // kopbouten met inbusgat
  const s = new THREE.Shape(); for (let i = 0; i <= sides; i++) { const a = i / sides * TAU; i ? s.lineTo(size * cos(a), size * sin(a)) : s.moveTo(size, 0); }
  const h = new THREE.Path(); for (let i = 0; i <= 8; i++) { const a = -i / 8 * TAU; h[i ? 'lineTo' : 'moveTo'](size * .42 * cos(a), size * .42 * sin(a)); } s.holes.push(h);
  const m = new THREE.InstancedMesh(plate(s, size * .9, 0, size * .16), mat, n), M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = phase + i / n * TAU; M.makeRotationY(-a * 3).setPosition(r * cos(a), y, r * sin(a)); m.setMatrixAt(i, M); } m.castShadow = true; return m; }
function curveTube(R, y, rad, mat, a0 = 0, a1 = TAU, twist = 0) { const pts = [], n = 160; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(R(a) * cos(a + twist), typeof y === 'function' ? y(a) : y, R(a) * sin(a + twist))); } const full = a1 - a0 > TAU - .001; if (full) pts.pop(); return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, full), Math.round(300 * Q), rad, Q < 1 ? 5 : 8, full), mat); }

/* ---------- werelden ---------- */
export const ARCH = ['aanval', 'verdediging', 'uithouding', 'balans'];
export const WORLDS = {
  smeltkern: { exposure: 1.2, sky: ['#120a08', '#3a150b', '#0b0706'], fog: '#1a0d09', key: ['#ffd9b0', 3.4, [3.5, 6, 3]], rim: ['#ff5a1c', 60, [-4, 2.4, -4]], hue: { aanval: '#ff4a12', verdediging: '#ffb02e', uithouding: '#ff7d3c', balans: '#ffd86b' }, paint: { aanval: '#c4210a', verdediging: '#d18a26', uithouding: '#4b5a66', balans: '#8f4a22' } },
  stormslag: { exposure: .8, sky: ['#0b2a2f', '#5d8b8c', '#0a2024'], fog: '#23484b', key: ['#e6fbff', 3.2, [-3, 6, 3.4]], rim: ['#d9ff5e', 40, [4, 2.6, -4]], hue: { aanval: '#eaff4d', verdediging: '#6ff0e2', uithouding: '#c9f4ff', balans: '#ff8a5c' }, paint: { aanval: '#f5e90a', verdediging: '#067a78', uithouding: '#e6efec', balans: '#ee4f1c' } },
  zenit: { exposure: .74, sky: ['#2b86d9', '#d8effa', '#f4e9d2'], fog: '#cfe6f2', key: ['#fff3dc', 4.2, [3.6, 7, 3.2]], rim: ['#8fd0ff', 30, [-4, 3, -4]], hue: { aanval: '#ff3b2f', verdediging: '#1f6bff', uithouding: '#ffc21a', balans: '#12b8a6' }, paint: { aanval: '#e3271c', verdediging: '#1650d8', uithouding: '#ffb300', balans: '#0a9c8d' } }
};
function mats(w, arch) {
  const W = WORLDS[w], hue = W.hue[arch], paint = W.paint[arch];
  if (w === 'smeltkern') return { ring: metal({ color: '#a7a0a0', roughness: .46, casting: 1, rep: [3, 2], bump: 1.1 }), over: metal({ color: paint, metalness: .75, roughness: .5, casting: 1, rep: [2, 2], bump: .7, clearcoat: .5, clearcoatRoughness: .25, bare: '#b9a48f' }), plate: metal({ color: '#4d4847', roughness: .36, casting: 1, bump: 1.2 }), disc: metal({ color: '#c98a4c', roughness: .2, brush: 1, rep: [1, 2], bump: .5, bare: '#e0b585' }), dark: metal({ color: '#2c2827', roughness: .42, casting: 1 }), bolt: metal({ color: '#d2a06a', roughness: .24 }), cap: metal({ color: '#a9a1a0', roughness: .2, brush: 1 }), glow: glowMat(hue, 2.6), gem: new THREE.MeshPhysicalMaterial({ color: paint, emissive: hue, emissiveIntensity: .9, roughness: .12, clearcoat: 1, flatShading: true }), rubber: metal({ color: '#241c1a', metalness: 0, roughness: .8 }) };
  if (w === 'stormslag') return { ring: metal({ color: '#dfe8e8', roughness: .07, wear: 1 }), over: metal({ color: paint, roughness: .22, metalness: .05, clearcoat: 1, clearcoatRoughness: .03 }), plate: metal({ color: '#8fa3a4', roughness: .24 }), disc: metal({ color: '#eef4f3', roughness: .13, brush: 1, rep: [1, 2], bump: .35 }), dark: metal({ color: '#17383b', roughness: .18, clearcoat: 1 }), bolt: metal({ color: '#f3f7f6', roughness: .1 }), cap: metal({ color: '#cfdcdc', roughness: .08 }), glow: glowMat(hue, 2.2), gem: new THREE.MeshPhysicalMaterial({ color: hue, emissive: hue, emissiveIntensity: .35, roughness: .03, clearcoat: 1, flatShading: true, metalness: .1 }), rubber: metal({ color: '#12292b', metalness: 0, roughness: .6 }) };
  return { ring: metal({ color: '#c3c8cf', roughness: .24, brush: 1, rep: [2, 2], bump: .25 }), over: metal({ color: paint, metalness: 0, roughness: .3, clearcoat: 1, clearcoatRoughness: .05 }), plate: metal({ color: '#f3f1ea', metalness: 0, roughness: .35, clearcoat: 1, clearcoatRoughness: .08 }), disc: metal({ color: '#d4d8df', roughness: .2, brush: 1, rep: [1, 2], bump: .35 }), dark: metal({ color: '#20304a', metalness: .2, roughness: .32, clearcoat: 1 }), bolt: metal({ color: '#e8eaee', roughness: .16 }), cap: metal({ color: '#ffffff', metalness: 0, roughness: .25, clearcoat: 1 }), glow: glowMat(hue, 1.15), gem: new THREE.MeshPhysicalMaterial({ color: hue, emissive: hue, emissiveIntensity: .18, roughness: .04, clearcoat: 1, flatShading: true }), rubber: metal({ color: '#1b2433', metalness: 0, roughness: .7 }) };
}

/* ---------- de tol ---------- */
const saw = (th, n, p, drop = .1) => { const x = frac(th * n / TAU); return x < 1 - drop ? pow(x / (1 - drop), p) : 1 - sm(0, 1, (x - 1 + drop) / drop); };
const lobe = (th, n, q = 1) => pow(.5 + .5 * cos(th * n), q);
const facet = (th, n) => cos(PI / n) / cos(((th % (TAU / n)) + TAU / n) % (TAU / n) - PI / n);
const FORM = {
  aanval: { n: 3, R: th => .8 + .46 * saw(th, 3, 1.7, .13), H: (th, t) => .27 + .15 * saw(th, 3, 1.6, .13) * sm(.1, .7, t) - .16 * sm(.78, 1, t), over: th => .62 + .3 * saw(th + .18, 3, 1.4, .16), tw: .28, tip: 'plat' },
  verdediging: { n: 6, R: th => 1.0 + .13 * sm(.22, .5, lobe(th, 6)), H: (th, t) => .33 + .1 * sm(.25, .6, lobe(th, 6)) * sm(.35, .6, t) - .06 * sm(.88, 1, t), over: th => .66 + .15 * sm(.3, .5, lobe(th + PI / 6, 6)), tw: 0, tip: 'bal' },
  uithouding: { n: 9, R: th => 1.12 + .03 * lobe(th, 9, 2), H: (th, t) => .2 + .13 * sm(.55, .85, t) - .1 * sm(.9, 1, t) - .05 * lobe(th * 1, 9) * (1 - sm(.4, .6, t)), over: th => .68 + .1 * lobe(th, 3, .6), tw: .5, tip: 'naald' },
  balans: { n: 4, R: th => { const s = frac(th * 2 / TAU) < .5; return .86 + (s ? .32 * saw(th, 4, 1.5, .14) : .23 * sm(.12, .4, sin(frac(th * 4 / TAU) * PI) * .5)); }, H: (th, t) => .29 + .09 * saw(th, 4, 1.4, .14) * sm(.2, .7, t) - .11 * sm(.82, 1, t), over: th => .6 + .22 * saw(th + .3, 4, 1.2, .2), tw: .14, tip: 'kegel' }
};
// Finished parts are merged per material and cached, so swapping a part costs nothing.
const partCache = new Map();
function bake(group, M) { const by = new Map(), name = m => Object.keys(M).find(k => M[k] === m) || 'plate'; for (const o of group.children) { const k = name(o.material), L = by.get(k) || by.set(k, []).get(k), clean = g => { g = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); return g; }; o.updateMatrix(); if (o.isInstancedMesh) { const m = new THREE.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); L.push(clean(o.geometry).applyMatrix4(m)); } } else L.push(clean(o.geometry).applyMatrix4(o.matrix)); } return [...by].map(([k, L]) => [k, mergeGeometries(L)]); }
export const SLOTS = [['punt', 'Punt'], ['hoogtestuk', 'Hoogtestuk'], ['schijf', 'Gewichtsschijf'], ['frame', 'Frame'], ['slagring', 'Slagring'], ['kern', 'Kern']];
const LIFT = { punt: 0, hoogtestuk: .42, schijf: .9, frame: 1.36, slagring: 1.86, kern: 2.5 };
function sigil(arch) { const s = [], P = f => { const a = new THREE.Shape(); f(a); s.push(a); };
  if (arch === 'aanval') for (let i = 0; i < 3; i++) { const b = i * TAU / 3, p = (r, a) => [r * cos(a + b), r * sin(a + b)]; P(a => { a.moveTo(...p(.05, 0)); a.quadraticCurveTo(...p(.17, .1), ...p(.235, .95)); a.quadraticCurveTo(...p(.13, .85), ...p(.05, 1.4)); a.closePath(); }); }
  if (arch === 'verdediging') P(a => { for (let i = 0; i <= 6; i++) { const q = i / 6 * TAU + PI / 6; i ? a.lineTo(.22 * cos(q), .22 * sin(q)) : a.moveTo(.22 * cos(q), .22 * sin(q)); } const h = new THREE.Path(); for (let i = 6; i >= 0; i--) { const q = i / 6 * TAU + PI / 6; i === 6 ? h.moveTo(.13 * cos(q), .13 * sin(q)) : h.lineTo(.13 * cos(q), .13 * sin(q)); } a.holes.push(h); });
  if (arch === 'uithouding') { P(a => { a.absarc(0, 0, .22, .5, TAU - .3, false); a.absarc(0, 0, .15, TAU - .3, .5, true); }); P(a => a.absarc(0, 0, .065, 0, TAU)); }
  if (arch === 'balans') for (let i = 0; i < 2; i++) P(a => { const b = i * PI; a.absarc(0, 0, .22, b + .15, b + PI - .5, false); a.quadraticCurveTo(.02 * cos(b), .02 * sin(b), .1 * cos(b + .15), .1 * sin(b + .15)); a.closePath(); });
  return s; }
// a personal finish: one colour for the painted parts, the light seams and the gem
// The five engraved finishes share one shader variant, warmed with Black Ice.
const engravings = { '#e8eef0': [12,0], '#d9a514': [5,3], '#05080a': [9,-2], '#092f4c': [4,5], '#b88b08': [7,1] };
function engrave(mat, ink, pattern) {
  const wear = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'wear-inlay';
  mat.onBeforeCompile = shader => {
    wear(shader);
    shader.uniforms.uInk = { value: ink };
    shader.uniforms.uCut = { value: new THREE.Vector2(...pattern) };
    shader.fragmentShader = 'uniform vec3 uInk; uniform vec2 uCut;\n' + shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      float radius = length(vOP.xz);
      float phase = atan(vOP.z,vOP.x+.00001)*uCut.x*.159155 + radius*uCut.y + vOP.y*.7;
      float cut = abs(fract(phase)-.5);
      float edge = max(.01,fwidth(phase));
      float line = 1.-smoothstep(.028,.028+edge,min(cut,abs(cut-.14)*1.8));
      line *= (1.-smoothstep(.1,.32,edge))*smoothstep(.26,.55,radius);
      diffuseColor.rgb = mix(diffuseColor.rgb,uInk,line);
      totalEmissiveRadiance += uInk * line * .78;
      roughnessFactor = mix(roughnessFactor,.24,line);`);
  };
}
export const paintOf = s => { if (!s) return null; const [o, g, m] = String(s).split('|'); return { o, g: g || o, m: m ? +m : null }; };
function finish(M, c) { const p = paintOf(c); if (!p) return M; const k = new THREE.Color(p.o), h = new THREE.Color(p.g), legendary = (p.m || 0) >= .9; M.over.color.copy(k); if (p.m !== null) { M.over.metalness = p.m; M.over.roughness = Math.min(M.over.roughness, .055 + (1 - p.m) * .18); M.over.clearcoat = 1; M.over.clearcoatRoughness = .035; }
  // Premium finishes read as layered lacquer under the storm lights, while the rest stays factory metal.
  if (M.over.iridescence !== undefined && p.m !== null) { M.over.iridescence = .34 + p.m * .38; M.over.iridescenceIOR = 1.42; M.over.iridescenceThicknessRange = [120, 420]; }
  if (legendary) {
    const pattern = engravings[p.o] || [6, 2];
    M.ring.color.lerp(k,.74); M.plate.color.lerp(k,.84); M.disc.color.lerp(k,.64);
    M.cap.color.copy(h); M.bolt.color.lerp(h,.75); M.dark.color.lerp(k,.35);
    for (const mat of [M.ring,M.over,M.plate,M.disc]) {
      mat.metalness = .82; mat.roughness = .14; mat.clearcoat = 1; mat.clearcoatRoughness = .045;
      engrave(mat,h,pattern);
    }
  }
  M.glow.color.copy(h).lerp(new THREE.Color('#fff'), .25).multiplyScalar(2.5); M.gem.color.copy(p.g === p.o ? k : h); M.gem.emissive.copy(h); M.gem.emissiveIntensity = Math.max(M.gem.emissiveIntensity || 0, .55); return M; }
export function buildTop(world, arch, own) {
  const U = own ? { value: 0 } : wearUniform; WU = U;
  const B = typeof arch === 'string' ? Object.fromEntries(SLOTS.map(([s]) => [s, arch])) : arch, only = own && own.only, lib = {}, mt = a => lib[a] ??= finish(mats(world, a), B.fin);
  const O = new THREE.Group(), G = new THREE.Group(), parts = {}; let M, F; const q0 = Q, fresh = [], pick = s => { arch = B[s]; F = FORM[arch]; M = mt(arch); if (only && only !== s) return false; const c = partCache.get(q0 + world + s + arch); if (c) { put(s, c); return false; } fresh.push([s, arch]); return true; }, put = (s, c) => { for (const [k, g] of c) { const m = new THREE.Mesh(g, mt(B[s])[k]); m.castShadow = m.receiveShadow = true; m.userData.k = k; parts[s].add(m); } }; O.add(G); G.scale.y = 1.16; G.position.y = .157; O.userData = { world, arch: B.slagring, build: B, parts, wear: U, inner: G }; WU = wearUniform;
  for (const [s] of SLOTS) { parts[s] = new THREE.Group(); parts[s].name = s; G.add(parts[s]); }
  const add = (slot, geo, mat) => { const m = geo.isObject3D ? geo : new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parts[slot].add(m); return m; };
  const crisp = world === 'stormslag', chunky = world === 'smeltkern', clean = world === 'zenit';
  // punt
  if (pick('punt')) {
  const tips = { plat: [[0, -.98], [.15, -.98], [.18, -.955], [.18, -.86], [.15, -.83], [.17, -.8]], bal: [[0, -.98], [.06, -.972], [.115, -.94], [.14, -.89], [.13, -.84], [.1, -.81], [.15, -.79]], naald: [[0, -.98], [.02, -.965], [.035, -.9], [.06, -.86], [.11, -.83], [.12, -.8]], kegel: [[0, -.98], [.04, -.972], [.12, -.87], [.15, -.85], [.15, -.81]] };
  const tp = tips[F.tip]; add('punt', lathe(tp), F.tip === 'plat' ? M.rubber : M.bolt);
  add('punt', lathe([[tp.at(-1)[0] - .03, -.82], [.2, -.8], [.22, -.78], [.22, -.75], [.27, -.73], [.31, -.68], [.31, -.64], [.28, -.62], [.0, -.62]]), M.over);
  add('punt', polarSolid({ R: th => .335 + .018 * (sin(th * 24) > 0 ? 1 : -1), r0: .2, top: () => -.625, bot: () => -.7, n: 384, k: 2, bev: .01 }), M.dark);
  }
  // hoogtestuk
  if (pick('hoogtestuk')) { const wd = { aanval: .0, verdediging: .07, uithouding: -.05, balans: .03 }[arch];
  add('hoogtestuk', lathe([[.0, -.62], [.27, -.62], [.3 + wd, -.6], [.3 + wd, -.54], [.25 + wd, -.51], [.25 + wd, -.46], [.33 + wd, -.42], [.36 + wd, -.39], [.36 + wd, -.34], [.31, -.31], [.0, -.31]]), M.cap);
  add('hoogtestuk', polarSolid({ R: th => arch === 'aanval' ? .38 + .13 * saw(th, 3, 1.4, .15) : arch === 'verdediging' ? .54 - .05 * sm(.45, .6, lobe(th, 6)) : arch === 'uithouding' ? .37 : .46 - .09 * sm(.45, .6, lobe(th, 4)), r0: .22, top: () => -.425, bot: () => -.52, n: 240, k: 3, bev: .018 }), M.over);
  add('hoogtestuk', curveTube(() => .305 + wd, -.485, .012, M.glow));
  if (arch !== 'uithouding') add('hoogtestuk', bolts(arch === 'aanval' ? 3 : arch === 'balans' ? 4 : 6, .37 + wd, -.43, .032, M.bolt, 6, PI / 5)); }
  // gewichtsschijf
  if (pick('schijf')) { const s = polarShape(th => .9 + (arch === 'uithouding' ? .07 : 0)), n = arch === 'aanval' ? 3 : arch === 'balans' ? 4 : 6; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU / n; s.holes.push(kidney(.42, .66, a + w * .13, a + w * .87)); }
    add('schijf', plate(s, .13, -.3, .022), M.disc); const e = arch === 'uithouding' ? .07 : 0;
    add('schijf', lathe([[.72, -.3], [.74, -.335], [.88 + e, -.335], [.93 + e, -.31], [.95 + e, -.26], [.95 + e, -.2], [.92 + e, -.155], [.86 + e, -.13], [.74, -.13], [.72, -.16]], 160), M.disc);
    add('schijf', lathe([[.955 + e, -.262], [.968 + e, -.255], [.968 + e, -.21], [.955 + e, -.203]], 160), M.over);
    add('schijf', bolts(n * 2, .81 + e, -.128, .034, M.bolt, 6, .2)); }
  // frame
  if (pick('frame')) {
  add('frame', plate(polarShape(th => crisp ? .86 * facet(th, F.n * 2) + .03 : .78 + .07 * sm(.4, .6, lobe(th, F.n * 2))), .1, -.12, .02), M.plate);
  add('frame', polarSolid({ R: th => .74 + .045 * (sin(th * 36) > .1 ? 1 : 0), r0: .3, top: () => .03, bot: () => -.05, n: 432, k: 2, bev: .01 }), M.dark);
  add('frame', curveTube(() => .79, -.015, .014, M.glow));
  }
  // slagring
  if (pick('slagring')) {
    const step = crisp ? (t => Math.round(t * 5) / 5 * .4 + t * .6) : (t => t);
  const H = (th, t) => { let y = F.H(th, step(t)); y -= .028 * (sm(.4, .415, t) - sm(.45, .465, t)); if (!chunky) y -= .02 * (sm(.7, .71, t) - sm(.73, .74, t)); return y; };
  add('slagring', polarSolid({ R: F.R, r0: .46, top: H, bot: (th, t) => .02 + .13 * sm(.6, 1, t), n: 720, k: 40, bev: chunky ? .032 : .016, twist: F.tw, crease: crisp ? .32 : .5 }), M.ring);
  add('slagring', polarSolid({ R: F.over, r0: .34, top: (th, t) => { const q = lobe(th + .5 * t + .5, F.n * 2), rib = sm(.55, .66, q) * sm(.3, .36, t) * (1 - sm(.8, .86, t)), slot = sm(.9, .95, lobe(th + .5 * t + .5 + PI / F.n / 2, F.n * 2)) * sm(.38, .43, t) * (1 - sm(.7, .75, t)); return .4 + .06 * (1 - t) - .05 * sm(.8, 1, t) + .024 * rib - .07 * slot - .014 * (sm(.87, .885, t) - sm(.91, .925, t)); }, bot: () => .2, n: 720, k: 34, bev: .024, twist: F.tw * .6, crease: .45 }), M.over);
  if (arch !== 'verdediging') { const n = F.n * 4, bl = new THREE.InstancedMesh(new THREE.BoxGeometry(.05, .13, .06), M.plate, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = i / n * TAU + .1, r = F.R(a) * (F.n === 3 || F.n === 4 ? .97 : 1.0) - .0, q = a + F.tw; o.position.set(r * cos(q), .13, r * sin(q)); o.rotation.y = -q; o.updateMatrix(); bl.setMatrixAt(i, o.matrix); } add('slagring', bl); }
  // lichtnaad langs het blad
  add('slagring', curveTube(th => F.over(th) + .035, th => H(th, clamp((F.over(th) + .035 - .46) / (F.R(th) - .46))) + .004, chunky ? .012 : .01, M.glow, 0, TAU, F.tw * .5));
  if (arch === 'verdediging') { add('slagring', bolts(6, .99, .4, .085, M.over, 6)); add('slagring', bolts(6, .99, .455, .045, M.bolt, 6)); } else add('slagring', bolts(F.n, arch === 'uithouding' ? .86 : .74, arch === 'uithouding' ? .22 : .3, .05, M.bolt, 6, .28));
  if (arch === 'uithouding') add('slagring', lathe([[1.135, .05], [1.17, .07], [1.18, .13], [1.17, .2], [1.13, .23]], 200), M.over);
  if (arch === 'aanval' || arch === 'balans') { // gelaagde tanden onder het blad
    add('slagring', polarSolid({ R: th => F.R(th - .16) * .965, r0: .5, top: () => .1, bot: () => -.03, n: 540, k: 5, bev: .018, twist: F.tw * .6 }), M.plate); }
  }
  // kern
  if (pick('kern')) {
  add('kern', lathe([[.0, .3], [.36, .3], [.4, .34], [.4, .43], [.37, .475], [.32, .495], [.29, .48], [.28, .44], [.0, .44]]), M.cap);
  add('kern', polarSolid({ R: th => .425 + .03 * sm(.6, .75, lobe(th, F.n < 5 ? F.n * 2 : F.n)), r0: .33, top: () => .44, bot: () => .33, n: 360, k: 3, bev: .015 }), M.dark);
  { const g = new THREE.CylinderGeometry(.2, .285, .075, clean ? 12 : 8, 1).toNonIndexed(); g.computeVertexNormals(); g.translate(0, .475, 0); add('kern', g, M.gem); add('kern', curveTube(() => .3, .487, .011, M.glow)); }
  add('kern', plate(sigil(arch).length ? sigil(arch) : [], .04, .505, .008), M.cap); }
  for (const [s, a] of fresh) { const c = bake(parts[s], mt(a)); partCache.set(q0 + world + s + a, c); parts[s].clear(); put(s, c); }
  // Workshop only. Give worn parts independent uniforms, preserving the
  // shared geometry and the selected paint, lights and gem.
  for (const [slot, surface] of Object.entries(own?.surfaces || {})) {
    if (!surface || (surface.material === 'steel' && surface.wear === 1)) continue;
    WU = { value: 1 - surface.wear };
    const palette = finish(mats(world, B[slot]), B.fin);
    WU = wearUniform;
    for (const mesh of parts[slot].children) {
      const k = mesh.userData.k, m = mesh.material = palette[k];
      if (!['ring', 'plate', 'cap', 'disc', 'bolt', 'dark', 'rubber'].includes(k)) continue;
      if (surface.material === 'brass') m.color.set('#e5ac50');
      if (surface.material === 'titanium') m.color.set('#929fea');
      if (surface.material === 'polymer') {
        m.color.set('#38bbae'); m.metalness = .08; m.roughness = .45;
      }
    }
  }
  return O;
}
export function explode(top, k) { for (const s in LIFT) top.userData.parts[s].position.y = LIFT[s] * k; }

/* ---------- launcher ---------- */
export function buildLauncher(world, arch) { const G = new THREE.Group(), M = mats(world, arch), add = (g, m, f) => { const o = g.isObject3D ? g : new THREE.Mesh(g, m); f && f(o); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  add(polarSolid({ R: th => .78 + .06 * sm(.5, .6, lobe(th, 6)), r0: .3, top: (t, r) => .22 - .08 * sm(.75, 1, r), bot: () => -.14, n: 360, k: 14, bev: .03 }), M.plate);
  add(polarSolid({ R: () => .6, r0: .22, top: (t, r) => .3 - .05 * r, bot: () => .1, n: 200, k: 8, bev: .025 }), M.over); add(curveTube(() => .66, .2, .016, M.glow)); add(bolts(6, .7, .19, .05, M.bolt, 6, PI / 6));
  add(lathe([[0, -.42], [.16, -.42], [.2, -.38], [.2, -.2], [.34, -.14]]), M.dark); add(lathe([[0, .2], [.2, .2], [.22, .3], [.18, .36], [0, .36]]), M.cap);
  const hs = new THREE.Shape(); hs.moveTo(-.2, 0); hs.lineTo(.2, 0); hs.quadraticCurveTo(.26, .7, .19, 1.35); hs.quadraticCurveTo(0, 1.46, -.19, 1.35); hs.quadraticCurveTo(-.26, .7, -.2, 0); add(plate(hs, .3, -.14, .05), M.dark, o => { o.rotation.y = -PI / 2 * 1; o.position.x = .7; });
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(.07, .33, .4), M.over, o => o.position.set(1.05 + i * .15, .01, 0));
  const c = new THREE.Shape(); c.moveTo(-2.3, -.05); for (let i = 0; i < 34; i++) { const x = -2.3 + i * .07; c.lineTo(x, -.05); c.lineTo(x + .02, -.11); c.lineTo(x + .05, -.11); } c.lineTo(.1, -.05); c.lineTo(.1, .05); c.lineTo(-2.3, .05); const cord = new THREE.Group(); G.add(cord); G.userData.cord = cord; cord.add(add(plate(c, .06, .0, .008), M.bolt, o => o.position.z = .45));
  const ring = add(new THREE.TorusGeometry(.2, .06, 20, 60), M.over, o => { o.rotation.x = PI / 2; o.position.set(-2.5, .03, .45); o.scale.set(1, 1.5, 1); }); cord.add(ring); return G; }

/* ---------- kom ---------- */
let shape = null; export const setBowlShape = f => { shape = f; }; // an arena may reshape the bowl: f(r, standard height)
export const WIDE = 1.26, BOWL0 = r => { const y = .052 * r * r + .02 * pow(max(0, r - 2.2), 2); return shape ? shape(r, y) : y; }, BOWL = r => BOWL0(r / WIDE);
function bowlTex(world) { return canvasTex('bowl' + world, 2048, 2048, (g, w) => { const r = rng(9), C = w / 2, u = C / 4.3, ring = (R, lw, c, a0 = 0, a1 = TAU) => { g.strokeStyle = c; g.lineWidth = lw * u; g.beginPath(); g.arc(C, C, R * u, a0, a1); g.stroke(); }, fine = (n, a, cs) => { for (let i = 0; i < n; i++) { const R = r() * 4.3, b = r() * TAU; g.globalAlpha = a * r(); ring(R, .004 + r() * .012, cs[r() * cs.length | 0], b, b + .3 + r() * 3); } g.globalAlpha = 1; };
  if (world === 'smeltkern') { g.fillStyle = '#6a605c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.globalAlpha = .3; g.fillStyle = i % 2 ? '#3c3431' : '#857a74'; g.beginPath(); g.arc(C, C, 3.55 * u, a, a + TAU / 12); g.arc(C, C, 2.6 * u, a + TAU / 12, a, true); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#1b1412'; g.lineWidth = .035 * u; g.beginPath(); g.moveTo(C + 1.3 * u * Math.cos(a), C + 1.3 * u * Math.sin(a)); g.lineTo(C + 3.55 * u * Math.cos(a), C + 3.55 * u * Math.sin(a)); g.stroke(); for (const R of [1.5, 2.3, 2.72, 3.42]) { g.fillStyle = '#b9a99c'; g.beginPath(); g.arc(C + R * u * Math.cos(a + .06 / R * 1.6), C + R * u * Math.sin(a + .06 / R * 1.6), .045 * u, 0, TAU); g.fill(); } } fine(1500, .5, ['#b5a79e', '#2a211e', '#2a211e']); const l = g.createRadialGradient(C, C, 0, C, C, 1.3 * u); l.addColorStop(0, '#d0691f'); l.addColorStop(.35, '#7c4a6a'); l.addColorStop(.65, '#4b5c7c'); l.addColorStop(1, 'rgba(60,70,90,0)'); g.globalAlpha = .55; g.fillStyle = l; g.fillRect(0, 0, w, w); g.globalAlpha = 1; }
  else if (world === 'stormslag') { g.fillStyle = '#a9c6c4'; g.fillRect(0, 0, w, w); g.fillStyle = '#1b4a4e'; g.beginPath(); g.arc(C, C, 3.5 * u, 0, TAU); g.arc(C, C, 2.62 * u, 0, TAU, true); g.fill(); fine(2600, .35, ['#e9f7f5', '#2b5a5d', '#5f8c8c']); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, b = i % 6 === 0; g.strokeStyle = b ? '#f5e90a' : '#cfe6e2'; g.lineWidth = (b ? .05 : .018) * u; g.beginPath(); g.moveTo(C + (b ? 2.75 : 3.15) * u * Math.cos(a), C + (b ? 2.75 : 3.15) * u * Math.sin(a)); g.lineTo(C + 3.38 * u * Math.cos(a), C + 3.38 * u * Math.sin(a)); g.stroke(); } for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .4; g.fillStyle = '#c3dad7'; g.beginPath(); g.moveTo(C + 2.35 * u * Math.cos(a), C + 2.35 * u * Math.sin(a)); g.lineTo(C + 1.4 * u * Math.cos(a + .2), C + 1.4 * u * Math.sin(a + .2)); g.lineTo(C + 1.4 * u * Math.cos(a - .2), C + 1.4 * u * Math.sin(a - .2)); g.fill(); } }
  else { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, w); g.fillStyle = '#e3271c'; g.beginPath(); g.arc(C, C, 3.5 * u, 0, TAU); g.arc(C, C, 3.05 * u, 0, TAU, true); g.fill(); g.fillStyle = '#1650d8'; g.beginPath(); g.arc(C, C, 2.95 * u, 0, TAU); g.arc(C, C, 2.62 * u, 0, TAU, true); g.fill(); for (let i = 0; i < 24; i += 2) { g.fillStyle = '#f4efe2'; const a = i / 24 * TAU, b = TAU / 24; g.beginPath(); g.arc(C, C, 3.5 * u, a, a + b); g.arc(C, C, 3.05 * u, a + b + .1, a + .1, true); g.fill(); } g.fillStyle = '#ffb300'; g.beginPath(); g.arc(C, C, 1.17 * u, 0, TAU); g.fill(); g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(C, C, .95 * u, 0, TAU); g.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.fillStyle = '#d9d2bf'; g.beginPath(); g.moveTo(C + 1.35 * u * Math.cos(a), C + 1.35 * u * Math.sin(a)); g.lineTo(C + 2.4 * u * Math.cos(a + .16), C + 2.4 * u * Math.sin(a + .16)); g.lineTo(C + 2.4 * u * Math.cos(a - .1), C + 2.4 * u * Math.sin(a - .1)); g.fill(); } fine(500, .3, ['#8d8774', '#ffffff']); } }, true); }
export function buildArena(world) {
  const G = new THREE.Group(), W = WORLDS[world], c = world === 'smeltkern', s = world === 'stormslag', add = (g, m, o) => { const x = g.isObject3D ? g : new THREE.Mesh(g, m); x.receiveShadow = true; G.add(x); return x; };
  const bt = bowlTex(world), floor = metal(c ? { color: '#ffffff', roughness: .44, wear: 0 } : s ? { color: '#64807f', roughness: .46, wear: 0 } : { color: '#ffffff', metalness: 0, roughness: .3, clearcoat: .8, clearcoatRoughness: .1, wear: 0 }); floor.map = bt; if (!(!c && !s)) { floor.bumpMap = bt; floor.bumpScale = c ? 3 : .6; }
  const edge = c ? metal({ color: '#36302e', roughness: .4, casting: 1, rep: [8, 2], bump: 1.2, wear: 0 }) : s ? metal({ color: '#dbe6e5', roughness: .1, wear: 0 }) : metal({ color: '#1650d8', metalness: 0, roughness: .3, clearcoat: 1, wear: 0 });
  const trim = c ? metal({ color: '#b8773c', roughness: .28, brush: 1, wear: 0 }) : s ? metal({ color: '#17383b', roughness: .2, clearcoat: 1, wear: 0 }) : metal({ color: '#f7f4ec', metalness: 0, roughness: .28, clearcoat: 1, wear: 0 });
  const glow = glowMat(W.hue.aanval, c ? 2.4 : s ? 2 : 1), p = []; for (let i = 0; i <= 60; i++) { const r = 4.3 * i / 60; let y = BOWL0(r); for (const g of [1.25, 2.5, 3.6]) y -= .035 * (sm(g - .05, g - .03, r) - sm(g + .03, g + .05, r)); p.push([r, y]); }
  const q = []; for (const v of p) q.push(v); for (const g of [1.25, 2.5, 3.6]) for (const d of [-.05, -.03, .03, .05]) q.push([g + d, BOWL0(g + d) - (abs(d) < .04 ? .035 : 0)]); q.sort((a, b) => a[0] - b[0]);
  { const b = lathe(q.reverse(), 200, .35), P = b.attributes.position, U = b.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, .5 + P.getX(i) / 8.6, .5 + P.getZ(i) / 8.6); add(b, floor); } const y = BOWL0(4.3);
  for (const g of [2.5]) add(curveTube(() => g, BOWL0(g) - .03, .022, glow));
  add(lathe([[4.3, y], [4.34, y + .3], [4.42, y + .36], [4.6, y + .36], [4.7, y + .3], [4.72, y + .1], [5.5, y + .02], [5.7, y - .1], [5.8, y - 1.6]].reverse(), 200), edge);
  const n = c ? 12 : s ? 16 : 10; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU / n * .42, sh = new THREE.Shape(); sh.absarc(0, 0, 5.35, a - w, a + w, false); sh.absarc(0, 0, 4.5, a + w * .92, a - w * .92, true); sh.closePath(); const m = add(plate(sh, c ? .3 : .22, y + .22, .05), (world === 'zenit' && i % 2) ? edge : trim); m.castShadow = true; }
  add(bolts(n * 2, 5.05, y + (c ? .51 : .43), .1, edge)); add(curveTube(() => 4.36, y + .2, .03, glow));
  G.userData.rods = []; if (s) for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, m = new THREE.Group(), h = 4.2 + (i % 2) * 1.4; m.position.set(10.5 * cos(a), -1, 10.5 * sin(a)); m.userData.a = a; (G.userData.rodM ??= []).push(m); const L = (g, mt) => { const o = new THREE.Mesh(g, mt); o.castShadow = false; m.add(o); };
    L(lathe([[0, 0], [.62, 0], [.62, .5], [.42, .7], [.34, 1.3], [.26, h - .5], [.36, h - .4], [.36, h - .2], [.1, h], [.05, h + 1.1], [0, h + 1.15]], 28), edge); for (let k = 0; k < 4; k++) L(lathe([[.3, 1.7 + k * .55], [.55, 1.75 + k * .55], [.55, 1.87 + k * .55], [.3, 1.95 + k * .55]], 28), trim); L(new THREE.TorusGeometry(.4, .035, 8, 40).rotateX(PI / 2).translate(0, h - .3, 0), glow); G.add(m); G.userData.rods.push([10.5 * cos(a), h - .85, 10.5 * sin(a)]); }
  for (const g of [...G.userData.rodM || []]) { const c = [], by = new Map(); g.children.forEach(o => { const L = by.get(o.material) || by.set(o.material, []).get(o.material); let q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; q = q.clone(); L.push(q); }); g.clear(); by.forEach((L, m) => g.add(new THREE.Mesh(mergeGeometries(L), m))); } G.scale.set(WIDE, 1, WIDE); G.userData.rods = G.userData.rods.map(p => [p[0] * WIDE, p[1], p[2] * WIDE]); return G;
}

/* ---------- omgeving en licht ---------- */
function gradTex(key, stops) { return canvasTex(key, 4, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); }, true); }
function envScene(world) { const S = new THREE.Scene(), W = WORLDS[world]; const b = (c, i, s, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(...p); m.lookAt(0, 0, 0); S.add(m); };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: gradTex('env' + world, world === 'smeltkern' ? [[0, '#241a18'], [.45, '#3a1a10'], [.55, '#7a2c10'], [.7, '#1a0d08'], [1, '#070403']] : world === 'stormslag' ? [[0, '#a9c9ca'], [.42, '#6f9b9c'], [.5, '#dff3ee'], [.54, '#14393d'], [1, '#061a1d']] : [[0, '#3f9bee'], [.4, '#a9dbf7'], [.5, '#fffaf0'], [.54, '#d9c7a4'], [1, '#8d7f6a']]) })); S.add(dome);
  if (world === 'smeltkern') { b('#ff8a3c', 14, [7, 3, .2], [-9, 1.5, -7]); b('#ffe9d2', 20, [6, 5, .2], [5, 10, 4]); b('#dfe6ff', 6, [8, 2, .2], [-3, 11, 6]); b('#ffd0a0', 5, [6, 1, .2], [0, 4, 12]); b('#ff5a1c', 7, [2, 7, .2], [11, 1, -2]); b('#cfe0ff', 3.2, [1.2, 9, .2], [-10, 4, 7]); b('#000', 1, [6, 3, .2], [2, 9, -7]); }
  else if (world === 'stormslag') { b('#f2ffff', 9, [9, 3, .2], [-4, 11, 3]); b('#e8ffff', 7, [1, 9, .2], [10, 4, 3]); b('#0a2225', 1, [10, 5, .2], [0, 6, -11]); b('#e9ff80', 6, [1, 6, .2], [8, 3, -8]); b('#08201f', 1, [3, 8, .2], [-11, 3, 2]); b('#dff', 5, [6, .7, .2], [0, 4, 12]); }
  else { b('#fff6e0', 16, [4, 4, .2], [6, 12, 4]); b('#ffffff', 4, [9, 3, .2], [-9, 7, -4]); b('#0f3f8f', .8, [8, 3, .2], [0, 3, -13]); b('#ffffff', 3.5, [1.2, 8, .2], [11, 3, 5]); b('#24405f', .8, [4, 5, .2], [-11, 2, 6]); }
  return S; }
function backdrop(world) { // geschilderd panorama, bewust zacht als bij scherptediepte
  const t = canvasTex('bg' + world, 3072, 1024, (g, w, h) => { g.scale(3, 2); w = 1024; h = 512; const r = rng(world.length * 13), G = (x0, y0, x1, y1, st) => { const l = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([p, c]) => l.addColorStop(p, c)); return l; }, blob = (x, y, R, c, a) => { for (const d of [-w, 0, w]) { const l = g.createRadialGradient(x + d, y, 0, x + d, y, R); l.addColorStop(0, c); l.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = l; g.fillRect(x + d - R, y - R, 2 * R, 2 * R); } g.globalAlpha = 1; };
    if (world === 'smeltkern') { g.fillStyle = G(0, 0, 0, h, [[0, '#0d0706'], [.45, '#2a110a'], [.62, '#6e2409'], [.7, '#2a0f07'], [1, '#0a0504']]); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { const x = i * 128 + 64; blob(x, 285, 120, '#ff6a1f', .55); g.fillStyle = G(0, 200, 0, 330, [[0, '#ff9a45'], [.5, '#ffd9a0'], [1, '#ff6a1a']]); g.beginPath(); g.moveTo(x - 24, 330); g.lineTo(x - 24, 235); g.arc(x, 235, 24, PI, 0); g.lineTo(x + 24, 330); g.fill(); }
      for (let i = 0; i < 16; i++) { const x = i * 64 + 6; g.fillStyle = '#0c0605'; g.fillRect(x, 0, 18, 400); g.fillStyle = 'rgba(255,120,50,.28)'; g.fillRect(x + (i % 2 ? 0 : 15), 180, 3, 170); } g.fillStyle = '#0a0504'; g.fillRect(0, 150, w, 16); g.fillRect(0, 60, w, 12); for (let i = 0; i < 24; i++) { g.fillRect(i * 43, 72, 4, 78); } for (let i = 0; i < 9; i++) blob(r() * w, 60 + r() * 120, 90, '#ff7a30', .1); }
    else if (world === 'stormslag') { g.fillStyle = G(0, 0, 0, h, [[0, '#0d2d32'], [.3, '#2f5c60'], [.5, '#8fb7b3'], [.565, '#d8ebe2'], [.575, '#1d4b50'], [1, '#071d20']]); g.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) { const y = 20 + r() * 210; blob(r() * w, y, 40 + r() * 90, r() < .6 ? '#0b2a2f' : '#9cc4c1', .12 + r() * .2); }
      const bolt = (x, y, L, wd) => { g.strokeStyle = '#f4ffe0'; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < L; i++) { x += (r() - .5) * 26; y += 12 + r() * 10; g.lineTo(x, y); if (r() < .22 && wd > 2) { g.stroke(); const X = x, Y = y; bolt(X, Y, 5, 1.2); g.strokeStyle = '#f4ffe0'; g.lineWidth = wd; g.beginPath(); g.moveTo(X, Y); } } g.stroke(); }; for (const x of [150, 480, 700, 960]) { blob(x, 140, 170, '#e8ffd0', .5); bolt(x, 40, 14, 3.4); }
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(200,235,225,${r() * .25})`; g.fillRect(r() * w, 295 + r() * 80, 20 + r() * 60, 1.5); } }
    else { g.fillStyle = G(0, 0, 0, h, [[0, '#1f78d1'], [.4, '#7cc4f2'], [.56, '#e4f5fb'], [1, '#cfd9d6']]); g.fillRect(0, 0, w, h);
      for (let k = 0; k < 16; k++) { const x = r() * w, y = 70 + r() * 150, s = 18 + r() * 26; for (let i = 0; i < 16; i++) blob(x + (r() - .5) * s * 5, y - r() * s * .9, s * (.7 + r() * .7), '#ffffff', .55); }
      g.fillStyle = '#9fc3dd'; for (let i = 0; i < 26; i++) { const x = i * 41, H = 30 + r() * 60; g.beginPath(); g.moveTo(x - 60, 300); g.lineTo(x, 300 - H); g.lineTo(x + 60, 300); g.fill(); }
      g.fillStyle = '#f7f5ee'; g.fillRect(0, 268, w, 16); g.fillStyle = '#dfe6e8'; g.fillRect(0, 284, w, 60); for (let i = 0; i < 5200; i++) { g.fillStyle = ['#e3271c', '#1650d8', '#ffb300', '#ffffff', '#24405f', '#f2c9a5'][r() * 6 | 0]; g.globalAlpha = .7; g.beginPath(); g.ellipse(r() * w, 290 + (r() * 11 | 0) * 5, 1.1, 1.9, 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
      for (let i = 0; i < 16; i++) { const x = i * 64 + 20; g.fillStyle = '#ffffff'; g.fillRect(x, 170, 3, 100); g.fillStyle = ['#e3271c', '#1650d8', '#ffb300', '#0a9c8d'][i % 4]; g.beginPath(); g.moveTo(x + 3, 172); g.quadraticCurveTo(x + 20, 164, x + 34, 176); g.quadraticCurveTo(x + 18, 186, x + 3, 196); g.fill(); } }
  }, true);
  const c = t.clone(); c.repeat.set(-2, 1); c.needsUpdate = true; const m = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 22, 64, 1, true), new THREE.MeshBasicMaterial({ map: c, side: THREE.BackSide, fog: false, depthWrite: false })); m.position.y = 1.2; m.rotation.y = .35; return m; }
export function buildWorld(renderer, world) {
  const S = new THREE.Scene(), W = WORLDS[world], pm = new THREE.PMREMGenerator(renderer); S.environment = pm.fromScene(envScene(world), .015).texture; S.background = new THREE.Color(W.sky[2]); S.fog = new THREE.Fog(W.fog, 12, 34);
  const bg = backdrop(world); S.add(bg); const arena = buildArena(world); arena.position.y = -.98; S.add(arena);
  const gmat = new THREE.MeshStandardMaterial({ color: world === 'zenit' ? '#d8c9a8' : world === 'stormslag' ? '#16393d' : '#1a100d', roughness: world === 'stormslag' ? .15 : .8, metalness: world === 'stormslag' ? .6 : 0 }), ground = new THREE.Mesh(new THREE.CircleGeometry(24, 64), gmat); ground.rotation.x = -PI / 2; ground.position.y = -1.7; S.add(ground);
  const key = new THREE.DirectionalLight(W.key[0], W.key[1]); key.position.set(...W.key[2]); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: .5, far: 18 }); key.shadow.bias = -.0012; key.shadow.normalBias = .035; key.shadow.radius = 5; S.add(key);
  const rim = new THREE.PointLight(W.rim[0], W.rim[1], 0, 2); rim.position.set(...W.rim[2]); S.add(rim); const under = new THREE.PointLight('#fff', 0, 5, 2); under.position.y = -.4; S.add(under);
  S.userData = { world, arena, key, rim, under, bg, ground }; return S;
}

/* ---------- effecten ---------- */
export function buildAura(color, light, st = {}) { // scherpe, getekende vlammen in lagen. st: tip colour c2, flames f, speed s, height h
  const F = st.f || 1, SP = st.s || 1, H = st.h || 1, C2 = new THREE.Color(st.c2 || color), g = new THREE.Group(), mk = (r0, r1, h, sp, n, a, side) => { h *= H; n = Math.max(2, Math.round(n * F)); sp *= SP; const geo = new THREE.CylinderGeometry(r1, r0, h, 96, 24, true); geo.translate(0, h / 2, 0); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { t: { value: 0 }, k: { value: 0 }, c0: { value: new THREE.Color(color) }, c2: { value: C2 }, n: { value: n }, a: { value: a } },
    vertexShader: 'varying vec2 u;varying float fz;uniform float t,k,n;void main(){u=uv;vec3 p=position;vec4 mv=modelViewMatrix*vec4(p,1.);fz=abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz)));float w=sin(uv.x*6.283*n+t*6.)*.09*uv.y;p.xz*=1.+w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec2 u;varying float fz;uniform float t,k,n,a;uniform vec3 c0,c2;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float N(vec2 p,float w){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float x0=mod(i.x,w),x1=mod(i.x+1.,w);return mix(mix(h(vec2(x0,i.y)),h(vec2(x1,i.y)),f.x),mix(h(vec2(x0,i.y+1.)),h(vec2(x1,i.y+1.)),f.x),f.y);}
    void main(){float w=n*4.;float s=u.x*w+u.y*2.4;float v=.62*N(vec2(s,u.y*2.2-t*2.6),w)+.38*N(vec2(s*2.,u.y*5.-t*4.),w*2.);float d=v*1.15-u.y*1.05;float o=smoothstep(.0,.035,d),i=smoothstep(.2,.24,d),j=smoothstep(.42,.45,d);vec3 c=mix(c0,c2,smoothstep(.15,.85,u.y));vec3 col=mix(c*.8,mix(c*1.15,mix(c,vec3(1.),.62),j),i);float al=o*(.34+.32*i+.2*j)*a*k*smoothstep(0.,.05,u.y)*smoothstep(.12,.55,fz);gl_FragColor=vec4(col,al);\n#include <colorspace_fragment>\n}` }); const o = new THREE.Mesh(geo, m); o.userData.sp = sp; g.add(o); };
  mk(1.2, 1.7, 2.3, 2.4, 5, 1.25, THREE.BackSide); mk(1.0, 1.3, 3.0, -1.7, 4, 1.1, THREE.BackSide); mk(1.05, 1.5, .62, 3.1, 6, .95, THREE.FrontSide); g.position.y = -.8; g.userData.tick = (t, k) => { g.visible = k > .01; g.children.forEach(o => { o.material.uniforms.t.value = t; o.material.uniforms.k.value = k; o.rotation.y = t * o.userData.sp; }); }; g.visible = false; return g; }
export function buildBlur(top) { // bewegingsonscherpte als draaiende schijf
  const W = WORLDS[top.userData.world], c = W.hue[top.userData.arch]; const t = canvasTex('blur' + c, 512, 512, (g, w) => { const r = rng(5); g.translate(w / 2, w / 2); for (let i = 0; i < 110; i++) { const R = 95 + r() * 155, a = r() * TAU, l = .3 + r() * 1.6; g.strokeStyle = r() < .4 ? c : r() < .7 ? '#ffffff' : '#30302f'; g.globalAlpha = .08 + r() * .3; g.lineWidth = 1 + r() * 5; g.beginPath(); g.arc(0, 0, R, a, a + l); g.stroke(); } }, true); const g = new THREE.Group(); for (const [y, s, o] of [[.36, 1.0, .9], [.18, 1.02, .8], [.03, .98, .6]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.62 * s, 2.62 * s), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -PI / 2; m.position.y = y; m.userData.o = o; g.add(m); } g.userData.tick = (t, k) => { g.visible = k > .02; g.children.forEach((m, i) => { m.material.opacity = k * m.userData.o; m.rotation.z = t * (3 + i); }); }; g.visible = false; return g; }
export function buildSparks(color, n = 90) { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color('#fff'), .45).multiplyScalar(2.2) }), n), P = Array.from({ length: n }, () => ({ l: 0 })), r = rng(3), o = new THREE.Object3D(), v = new THREE.Vector3(); m.frustumCulled = false; const zero = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, zero);
  m.userData.emit = (x, y, z, k, dir) => { let c = k; for (const p of P) if (p.l <= 0 && c-- > 0) { const a = dir === undefined ? r() * TAU : dir + (r() - .5) * 1.5, s = 2 + r() * 5; p.x = x; p.y = y; p.z = z; p.vx = cos(a) * s; p.vz = sin(a) * s; p.vy = 1 + r() * 3.6; p.l = p.m = .35 + r() * .6; } };
  m.userData.tick = dt => { P.forEach((p, i) => { if (p.l <= 0) { m.setMatrixAt(i, zero); return; } p.l -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; v.set(p.vx, p.vy, p.vz); const s = v.length(), k = clamp(p.l / p.m); o.position.set(p.x, p.y, p.z); o.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz); o.scale.set(.018 * k, .018 * k, s * .055 * (.4 + k)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }; return m; }
export function makeRenderer(canvas, o = {}) { const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', ...o }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; return r; }
export function setTone(r, world) { r.toneMapping = world === 'smeltkern' ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping; r.toneMappingExposure = WORLDS[world].exposure; }
