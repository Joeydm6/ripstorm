// Building blocks for the arenas: sky, water, weather, crowd and bowl. Shared shaders, so every arena reuses the same programs.
import { THREE as T, metal, glowMat, lathe, rng } from '../kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { T, metal, glowMat, lathe, rng };
export const TAU = Math.PI * 2, TIME = { value: 0 }, PS = { value: 400 }, FLASH = { value: 0 };
export const col = c => new T.Color(c), v3 = (...a) => new T.Vector3(...a);
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const NOISE = 'float h21(vec2 q){return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5);}float n2(vec2 q){vec2 i=floor(q),g=fract(q);g=g*g*(3.-2.*g);return mix(mix(h21(i),h21(i+vec2(1,0)),g.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),g.x),g.y);}float fbm(vec2 q){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(q);q=q*2.03+vec2(1.7,9.2);a*=.5;}return s;}';
export function cv(w, h, f, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
// many meshes with one material become one draw call
export function merge(list) { return mergeGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; })); }
export const put = (g, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => { const o = new T.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(1).multiply(typeof s === 'number' ? v3(s, s, s) : s); o.updateMatrix(); return g.applyMatrix4(o.matrix); };
export const std = (c, r = .6, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
export const mesh = (g, m, o = {}) => { const x = new T.Mesh(g, m); x.castShadow = false; x.receiveShadow = !!o.rs; if (o.ro !== undefined) x.renderOrder = o.ro; return x; };
// swaying foliage, flags and vines: the vertex moves more the further it is from its root
export function sway(m, amp = .12, speed = 1.3, axis = 'y') { m.onBeforeCompile = s => { s.uniforms.uT = TIME; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 o0=modelMatrix[3].xyz;
#ifdef USE_INSTANCING
o0+=mat3(modelMatrix)*instanceMatrix[3].xyz;
#endif
float ph=o0.x*.4+o0.z*.3+position.x*.12+position.z*.1;float sw=max(0.,position.${axis});transformed.x+=sin(uT*${speed.toFixed(2)}+ph)*${amp.toFixed(4)}*sw*sw;transformed.z+=cos(uT*${(speed * .8).toFixed(2)}+ph*1.3)*${(amp * .6).toFixed(4)}*sw*sw;`); }; m.customProgramCacheKey = () => 'sway' + amp + speed + axis; return m; }

/* sky dome: gradient, sun, drifting clouds, aurora, stars and lightning glow */
export function sky(o) {
  const u = { t: TIME, f: FLASH, top: { value: col(o.top) }, mid: { value: col(o.mid) }, hor: { value: col(o.hor) }, low: { value: col(o.low || o.hor) }, sunD: { value: v3(...(o.sun || [0, -1, 0])).normalize() }, sunC: { value: col(o.sunC || '#000') }, sunS: { value: o.sunS || .004 }, cov: { value: o.cov ?? 0 }, cs: { value: o.cs || .01 }, cA: { value: col(o.cA || '#000') }, cB: { value: col(o.cB || '#fff') }, aur: { value: o.aur || 0 }, stars: { value: o.stars || 0 }, fl: { value: new T.Vector4(0, 1, 0, 0) }, cy: { value: o.cy ?? .12 } };
  const m = new T.ShaderMaterial({ uniforms: u, side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 vd;void main(){vec4 w=modelMatrix*vec4(position,1.);vd=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vd;uniform float t,f,sunS,cov,cs,aur,stars,cy;uniform vec3 top,mid,hor,low,sunD,sunC,cA,cB;uniform vec4 fl;${NOISE}
    void main(){vec3 d=normalize(vd);float h=d.y;vec3 c=mix(hor,mid,smoothstep(0.,.2,h));c=mix(c,top,smoothstep(.16,.7,h));c=mix(c,low,smoothstep(0.,-.06,h));
    float sd=max(dot(d,sunD),0.);c+=sunC*(pow(sd,5.)*.3+pow(sd,48.)*.7);c+=sunC*smoothstep(1.-sunS,1.-sunS*.5,sd)*5.;
    float a=atan(d.z,d.x);
    if(stars>0.){vec2 g=vec2(a*90.,h*90.);float s=h21(floor(g));c+=stars*step(.985,s)*smoothstep(.04,.3,h)*(.55+.45*sin(t*2.+s*90.))*smoothstep(.45,.05,length(fract(g)-.5));}
    if(aur>0.){float y=h-.09-.05*sin(a*2.+t*.11)-.035*sin(a*5.3-t*.19);float cur=smoothstep(-.03,0.,y)*exp(-max(y,0.)*7.);float rays=.35+.65*n2(vec2(a*34.,t*.3))*n2(vec2(a*9.,t*.12));float pt=smoothstep(.22,.55,fbm(vec2(a*1.6+t*.04,t*.02)));vec3 ac=mix(vec3(.15,1.,.62),vec3(.25,.85,1.),smoothstep(0.,.25,y));c+=ac*cur*rays*pt*aur;c+=vec3(.05,.3,.22)*aur*pt*exp(-abs(y)*4.)*.25;}
    if(cov>0.){vec2 p=d.xz/(h+cy)*1.4+vec2(t*cs,t*cs*.4);float n=fbm(p);float m=smoothstep(cov,cov+.28,n)*smoothstep(-.02,.1,h);float lit=.45+.55*fbm(p*1.8+3.1);vec3 cc=mix(cA,cB,lit)+sunC*pow(sd,3.)*.5*lit;float z=pow(max(dot(d,fl.xyz),0.),6.)*fl.w;cc+=(f*.5+z*2.2)*vec3(1.2,1.4,1.35)*(.4+lit);c=mix(c,cc,m*.94);c+=z*vec3(.5,.6,.6)*(1.-m)*.4;}
    gl_FragColor=vec4(c,1.);${OUT}}` });
  const s = new T.Mesh(new T.SphereGeometry(84, 48, 24), m); s.frustumCulled = false; s.renderOrder = -10; s.userData.u = u; return s;
}

/* water or a sea of clouds, ring shaped around the platform */
export function water(o) {
  const u = { t: TIME, f: FLASH, amp: { value: o.amp ?? .28 }, deep: { value: col(o.deep) }, shal: { value: col(o.shal || o.deep) }, sky: { value: col(o.sky) }, hor: { value: col(o.hor) }, sunD: { value: v3(...(o.sun || [-.5, .6, -.7])).normalize() }, sunC: { value: col(o.sunC || '#8cb3a5') }, foamC: { value: col(o.foamC || '#b8d0cc') }, foam: { value: o.foam ?? 1 }, gl: { value: o.gl || 0 }, cl: { value: o.cl || 0 }, sc: { value: o.sc || 1 }, spd: { value: o.spd || 1 }, bed: { value: o.bed || 0 }, bedC: { value: col(o.bedC || '#000') }, fade: { value: new T.Vector3(...(o.fade || [14, 70, 9])) } };
  const m = new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 p;uniform float t,amp,spd;void main(){p=(modelMatrix*vec4(position,1.)).xyz;float k=amp*smoothstep(60.,22.,length(p.xz));float tt=t*spd;float w=sin(p.x*.55+tt*1.1)+sin(p.z*.42-tt*.9)+.6*sin((p.x+p.z)*.9+tt*1.7);p.y+=w*k;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `varying vec3 p;uniform float t,f,foam,gl,cl,sc,spd,bed;uniform vec3 deep,shal,sky,hor,sunD,sunC,foamC,fade,bedC;${NOISE}
    float H(vec2 q){float tt=t*spd;return n2(q*.7+tt*.3)+.5*n2(q*1.7-tt*.5)+.25*n2(q*4.+tt*.9);}
    void main(){vec2 q=p.xz*sc;float e=.12,a=H(q);vec3 N=normalize(vec3(a-H(q+vec2(e,0)),.24+cl*.5,a-H(q+vec2(0,e))));vec3 V=normalize(cameraPosition-p);float fr=pow(1.-clamp(dot(N,V),0.,1.),4.);float s=pow(max(dot(reflect(-sunD,N),V),0.),40.);float d=length(p.xz);
    vec3 b=mix(shal,deep,smoothstep(fade.z,fade.z*2.4,d));if(bed>0.){float sh=smoothstep(fade.z*2.2,fade.z,d)*bed;b=mix(b,bedC,smoothstep(.55,.72,n2(p.xz*.45))*sh*.8);b+=shal*pow(1.-abs(sin(n2(p.xz*1.3+t*.25)*9.)),6.)*.35*sh;}vec3 c=mix(b,sky,fr);c+=s*sunC*(1.+f*4.);
    float cap=smoothstep(1.2-.15*foam,1.45,a+.25*n2(q*3.1-t*.4))*foam;c=mix(c,foamC,cap*.85);
    float edge=smoothstep(fade.z+2.2,fade.z,d)*(.5+.5*n2(q*2.3+t*.6));c=mix(c,foamC,edge*foam*.55);
    if(gl>0.){float g=pow(max(dot(reflect(-sunD,N),V),0.),300.);c+=sunC*g*gl*step(.55,n2(q*9.+t*1.7))*6.;}
    if(cl>0.){float m=fbm(q*.35+vec2(t*.012,0.));float m2=fbm(q*.9-vec2(t*.02,t*.01));vec3 cc=mix(deep,shal,smoothstep(.3,.75,m*.7+m2*.4));cc+=sunC*pow(max(dot(normalize(vec3(m-.5,1.,m2-.5)),sunD),0.),3.)*.35;c=mix(c,cc,cl);}
    c=mix(c,hor,smoothstep(fade.x,fade.y,d));gl_FragColor=vec4(c*(1.+f*.6),1.);${OUT}}` });
  const g = new T.RingGeometry(o.r0 || 6.6, o.r1 || 84, o.seg || 96, o.rings || 26); g.rotateX(-Math.PI / 2); const w = new T.Mesh(g, m); w.position.y = o.y ?? -2.7; w.userData.u = u; return w;
}

