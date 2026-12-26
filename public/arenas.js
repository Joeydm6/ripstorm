// Arenas: five places to fight, each with its own bowl, sky, light, weather and physics character (BOWLS in sim.js).
// The storm platform is built at load. The others are built the first time a rival takes you there, on the versus screen,
// and their shaders are compiled right away, so nothing compiles during a fight. A built arena is kept: going back is free.
import { T, TIME, PS, FLASH, envMap } from './arena/lib.js';
import { setBowlShape } from './kit.js';
import storm from './arena/storm.js';
import rime from './arena/rime.js';
import reef from './arena/reef.js';
import sinkhole from './arena/sinkhole.js';
import deck from './arena/deck.js';
const MAKE = { platform: storm, rime, reef, sinkhole, deck };
export const ARENAS = {
  platform: { name: 'Platform 7', line: 'Storm at sea, standard bowl' },
  rime: { name: 'Rime Shelf', line: 'Slick ice, ridge ring' },
  reef: { name: 'The Reef', line: 'Rough coral floor' },
  sinkhole: { name: 'The Sinkhole', line: 'Deep bowl, high rim' },
  deck: { name: 'Cloud Deck', line: 'Flat deck, low rim' } };
const HOME = { mara: 'reef', kade: 'deck', rook: 'rime', vex: 'sinkhole', warden: 'platform' }, IDS = Object.keys(ARENAS);
// every rival has a home arena; a rival without one gets a fixed pick from its id
export const homeOf = r => HOME[r?.id] || IDS[([...String(r?.id || '')].reduce((s, c) => s * 31 + c.charCodeAt(0) | 0, 7) >>> 0) % IDS.length];
export const arenaName = r => ARENAS[homeOf(r)].name;
export function arenas(ren, cam, scene, dress, renderTarget) {
  const root = new T.Group(), U = scene.userData; root.name = 'platform'; for (const o of [...scene.children]) if (!o.isLight) root.add(o); scene.add(root);
  const snap = () => ({ key: [U.key.color.clone(), U.key.intensity, U.key.position.clone()], rim: [U.rim.color.clone(), U.rim.intensity, U.rim.position.clone()], fog: [scene.fog.color.clone(), scene.fog.near, scene.fog.far], bg: scene.background.clone(), env: scene.environment, exp: ren.toneMappingExposure });
  const orig = { tick: dress.tick, pulse: dress.pulse, cheer: dress.cheer, board: dress.board }, made = {}, v2 = new T.Vector2(), c = new T.Color();
  const ctx = { ren, cam, scene, dress, env: (stops, panels) => envMap(ren, stops, panels) };
  made.platform = storm(ctx); made.platform.look = snap(); scene.add(made.platform.group);
  let cur = 'platform', A = made.platform, rainOff = false;
  const look = L => { const s = (l, v) => { l.color.set(v[0]); l.intensity = v[1]; l.position.copy(v[2] instanceof T.Vector3 ? v[2] : new T.Vector3(...v[2])); }; s(U.key, L.key); s(U.rim, L.rim); scene.fog.color.set(L.fog[0]); scene.fog.near = L.fog[1]; scene.fog.far = L.fog[2]; scene.background = c.set(L.bg).clone(); scene.environment = L.env; ren.toneMappingExposure = L.exp; };
  function use(id) { id = MAKE[id] ? id : 'platform'; const el = document.querySelector('#vn'); if (el) el.innerHTML = `<b>${ARENAS[id].name}</b><span>${ARENAS[id].line}</span>`; if (id === cur) return;
    let a = made[id]; if (!a) { a = made[id] = MAKE[id](ctx); scene.add(a.group); }
    A.group.visible = false; cur = id; A = a; a.group.visible = true; root.visible = id === 'platform'; U.arena = a.bowl; setBowlShape(a.shape || null); look(a.look);
    // Compile for the same framebuffer as the fight. Bloom renders to linear
    // half-float first, which uses different shader variants from the screen.
    const previous = ren.getRenderTarget();
    try { ren.setRenderTarget(renderTarget()); ren.compile(scene, cam); }
    finally { ren.setRenderTarget(previous); } }
  // the scenery hooks of the storm set now speak for whichever arena is up
  Object.assign(dress, { tick(t, dt, flash, cm) { TIME.value = t; FLASH.value = flash; PS.value = ren.getDrawingBufferSize(v2).y * 1.37; if (!rainOff) { rainOff = true; scene.children.forEach(o => { if (o.isLineSegments) o.visible = false; }); } if (cur === 'platform') orig.tick(t, dt, flash, cm); A.tick?.(t, dt, flash, cm); },
    pulse(x, z, p) { cur === 'platform' ? orig.pulse(x, z, p) : A.pulse?.(x, z, p); }, cheer(k) { cur === 'platform' ? orig.cheer(k) : A.cheer?.(k); }, board(...a) { orig.board(...a); } });
  return { use, get id() { return cur; }, get bowl() { return cur; }, get zap() { return A.zap || 0; }, get name() { return ARENAS[cur].name; } };
}
