// Spectators: painted figures on cards that turn to the camera, a whole stand in one draw call.
// The atlas is drawn once at load. Its colours are not colours but weights: red is shirt, green is skin, blue is hair,
// red with blue is the team accent (scarf, beanie, flag) and red with green is a light in a raised hand.
// So every spectator gets its own shirt, skin, hair and team colour from three instance attributes, at 2 triangles each.
import { THREE as T } from './kit.js';

const COLS = 8, ROWS = 4, CW = 128, CH = 256; // 8 looks, 4 poses: arms down, one arm up, both up, clapping
let atlas = null, quad = null;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

function drawAtlas() {
  const c = document.createElement('canvas'); c.width = COLS * CW; c.height = ROWS * CH; const g = c.getContext('2d');
  const SH = s => `rgb(${255 * s | 0},0,0)`, SK = s => `rgb(0,${255 * s | 0},0)`, HR = s => `rgb(0,0,${255 * s | 0})`, AC = s => `rgb(${255 * s | 0},0,${255 * s | 0})`, LT = 'rgb(255,255,0)', INK = 'rgba(0,0,0,1)';
  const shape = (path, fill, line = 5) => { g.lineJoin = g.lineCap = 'round'; g.lineWidth = line; g.strokeStyle = INK; path(); g.stroke(); path(); g.fillStyle = fill; g.fill(); };
  const rr = (x, y, w, h, r) => () => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const ell = (x, y, rx, ry, a0 = 0, a1 = Math.PI * 2) => () => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a0, a1); };
  const poly = (...p) => () => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
  // an arm as a thick stroke from shoulder to hand, sleeve then hand
  const arm = (x0, y0, x1, y1, light) => { const mx = x0 + (x1 - x0) * .72, my = y0 + (y1 - y0) * .72;
    g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 30; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = SH(.85); g.lineWidth = 23; g.beginPath(); g.moveTo(x0, y0); g.lineTo(mx, my); g.stroke();
    g.strokeStyle = SK(.95); g.lineWidth = 19; g.beginPath(); g.moveTo(mx, my); g.lineTo(x1, y1); g.stroke();
    if (light) { g.fillStyle = INK; g.beginPath(); g.roundRect(x1 - 7, y1 - 22, 14, 20, 3); g.fill(); g.fillStyle = LT; g.beginPath(); g.roundRect(x1 - 5, y1 - 20, 10, 15, 2); g.fill(); } };
  for (let v = 0; v < COLS; v++) for (let p = 0; p < ROWS; p++) {
    g.save(); g.translate(v * CW, p * CH); g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
    const cx = 64, broad = [1, .9, 1.08, .94, 1.04, .88, 1, .96][v], sw = 38 * broad, hy = 92 + (v % 3) * 3, hr = 25 - (v === 5 ? 2 : 0);
    // arms behind the body when raised come first, so the torso overlaps the shoulder joint
    const L = [cx - sw + 6, 142], R = [cx + sw - 6, 142], light = v % 4 === 1;
    if (p === 1) arm(...R, cx + sw + 6, 34, light);
    if (p === 2) { arm(...L, cx - sw - 8, 40); arm(...R, cx + sw + 8, 40, light); }
    // torso: shirt with a darker side, collar, a team scarf on some
    shape(poly(cx - sw, 150, cx - sw + 10, 132, cx + sw - 10, 132, cx + sw, 150, cx + sw + 6, CH + 10, cx - sw - 6, CH + 10), SH(1));
    g.fillStyle = SH(.7); g.beginPath(); g.moveTo(cx + sw * .25, 134); g.lineTo(cx + sw - 10, 132); g.lineTo(cx + sw, 150); g.lineTo(cx + sw + 6, CH); g.lineTo(cx + sw * .4, CH); g.closePath(); g.fill();
    if (v === 2 || v === 6) { g.fillStyle = SH(.55); g.fillRect(cx - 3, 140, 6, 120); } // a zip, for jackets
    if (v % 2 === 0) { shape(rr(cx - 26, 124, 52, 18, 8), AC(1), 4); g.fillStyle = AC(.75); g.fillRect(cx + 6, 134, 13, 46); g.fillStyle = AC(1); g.fillRect(cx + 8, 168, 9, 12); }
    // neck and head
    shape(rr(cx - 9, hy + 14, 18, 22, 4), SK(.8), 4);
    shape(ell(cx, hy, hr * .92, hr), SK(1));
    g.fillStyle = SK(.78); g.beginPath(); g.ellipse(cx + hr * .32, hy + 3, hr * .55, hr * .85, 0, -1.2, 1.6); g.fill();
    // hair styles, a beanie in team colour, a hood
    const top = () => { g.beginPath(); g.ellipse(cx, hy - 4, hr + 3, hr - 1, 0, Math.PI * 1.03, Math.PI * 1.97); g.closePath(); };
    if (v === 0) shape(top, HR(1), 4);
    else if (v === 1) { shape(() => { g.beginPath(); g.ellipse(cx, hy + 6, hr + 6, hr + 12, 0, Math.PI * .95, Math.PI * 2.05); g.lineTo(cx + hr + 4, hy + 34); g.lineTo(cx - hr - 4, hy + 34); g.closePath(); }, HR(1), 4); shape(ell(cx, hy + 6, hr * .82, hr * .78), SK(1), 0); }
    else if (v === 2) shape(() => { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = Math.PI + i / 6 * Math.PI, r = i % 2 ? hr + 4 : hr + 13; g.lineTo(cx + Math.cos(a) * r, hy - 2 + Math.sin(a) * r); } g.closePath(); }, HR(1), 4);
    else if (v === 3) { shape(() => { g.beginPath(); g.ellipse(cx, hy - 6, hr + 2, hr - 4, 0, Math.PI, Math.PI * 2); g.closePath(); }, AC(1), 4); shape(rr(cx - hr - 3, hy - 9, (hr + 3) * 2, 9, 3), AC(.7), 3); shape(ell(cx, hy - hr - 4, 7, 7), AC(1), 3); }
    else if (v === 4) { shape(top, HR(1), 4); shape(ell(cx - hr + 2, hy - 2, 10, 15), HR(.85), 3); shape(ell(cx + hr - 2, hy - 2, 10, 15), HR(.85), 3); }
    else if (v === 5) { shape(top, HR(.9), 4); shape(ell(cx + 4, hy - hr - 4, 11, 10), HR(1), 3); }
    else if (v === 6) { shape(() => { g.beginPath(); g.ellipse(cx, hy + 2, hr + 8, hr + 9, 0, Math.PI * .82, Math.PI * 2.18); g.closePath(); }, SH(.75), 4); shape(ell(cx, hy + 5, hr * .78, hr * .82), SK(1), 0); }
    else { shape(() => { g.beginPath(); g.ellipse(cx, hy - 3, hr + 2, hr - 2, 0, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(cx + hr + 6, hy - 8); g.lineTo(cx - hr - 6, hy - 8); g.closePath(); }, AC(.9), 4); shape(rr(cx - 4, hy - 12, hr + 14, 7, 3), AC(.7), 3); }
    // a face that reads at a glance: two eyes and a mouth that opens when they cheer
    g.fillStyle = INK; const ey = hy + 2; g.beginPath(); g.ellipse(cx - 8, ey, 2.6, 3.6, 0, 0, 7); g.ellipse(cx + 8, ey, 2.6, 3.6, 0, 0, 7); g.fill();
    if (p === 2 || p === 1) { g.beginPath(); g.ellipse(cx, hy + 13, 5, 4.5, 0, 0, 7); g.fill(); } else { g.lineWidth = 2.5; g.strokeStyle = INK; g.beginPath(); g.arc(cx, hy + 9, 5, .3, Math.PI - .3); g.stroke(); }
    // arms in front: down, or clapping
    if (p === 0) { arm(...L, cx - sw - 2, 218); arm(...R, cx + sw + 2, 218); }
    if (p === 1) arm(...L, cx - sw - 2, 218);
    if (p === 3) { arm(...L, cx - 6, 176); arm(...R, cx + 6, 172); }
    g.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t;
}

