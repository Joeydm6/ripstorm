// The locker: wear the looks you won, see what is still out there, forge one with shards. Looks only, never power.
import * as L from './looks.js';
import { FIN } from './reward.js';
const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const NONE = { paint: 'Factory', aura: 'Factory', trail: 'Factory', sound: 'Factory', win: 'Factory', title: 'No title' };
let c = null, tab = 'paint', pick = null, trailPreview = null; // pick: the tile you last tapped

export function init(ctx) { c = ctx;
  const x = document.createElement('div'); x.className = 'scr'; x.id = 'lock';
  x.innerHTML = `<div class="bar1"><button class="back" id="lBack" aria-label="Back"><svg viewBox='0 0 24 24' width='26' height='26'><path d='M15.5 4 7.5 12l8 8' fill='none' stroke='currentColor' stroke-width='4'/></svg></button><h2>Locker</h2><div class="shards" id="lShards"></div></div>
  <div class="p"><div id="ltab" role="tablist"></div><div id="lsel"></div><div class="scrl"><div id="lgrid"></div><p class="dim" id="lsum"></p></div></div>`;
  $('#shop').after(x);
  $('#lBack').onclick = e => { e.stopPropagation(); c.audio.stopPreview(); c.show3.trail.m.visible = false; c.show3.trail.L = 0; c.audio.play('tick', .8); c.home(); };
  $('#ltab').innerHTML = L.ORDER.map(k => `<button role="tab" data-k="${k}">${L.icon(L.ITEMS.find(i => i.k === k && i.r === 2))}<span>${L.CAT[k].replace('Hit sound', 'Sound')}</span></button>`).join('');
  $('#ltab').onclick = e => { const b = e.target.closest('button'); if (!b) return; c.audio.play('tick', .7); c.audio.stopPreview(); tab = b.dataset.k; pick = null; draw(); };
  $('#lgrid').onclick = e => { const b = e.target.closest('button'); if (b) tap(b.dataset.id); };
  $('#lsel').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if ('demo' in b.dataset) { const t = findT(b.dataset.demo); if (t) c.demo(t); return; } forge(b.dataset.id); };
}
export function open(k) { if (k) tab = k; pick = null; c.setMode('lock'); c.setHall(true); c.top0(); draw(); c.show('lock'); c.audio.music('menu'); c.audio.crowd(0); }

// every tile of a tab: the factory look first, then level finishes for paint, then the case items
function tiles(k) { const me = c.me, lv = c.level(), L0 = L.state(me), out = [{ id: '', n: NONE[k], r: -1, own: true }];
  if (k === 'paint') { if (me.pfin) out.push({ id: 'pfin', n: 'Personal', r: -1, c: me.pfin, own: true, src: 'Gift' }); FIN.forEach(f => out.push({ id: 'lv' + f.lv, n: f.n, r: -1, c: f.c, own: f.lv <= lv, src: 'Level ' + f.lv })); }
  L.ITEMS.filter(i => i.k === k).sort((a, b) => a.r - b.r).forEach(i => out.push({ ...i, own: L0.own.includes(i.id) })); return out; }
const findT = id => tiles(tab).find(t => t.id === id);
function isOn(t) { const me = c.me, k = tab; if (k === 'paint') return (t.c || null) === (me.build.fin || null) && (t.id !== '' || !me.build.fin); return (L.worn(me, k) || '') === t.id; }
const ico = t => t.k ? L.icon(t) : tab === 'paint' ? L.icon({ k: 'paint', c: t.c || '#cfdcdc' }) : `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M14 10h40l-4 44H10z" fill="none" stroke="#a9c6c4" stroke-width="3" stroke-dasharray="6 5"/></svg>`;

function draw() { const me = c.me, L0 = L.state(me), all = L.ITEMS.length, have = L0.own.length, list = tiles(tab);
  $('#lShards').innerHTML = `<b>${L0.frag}</b><span>Shards</span>`;
  document.querySelectorAll('#ltab button').forEach(b => { const k = b.dataset.k, n = L.ITEMS.filter(i => i.k === k), h = n.filter(i => L0.own.includes(i.id)).length; b.setAttribute('aria-selected', k === tab); b.querySelector('span').innerHTML = `${L.CAT[k].replace('Hit sound', 'Sound')}<small>${h}/${n.length}</small>`; });
  $('#lgrid').innerHTML = list.map(t => { const R = L.RAR[t.r], on = isOn(t), cost = R && !t.own ? R.cost : 0;
    return `<button class="lt${t.own ? '' : ' no'}${t.id === pick ? ' lsp' : ''}" data-id="${t.id}" aria-pressed="${on}" style="--rc:${R ? R.c : '#5d7f80'}" aria-label="${esc(t.n)}${t.own ? '' : ', locked'}"><i>${ico(t)}</i><b>${esc(t.n)}</b><em>${on ? 'Worn' : t.own ? (R ? R.n : t.src || 'Default') : cost ? `${cost} shards` : t.src}</em></button>`; }).join('');
  $('#lsum').textContent = `${have} of ${all} looks from cases. Every win opens a case. A look you already have melts into shards.`;
  sel(); preview(); }