// a quad per instance, filled in by the vertex shader
function quads(n, extra = {}) { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const r = rng(n * 7 + 3), sd = new Float32Array(n * 4).map(r); g.setAttribute('sd', new T.InstancedBufferAttribute(sd, 4)); g.instanceCount = n; for (const k in extra) g.setAttribute(k, extra[k]); return g; }
const blend = (o, m) => { m.transparent = true; m.depthWrite = false; if (o.add) m.blending = T.AdditiveBlending; return m; };
const pm = (o, k) => o[k] ?? 0;
/* streaks: rain, spray or wind, stretched along their velocity and turned to the camera */
export function streaks(o) { const u = { t: TIME, box: { value: v3(...o.box) }, ctr: { value: v3(...(o.ctr || [0, 4, 0])) }, vel: { value: v3(...o.vel) }, len: { value: o.len }, wid: { value: o.wid }, c: { value: col(o.c) }, op: { value: o.op ?? .5 }, fl: FLASH };
  const m = blend(o, new T.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec4 sd;uniform float t,len,wid;uniform vec3 box,ctr,vel;varying vec2 v;void main(){vec3 p=(sd.xyz*2.-1.)*box+vel*t*(.8+.4*sd.w);p=mod(p+box,box*2.)-box+ctr;vec3 ax=normalize(vel);vec3 sd2=normalize(cross(ax,p-cameraPosition));vec3 w=p+ax*len*(position.y-1.)*(.6+.8*sd.w)+sd2*wid*position.x*2.;v=vec2(position.x*2.,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: `uniform vec3 c;uniform float op,fl;varying vec2 v;void main(){float a=v.y*v.y*(1.-v.x*v.x)*op*(1.+fl*1.5);gl_FragColor=vec4(c*(1.+fl*2.),a);${OUT}}` }));
  const s = new T.Mesh(quads(o.n), m); s.frustumCulled = false; s.userData.u = u; return s; }
