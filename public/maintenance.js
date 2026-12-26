// CPU-only maintenance. It supplies data to sim.js but never mutates a fight.
import { SLOTS, MATERIALS } from './sim.js';
import { catchBolt } from './forge.js';
import { PART, SLOT } from './parts.js';

const $ = s => document.querySelector(s);
const key = (slot, family) => `${slot}:${family}`;
const MAT = Object.keys(MATERIALS);
let c;

function state(me) {
  const m = me.maintenance ??= { parts: {}, starter: {} };
  for (const slot of SLOTS) {
    const k = key(slot, me.build[slot]);
    m.parts[k] ??= { wear: 1, material: 'steel' };
    m.starter[slot] ??= k;
  }
  return m;
}
const part = (me, slot) => state(me).parts[key(slot, me.build[slot])];
const pct = n => n > 0 ? Math.max(1, Math.round(n * 100)) : 0;
const status = n => n >= .7 ? 'Ready' : n > 0 ? 'Worn' : 'Broken';
const wearK = { steel: .9, brass: 1.08, titanium: .76, polymer: .94 };

// Spread current condition/material across the active build. The caller spreads
// this into entry zero only for an offline CPU fight.
export function prepare(me) {
  const m = state(me), condition = {}, material = {};
  for (const slot of SLOTS) { const p = part(me, slot); condition[slot] = p.wear; material[slot] = p.material; }
  return { type: me.build, maintenance: { condition, material } };
}

// CPU launch gates can use this to stop a broken custom part. `fallback` is the
// original starter build, which is always capped at launch-ready condition.
export function canLaunch(me) {
  const m = state(me), broken = SLOTS.filter(slot => part(me, slot).wear <= 0);
  const fallback = Object.fromEntries(SLOTS.map(slot => [slot, m.starter[slot].split(':')[1]]));
  return { ok: !broken.length, broken, fallback };
}

// Wear follows what the part did in the round. Starter pieces stop at 70%, so a
// new player can always launch a functional top and earn scrap before repairing.
export function after(me, F) {
  if (!F?.tops?.[0]) return [];
  const m = state(me), t = F.tops[0], activity = {
    kern: t.use.kern * .012 + t.dealt * .004,
    slagring: t.nHit * .0035 + t.dealt * .008,
    frame: t.taken * .011 + t.use.frame * .012,
    schijf: F.t * .00055 + t.nHit * .0015,
    hoogtestuk: t.taken * .005 + t.use.hoogtestuk * .011,
    punt: F.t * .0009 + t.nHit * .0025
  }, changed = [];
  for (const slot of SLOTS) {
    const k = key(slot, me.build[slot]), p = m.parts[k], floor = m.starter[slot] === k ? .7 : 0, loss = Math.min(.055, (.006 + activity[slot]) * (wearK[p.material] || 1));
    const before = p.wear; p.wear = Math.max(floor, p.wear - loss);
    if (pct(before) !== pct(p.wear)) changed.push([slot, before, p.wear]);
  }
  return changed;
}

function draw() {
  const me = c.me, m = state(me), el = $('#maintenanceList');
  el.innerHTML = SLOTS.map(slot => {
    const family = me.build[slot], p = m.parts[key(slot, family)], material = MATERIALS[p.material], repair = p.wear < 1, cost = p.wear <= 0 ? 15 : 8;
    return `<article data-slot="${slot}" class="${status(p.wear).toLowerCase()}"><img src="img/${slot}-${family}.webp" alt=""><span><small>${SLOT[slot]} · <i style="--mat:${material.c}">${material.n}</i></small><b>${PART[slot][family].n}</b><em><u style="width:${pct(p.wear)}%"></u></em><strong>${pct(p.wear)}% · ${status(p.wear)}</strong></span><button class="alt material" data-material>${material.n}<small>${material.short}</small></button>${repair ? `<button class="repair" data-repair="${cost}" ${me.scrap < cost ? 'disabled' : ''}>${me.scrap < cost ? `Need ${cost} scrap` : 'Catch lightning'}<br><b>${me.scrap < cost ? '' : cost + ' scrap'}</b></button>` : ''}</article>`;
  }).join('');
  $('#maintenanceScrap').textContent = `${me.scrap} scrap`;
}

function open() { c.setMode('panel'); c.show('garage'); draw(); }
export function init(ctx) {
  c = ctx;
  const host = $('#garage .p'), box = document.createElement('section');
  box.id = 'maintenance';
  box.innerHTML = '<div class="maintenanceHead"><span><small>Storm forge</small><h3>Wear & materials</h3></span><b id="maintenanceScrap"></b></div><p>Worn parts lose up to 15% of their strength. Your first set stays launch-ready.</p><div id="maintenanceList"></div>';
  host.append(box);
  const show = new MutationObserver(() => { if ($('#garage').classList.contains('on')) draw(); });
  show.observe($('#garage'), { attributes: true, attributeFilter: ['class'] });
  box.addEventListener('click', e => {
    const card = e.target.closest('[data-slot]'); if (!card) return;
    const me = c.me, slot = card.dataset.slot, p = part(me, slot), action = e.target.closest('button'); if (!action) return;
    if (action.hasAttribute('data-material')) { const i = MAT.indexOf(p.material); p.material = MAT[(i + 1) % MAT.length]; }
    if (action.hasAttribute('data-repair')) {
      const cost = +action.dataset.repair;
      if (me.scrap < cost) return;
      return catchBolt(c, slot, cost, () => {
        if (me !== c.me || p !== part(me, slot) || p.wear >= 1 || me.scrap < cost) return;
        me.scrap -= cost; p.wear = 1; c.hall.work(); c.vib(20);
        c.fx({ flash: .35 }); c.store(); c.audio.play('weld', .9); draw();
      });
    }
    c.store(); c.audio?.play('weld', .7); draw();
  });
}

export const openGarageMaintenance = open;