// the line above the grid: what the tapped look is, and the forge button when it is not yours yet
function sel() { const t = pick !== null ? findT(pick) : list0(), el = $('#lsel'); if (!t) { el.innerHTML = ''; return; } const R = L.RAR[t.r], L0 = L.state(c.me);
  const what = t.k ? `${R.n} ${L.CAT[t.k].toLowerCase()}` : t.src || 'Default', txt = t.k ? L.line(t) : t.own ? 'Comes with your top.' : `Unlocks at ${t.src.toLowerCase()}.`;
  const listen = tab === 'sound' ? `<button class="listen" data-demo="${t.id}" aria-label="Preview ${esc(t.n)}">Preview</button>` : '';
  const action = t.own ? (isOn(t) ? '<span class="on">Worn</span>' : '') : R ? `<button class="go" data-id="${t.id}" ${L0.frag < R.cost ? 'disabled' : ''}>Forge<small>${R.cost} shards</small></button>` : '';
  const act = `<div class="lookActions">${listen}${action}</div>`;
  el.style.setProperty('--rc', R ? R.c : '#a9c6c4'); el.innerHTML = `<i>${ico(t)}</i><div><span class="tag">${what}</span><b>${esc(t.n)}</b><p>${esc(txt)}${t.own || !R || L0.frag >= R.cost ? '' : ` You have ${L0.frag}.`}</p></div>${act}`; }
const list0 = () => tiles(tab).find(isOn) || tiles(tab)[0];

function tap(id) { const t = findT(id); if (!t) return; pick = id; if (tab === 'sound') c.demo(t); if (!t.own) { draw(); return; } wear(t); }
function wear(t) { const me = c.me, k = tab; if (k !== 'sound') c.audio.play('tick', .65);
  if (k === 'paint') { const b = { ...me.build }; if (t.c) b.fin = t.c; else delete b.fin; me.build = b; }
  else if (k === 'aura' || k === 'trail') { const b = { ...me.build }; if (t.id) b[k] = t.id; else delete b[k]; me.build = b; }
  else { const on = L.state(me).on; if (t.id) on[k] = t.id; else delete on[k]; }
  c.store(); c.wore(); draw(); }
function forge(id) { const me = c.me; if (!L.forge(me, id)) return; c.audio.play('weld', .9); c.audio.play('lock', 1, .8); c.fx({ flash: .6, shake: .15 }); c.vib([30, 20, 60]); c.sparks.userData.emit(0, .2, 0, 70); c.hall.spark.intensity = 120; wear(findT(id)); }

// what stands in the hall: your top with the tapped look on it
function preview() { const me = c.me, t = pick !== null ? findT(pick) : null, b = { ...me.build };
  if (t && tab === 'paint') { if (t.c) b.fin = t.c; else delete b.fin; } if (t && (tab === 'aura' || tab === 'trail')) { if (t.id) b[tab] = t.id; else delete b[tab]; } trailPreview = tab === 'trail'; c.stage(b); }
// called every frame in the hall while the locker is open
export function hall(dt, wp, wt, port) { const r = c.show3; if (r) { r.pose(dt, 'join'); r.aura.userData.tick(c.clock, tab === 'aura' ? .8 : 0);
    if (trailPreview) {
      const a = c.clock * 2.65, x = Math.cos(a)*1.62, z = Math.sin(a)*1.25;
      r.g.position.set(x, .32, z);
      r.top.rotation.y = -c.clock*13;
      r.trail.tick(x, z, 2.8, -.39);
    } else { r.trail.m.visible = false; r.trail.L = 0; }
  }
  const o = .25 + Math.sin(c.clock * .25) * .12, D = port ? 13.5 : 8; wp.set(Math.sin(o) * D, trailPreview ? (port ? 6.6 : 4.5) : port ? 4.8 : 3.4, Math.cos(o) * D); wt.set(port ? 0 : D * .27, port ? -2.1 : .1, 0); }