/* motes: snow, fireflies, pollen and glints as soft points */
export function motes(o) { const n = o.n, g = new T.BufferGeometry(), r = rng(n * 13 + 1); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('sd', new T.BufferAttribute(new Float32Array(n * 4).map(r), 4));
  const u = { t: TIME, ps: PS, size: { value: o.size }, box: { value: v3(...o.box) }, ctr: { value: v3(...(o.ctr || [0, 3, 0])) }, vel: { value: v3(...(o.vel || [0, 0, 0])) }, mode: { value: o.mode || 0 }, c: { value: col(o.c) }, op: { value: o.op ?? 1 }, wan: { value: o.wander ?? 1 } };
  const m = blend(o, new T.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec4 sd;uniform float t,ps,size,mode,wan;uniform vec3 box,ctr,vel;varying float al;void main(){vec3 q=sd.xyz*2.-1.;vec3 p=q*box+vel*t*(.7+.6*sd.w);p+=wan*vec3(sin(t*.7+sd.w*40.),sin(t*.9+sd.w*17.)*.5,cos(t*.6+sd.w*30.))*(mode>.5?1.3:.35);p=mod(p+box,box*2.)-box+ctr;al=mode>.5?pow(.5+.5*sin(t*(1.3+sd.w*2.)+sd.w*60.),4.):1.;vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=size*(.6+.8*sd.w)*ps/max(.5,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform vec3 c;uniform float op,mode;varying float al;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=(mode>.5?exp(-d*d*28.)+smoothstep(.5,0.,d)*.25:smoothstep(.5,.15,d))*al*op;if(a<.004)discard;gl_FragColor=vec4(c*(mode>.5?1.+3.*exp(-d*d*60.):1.),a);${OUT}}` }));
  const p = new T.Points(g, m); p.frustumCulled = false; p.userData.u = u; return p; }
/* cards: big soft billboards for mist, spray and cloud wisps */
export function cards(o) { const u = { t: TIME, box: { value: v3(...o.box) }, ctr: { value: v3(...(o.ctr || [0, 0, 0])) }, vel: { value: v3(...(o.vel || [0, 0, 0])) }, size: { value: o.size }, c: { value: col(o.c) }, op: { value: o.op ?? .3 }, rmin: { value: o.rmin || 0 } };
  const m = blend(o, new T.ShaderMaterial({ uniforms: u, vertexShader: `attribute vec4 sd;uniform float t,size,rmin;uniform vec3 box,ctr,vel;varying vec2 v;varying float al;void main(){vec3 p=(sd.xyz*2.-1.)*box+vel*t*(.6+.8*sd.w);p=mod(p+box,box*2.)-box;float r=length(p.xz);if(r<rmin)p.xz*=rmin/max(r,.01);p+=ctr;al=smoothstep(0.,.25,fract(dot(sd.xyz,vec3(1.))+t*.0))*1.;vec4 mv=viewMatrix*vec4(p,1.);float s=size*(.6+.8*sd.w);float a=sd.w*6.28+t*.05*(sd.x-.5);vec2 c=vec2(position.x,position.y-.5);mv.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*c*s;v=c*2.;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform vec3 c;uniform float op,t;varying vec2 v;varying float al;${NOISE}void main(){float d=length(v);float n=fbm(v*1.6+vec2(t*.05,0.));float a=smoothstep(1.,.2,d)*(.4+.9*n)*op;if(a<.004)discard;gl_FragColor=vec4(c,a);${OUT}}` }));
  const s = new T.Mesh(quads(o.n), m); s.frustumCulled = false; s.userData.u = u; return s; }
/* splashes: rings that open where drops land on the bowl */
export function splashes(o) { const u = { t: TIME, rate: { value: o.rate || 1.6 }, R: { value: o.R || 5.3 }, dep: { value: o.dep || 1 }, c: { value: col(o.c) }, op: { value: o.op ?? .7 } };
  const m = blend({ add: 1 }, new T.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec4 sd;uniform float t,rate,R,dep;varying vec2 v;varying float ph;void main(){float c=t*rate*(.7+.6*sd.w)+sd.z*10.;float k=floor(c);ph=fract(c);float h1=fract(sin(k*12.9898+sd.x*78.233)*43758.5),h2=fract(sin(k*39.346+sd.y*11.135)*43758.5);float r=sqrt(h1)*R,a=h2*6.2832;float q=r/1.26;float y=(.052*q*q+.02*pow(max(0.,q-2.2),2.))*dep-.98+.015;float s=.05+ph*.2;vec2 cn=vec2(position.x,position.y-.5);vec3 p=vec3(cos(a)*r+cn.x*s*2.,y,sin(a)*r+cn.y*s*2.);v=cn*2.;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader: `uniform vec3 c;uniform float op;varying vec2 v;varying float ph;void main(){float d=length(v);float a=(smoothstep(.7,.92,d)*smoothstep(1.,.93,d)+smoothstep(.3,0.,d)*(1.-ph)*1.4)*(1.-ph)*op;if(a<.01)discard;gl_FragColor=vec4(c,a);${OUT}}` }));
  const s = new T.Mesh(quads(o.n), m); s.frustumCulled = false; return s; }

/* crowd: instanced spectators, one draw call, jump when the fight heats up */
let fanG = null;
function fan() { if (fanG) return fanG; const box = (w, h, d, x, y, z, arm) => { const g = new T.CylinderGeometry(w * .42, w * .56, h, 6, 1, arm !== 0).toNonIndexed(); g.scale(1, 1, d / w); g.translate(x, y, z); g.setAttribute('arm', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(arm), 1)); return g; }, head = new T.IcosahedronGeometry(.145, 0).toNonIndexed(); head.translate(0, .83, 0); head.setAttribute('arm', new T.BufferAttribute(new Float32Array(head.attributes.position.count).fill(3), 1));
  return fanG = mergeGeometries([box(.3, .32, .2, 0, .16, 0, 2), box(.38, .4, .22, 0, .5, 0, 0), head, box(.09, .4, .1, -.25, .5, 0, 1), box(.09, .4, .1, .25, .5, 0, 1)]); }
export function crowd(spots, o) { const U = { t: TIME, e: { value: 0 }, tint: { value: col(o.tint || '#fff') }, fogC: { value: col(o.fog || '#000') }, fogN: { value: v3(o.fogNear ?? 20, o.fogFar ?? 60, 0) } };
  const m = new T.ShaderMaterial({ uniforms: U, vertexShader: 'attribute float arm;attribute vec4 c;varying vec3 v;varying float fd;uniform float t,e;uniform vec3 tint,fogN;void main(){vec3 p=position;float ph=c.w*6.28,j=abs(sin(t*(3.2+c.w*2.4)+ph));if(arm>.5&&arm<1.5){float up=smoothstep(.25,.9,e+.25*sin(t*.7+ph*3.));float a=up*2.6+.3*sin(t*5.+ph)*up;float s=sign(p.x);vec2 q=vec2(abs(p.x)-.21,p.y-.68);p.x=s*(.21+q.x*cos(a)-q.y*sin(a)*.35);p.y=.68+q.x*sin(a)*.4-abs(q.y)*-cos(3.14-a);}p.y+=j*(.03+.24*e*step(.25,c.w));vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vec3 N=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);float d=.3+.8*max(dot(N,normalize(vec3(-w.x,6.,-w.z))),0.)+.2*max(N.y,0.);vec3 b=arm>2.5?vec3(.6,.47,.4)*(.6+c.w*.5):arm>1.5?c.rgb*.28:arm>.5?mix(c.rgb,vec3(.55,.45,.38),.3):c.rgb;float gr=dot(b,vec3(.33));b=mix(b,vec3(gr),.3);v=b*d*tint*(1.+e*.3);vec4 mv=viewMatrix*w;fd=smoothstep(fogN.x,fogN.y,-mv.z);gl_Position=projectionMatrix*mv;}',
    fragmentShader: `varying vec3 v;varying float fd;uniform vec3 fogC;void main(){gl_FragColor=vec4(mix(v,fogC,fd),1.);${OUT}}` });
  const r = rng(spots.length + 5), pal = (o.pal || ['#f5e90a', '#6ff0e2', '#ee4f1c', '#e6efec', '#1d6b70', '#94b8b6']).map(col), im = new T.InstancedMesh(fan().clone(), m, spots.length), C = new Float32Array(spots.length * 4), q = new T.Object3D();
  spots.forEach(([x, y, z, a], i) => { q.position.set(x, y, z); q.rotation.set(0, a ?? Math.atan2(x, z) + Math.PI, 0); q.scale.setScalar(.95 + r() * .25); q.updateMatrix(); im.setMatrixAt(i, q.matrix); const c = pal[r() * pal.length | 0], l = .55 + r() * .6; C.set([c.r * l, c.g * l, c.b * l, r()], i * 4); });
  im.geometry.setAttribute('c', new T.InstancedBufferAttribute(C, 4)); im.frustumCulled = false; let ex = 0;
  im.userData = { cheer: k => { ex = Math.max(ex, k); }, tick: dt => { ex += (.08 - ex) * Math.min(1, dt * .75); U.e.value = Math.min(1, ex); } }; return im; }
// rows of spectators along an arc: radius, height, from angle, to angle, rows, row step out, row step up
export function rows(r0, y0, a0, a1, n, dr = .9, dy = .55, gap = .52, keep = .88, seed = 9) { const r = rng(seed), out = []; for (let k = 0; k < n; k++) { const R = r0 + k * dr, m = Math.floor((a1 - a0) * R / gap); for (let i = 0; i < m; i++) if (r() < keep) { const a = a0 + (i + .5 + (r() - .5) * .3) / m * (a1 - a0); out.push([R * Math.cos(a), y0 + k * dy, R * Math.sin(a)]); } } return out; }

/* the bowl: lathe floor painted per arena, a rim lip, plates and light seams, merged per material */
export const base = r => .052 * r * r + .02 * Math.max(0, r - 2.2) ** 2;
export function bowl(o) {
  const G = new T.Group(), y = r => o.shape(r, base(r)), sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, add = (g, m, sh) => { const x = new T.Mesh(g, m); x.receiveShadow = true; x.castShadow = !!sh; G.add(x); return x; };
  const tex = cv(o.res || 2048, o.res || 2048, (g, w) => o.paint(g, w, w / 2, w / 2 / 4.3, rng(o.seed || 9))); tex.wrapS = tex.wrapT = T.RepeatWrapping; const floor = metal({ wear: 0, ...o.floor }); floor.map = tex; if (o.bump) { floor.bumpMap = tex; floor.bumpScale = o.bump; }
  const P = [], grooves = o.grooves || [1.25, 2.5, 3.6]; for (let i = 0; i <= 64; i++) { const r = 4.3 * i / 64; let h = y(r); for (const g of grooves) h -= .035 * (sm(g - .05, g - .03, r) - sm(g + .03, g + .05, r)); P.push([r, h]); } for (const g of grooves) for (const d of [-.05, -.03, .03, .05]) P.push([g + d, y(g + d) - (Math.abs(d) < .04 ? .035 : 0)]); P.sort((a, b) => a[0] - b[0]);
  { const b = lathe(P.reverse(), 200, .35), Q = b.attributes.position, U = b.attributes.uv; for (let i = 0; i < Q.count; i++) U.setXY(i, .5 + Q.getX(i) / 8.6, .5 + Q.getZ(i) / 8.6); add(b, floor); }
  const Y = y(4.3), L = o.lip ?? 1, glow = glowMat(o.glow, o.glowI || 2);
  add(lathe([[4.3, Y], [4.34, Y + .3 * L], [4.42, Y + .36 * L], [4.6, Y + .36 * L], [4.7, Y + .3 * L], [4.72, Y + .1], [5.5, Y + .02], [5.7, Y - .1], [5.8, Y - 1.6]].reverse(), 160), o.edge);
  const n = o.plates || 12, pl = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU / n * .42, sh = new T.Shape(); sh.absarc(0, 0, 5.35, a - w, a + w, false); sh.absarc(0, 0, 4.5, a + w * .92, a - w * .92, true); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: o.plateH || .2, bevelSize: .04, bevelThickness: .04, bevelSegments: 1, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, Y + .02 + .2 * Math.min(1, L), 0); pl.push(g); } add(merge(pl), o.trim);
  const ring = (r, h, w) => { const g = new T.TorusGeometry(r, w, 6, 160); g.rotateX(Math.PI / 2); g.translate(0, h, 0); return g; }; add(merge([ring(4.36, Y + .2 * Math.min(1, L) + .02, .03), ...(o.seams || [2.5]).map(g => ring(g, y(g) - .03, .022))]), glow);
  o.extra?.(G, { Y, y, add, glow }); G.scale.set(1.26, 1, 1.26); G.position.y = -.98; G.userData.rods = [[0, 60, 0]]; G.userData.rodM = []; G.userData.floor = floor; G.userData.glow = glow; return G;
}

/* an environment map for the chrome: a gradient dome with a few light panels */
export function envMap(ren, stops, panels) { const S = new T.Scene(), t = cv(4, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); stops.forEach(([p, c]) => l.addColorStop(p, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); }); S.add(new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.MeshBasicMaterial({ side: T.BackSide, map: t })));
  for (const [c, i, s, p] of panels) { const m = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(i) })); m.position.set(...p); m.lookAt(0, 0, 0); S.add(m); }
  const pm = new T.PMREMGenerator(ren), e = pm.fromScene(S, .015).texture; pm.dispose(); S.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); t.dispose(); return e; }
// the bowl's light seams flare on every hit and settle again
export function pulser(m) { const c0 = m.color.clone(); let v = 0; return { hit(p) { v = Math.min(2.5, Math.max(v, p * 1.4)); }, tick(dt) { v *= Math.exp(-dt * 5); m.color.copy(c0).multiplyScalar(1 + v); } }; }

/* shaping helpers for scenery */
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z, f = t => t * t * (3 - 2 * t), a = f(u), b = f(v), c = f(w), L = (p, q, t) => p + (q - p) * t;
  return L(L(L(hash3(X, Y, Z), hash3(X + 1, Y, Z), a), L(hash3(X, Y + 1, Z), hash3(X + 1, Y + 1, Z), a), b), L(L(hash3(X, Y, Z + 1), hash3(X + 1, Y, Z + 1), a), L(hash3(X, Y + 1, Z + 1), hash3(X + 1, Y + 1, Z + 1), a), b), c); }
// pushes every vertex along a noise field, for rock, ice and roots; seams stay closed because equal positions move equally
export function rough(g, amp, fq = 1, seed = 0, dir = null) { g = g.index ? g.toNonIndexed() : g; const P = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = noise3(v.x * fq + seed, v.y * fq, v.z * fq) * .65 + noise3(v.x * fq * 2.7, v.y * fq * 2.7 + seed, v.z * fq * 2.7) * .35 - .5, d = dir ? dir(v) : v.clone().normalize(); v.addScaledVector(d, n * amp); P.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }
// colours each vertex: f(position, normal) -> [r, g, b]
export function paint(g, f) { const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3), p = new T.Vector3(), n = new T.Vector3(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); c.set(f(p, n), i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }
export function mergeC(list) { return mergeGeometries(list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); return g; })); }
// stepped seating on part of a circle, from angle a0 to a1
export function terrace(r0, y0, a0, a1, tiers, step = .95, rise = .55, seg = 18) { const p = [[r0 - .01, y0 - 3]]; for (let i = 0; i < tiers; i++) p.push([r0 + i * step, y0 + i * rise], [r0 + (i + 1) * step - .001, y0 + i * rise]); const top = r0 + tiers * step; p.push([top, y0 + tiers * rise + .3], [top + .5, y0 + tiers * rise + .3], [top + .9, y0 - 3]); const g = new T.LatheGeometry(p.map(q => new T.Vector2(...q)).reverse(), seg, 0, a1 - a0); g.rotateY(Math.PI / 2 - a1); return g; }
// posts and two rails along an arc
export function railing(r, y, a0, a1, h = 1.1, n = 0) { const L = [], m = n || Math.max(3, Math.round((a1 - a0) * r / 1.4)); for (let i = 0; i <= m; i++) { const a = a0 + (a1 - a0) * i / m, p = new T.CylinderGeometry(.045, .055, h, 6); p.translate(r * Math.cos(a), y + h / 2, r * Math.sin(a)); L.push(p); } for (const k of [.5, 1]) { const t = new T.TorusGeometry(r, .04, 5, Math.max(8, m * 3), a1 - a0); t.rotateX(Math.PI / 2); t.rotateY(-a0 - (a1 - a0) + (a1 - a0)); t.rotateY(0); t.translate(0, y + h * k, 0); L.push(t); } return L; }