const SKIN = ['#f3cfb3', '#e5b593', '#c99572', '#9c6b4c', '#6e4a35'], HAIR = ['#141518', '#2b211d', '#4a3a2e', '#d8c483', '#a8b2b4', '#1fa89a', '#e6e9ea', '#141518'];
const col = c => new T.Color(c), mix = (a, b, k) => a.clone().lerp(b, k);
// spots: [x, y, z] per spectator, standing on y. o: pal (shirts), team (accent colours), tint (light colour), fog, fogNear, fogFar
export function crowd(spots, o = {}) {
  atlas ??= drawAtlas();
  quad ??= new T.PlaneGeometry(1, 1).translate(0, .5, 0);
  const U = { map: { value: atlas }, t: o.time || { value: 0 }, e: { value: 0 }, fl: { value: 0 }, tint: { value: col(o.tint || '#ffffff') }, fogC: { value: col(o.fog || '#000') }, fogN: { value: new T.Vector3(o.fogNear ?? 20, o.fogFar ?? 60, 0) } };
  const m = new T.ShaderMaterial({ uniforms: U, side: T.DoubleSide,
    vertexShader: `attribute vec4 sh,hr,ac;uniform float t,e;uniform vec3 fogN;varying vec2 vu;varying vec3 vS,vH,vA,vK;varying float fd,vL,vB,vY;
const vec3 K0=vec3(.95,.81,.70),K1=vec3(.90,.71,.58),K2=vec3(.79,.58,.45),K3=vec3(.61,.42,.30),K4=vec3(.43,.29,.21);
void main(){vec3 C=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float s=length(instanceMatrix[0].xyz),r=sh.w,ph=r*6.283;
vec3 tc=cameraPosition-C;tc.y=0.;vec3 R=normalize(vec3(tc.z,0.,-tc.x));
// pose: calm crowds sit with arms down and clap now and then; a heated crowd jumps with arms up
float clap=step(.9,fract(t*.11+r*7.3)),hot=step(.35,e)*step(.22,r);
float f=hot>.5?(fract(t*(.7+r*.8)+r*3.)<.55?2.:1.):(e>.2&&r<.22?3.:clap*3.);
float j=abs(sin(t*(3.1+r*2.6)+ph))*(.02+.2*e*hot);
vec3 W=C+R*position.x*.56*s+vec3(0.,(position.y*1.12+j)*s,0.);
float v=floor(hr.w*8.+.5),fx=step(.5,fract(r*29.7));vu=vec2((v+mix(uv.x,1.-uv.x,fx))/8.,(3.-f+uv.y)/4.);vY=uv.y;
vS=sh.rgb;vH=hr.rgb;vA=ac.rgb;float k=ac.w*4.;vK=k<1.?mix(K0,K1,k):k<2.?mix(K1,K2,k-1.):k<3.?mix(K2,K3,k-2.):mix(K3,K4,k-3.);
vL=step(.82,fract(r*53.1))*(.35+.65*step(.4,sin(t*(2.+r*3.)+ph*5.)))*(.4+e);vB=.78+.34*fract(r*17.3);
vec4 mv=viewMatrix*vec4(W,1.);fd=smoothstep(fogN.x,fogN.y,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 tint,fogC;uniform float e,fl;varying vec2 vu;varying vec3 vS,vH,vA,vK;varying float fd,vL,vB,vY;
void main(){vec4 m=texture2D(map,vu);if(m.a<.45)discard;float a=min(m.r,m.b),l=min(m.r,m.g);vec3 w=vec3(m.r-a-l,m.g-l,m.b-a);
vec3 c=(w.x*vS+w.y*vK+w.z*vH+a*vA)*vB*mix(.55,1.08,smoothstep(.1,.75,vY))*tint*(1.+e*.25+fl)+l*mix(vK,vec3(1.),vL)*(1.+vL*6.);
gl_FragColor=vec4(mix(c,fogC,fd),1.);${OUT}}` });
  m.name = 'crowd';
  const rnd = o.rng || Math.random, pal = (o.pal || ['#f5e90a', '#6ff0e2', '#ee4f1c', '#e6efec', '#1d6b70', '#94b8b6']).map(col), team = (o.team || ['#f5e90a', '#ee4f1c', '#6ff0e2']).map(col), hair = HAIR.map(col), dark = col('#0e2a2e');
  const n = spots.length, im = new T.InstancedMesh(quad, m, n), A = [new Float32Array(n * 4), new Float32Array(n * 4), new Float32Array(n * 4)], q = new T.Object3D();
  spots.forEach(([x, y, z], i) => { q.position.set(x, y, z); q.scale.setScalar((o.scale ?? 1) * (.9 + rnd() * .2)); q.updateMatrix(); im.setMatrixAt(i, q.matrix);
    // shirts mostly from the arena palette, some dark; supporters wear the team colour
    const sh = rnd() < .2 ? mix(dark, pal[rnd() * pal.length | 0], .25) : pal[rnd() * pal.length | 0].clone().multiplyScalar(.6 + rnd() * .5), hc = hair[rnd() < .1 ? 5 + (rnd() * 2 | 0) : rnd() * 5 | 0], tc = team[rnd() * team.length | 0];
    A[0].set([sh.r, sh.g, sh.b, rnd()], i * 4); A[1].set([hc.r, hc.g, hc.b, (rnd() * 8 | 0) / 8], i * 4); A[2].set([tc.r, tc.g, tc.b, rnd() * .999], i * 4); });
  im.geometry = quad.clone(); ['sh', 'hr', 'ac'].forEach((k, j) => im.geometry.setAttribute(k, new T.InstancedBufferAttribute(A[j], 4)));
  im.frustumCulled = false; im.castShadow = im.receiveShadow = false; let ex = 0;
  im.userData = { cheer: k => { ex = Math.max(ex, k); }, flash: v => { U.fl.value = v; }, tick: (dt, t) => { ex += (.08 - ex) * Math.min(1, dt * .75); U.e.value = Math.min(1, ex); if (t !== undefined) U.t.value = t; } };
  return im;
}
