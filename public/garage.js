import * as Highlights from './highlights.js';
import { SLOTS } from './sim.js';
import { PART } from './parts.js';

const marks = [
  ['Bolt', 'M30 2 7 28h13l-4 18 24-28H27z'],
  ['Crest', 'M4 8l13 8 7-12 7 12 13-8-5 24-15 12L9 32zm10 14 2 7 8 6 8-6 2-7-10 5z'],
  ['Wave', 'M2 32Q12 4 41 11 25 14 27 23T46 24Q35 48 2 32'],
  ['Star', 'M24 2l6 15 16 1-13 11 5 16-14-10-14 10 5-16L2 18l16-1z']
];
const mark = i => `<svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${marks[i][1]}"/></svg>`;
const $ = s => document.querySelector(s);
const slots = me => me.garage ??= { active: 0, tops: [{ badge: 0, record: {} }] };
const current = me => slots(me).tops[slots(me).active];
const snapshot = me => ({ name: me.top, build: { ...me.build }, on: { ...me.looks?.on } });
let knockouts = 0;
export function begin() { knockouts = 0; }
export function round(won, cause) {
  if (won && (cause === 'burst' || cause === 'ringout')) knockouts++;
}
export function complete(me, won, fight) {
  $('#victoryMark')?.remove();
  if (won) {
    const stamp = document.createElement('span');
    stamp.id = 'victoryMark';
    stamp.innerHTML = badge(me);
    stamp.append(document.createTextNode(me.top));
    $('#et').after(stamp);
  }
  const r = current(me).record;
  r.matches = (r.matches || 0) + 1;
  r.wins = (r.wins || 0) + Number(won);
  r.ko = (r.ko || 0) + knockouts;
  r.streak = won ? (r.streak || 0) + 1 : 0;
  r.best = Math.max(r.best || 0, r.streak);
  if (won && fight?.cause === 'spinout') r.spin = Math.min(r.spin ?? 1, Math.max(0, fight.tops[0].spin));
}
export function badge(me) {
  const n = me.garage?.tops?.[me.garage.active]?.badge;
  return mark(marks[n] ? n : 0);
}
export function init(c) {
  const el = $('#garage');
  const clips = document.createElement('div');
  clips.id = 'clips';
  $('#editTop').after(clips);
  const back = () => { c.setMode('panel'); c.show('garage'); };
  $('#garageOpen').onclick = () => { $('#serviceAlert').hidden = true; c.setMode('panel'); c.show('garage'); draw(); Highlights.mount(c, clips, back); };
  $('#editTop').onclick = () => c.shop();
  function draw() {
    const me = c.me, g = slots(me), active = current(me);
    Object.assign(active, snapshot(me));
    const r = active.record;
    $('#career').innerHTML = [['Matches', r.matches], ['Wins', r.wins], ['KOs', r.ko], ['Best streak', r.best]]
      .map(([key, n]) => `<div><b>${n || 0}</b>${key}</div>`).join('');
    $('#closest').textContent = r.spin == null ? 'Win by spin to set your closest finish.' :
      'Closest spin win · ' + (r.spin * 100).toFixed(1) + '% left';
    $('#topMarks').innerHTML = marks.map(([name], i) => `<button aria-label="${name}" data-mark="${i}" aria-pressed="${i === active.badge}">${mark(i)}</button>`).join('');
    $('#topSlots').innerHTML = Array.from({ length: 3 + (me.extraSlots || 0) }, (_, i) => {
      const t = g.tops[i];
      if (!t) return i === g.tops.length ? `<button data-copy class="alt">+ Copy current top</button>` : '';
      return `<button data-top="${i}" aria-pressed="${i === g.active}">${mark(t.badge)}<span><b></b><small>${SLOTS.map(s => `<img width="34" height="34" src="img/${s}-${t.build[s]}.webp" alt="${PART[s][t.build[s]].n}">`).join('')}</small></span><em>${i === g.active ? 'Fitted' : 'Use'}</em></button>`;
    }).join('');
    el.querySelectorAll('[data-top] b').forEach((b, i) => b.textContent = g.tops[i].name);
    $('#garageOpen i').innerHTML = badge(me);
  }
  el.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const me = c.me, g = slots(me);
    if (b.hasAttribute('data-mark')) current(me).badge = +b.dataset.mark;
    else if (b.hasAttribute('data-copy')) {
      const i = g.tops.length;
      g.tops.push({ ...snapshot(me), name: me.top.slice(0, 12) + ' ' + (i + 1), badge: i % marks.length, record: {} });
      g.active = i;
      me.top = current(me).name;
    } else if (b.hasAttribute('data-top')) {
      const t = g.tops[+b.dataset.top];
      if (!SLOTS.every(s => c.have(s, t.build[s]))) return;
      g.active = +b.dataset.top;
      me.top = t.name;
      me.build = { ...t.build };
      me.looks.on = { ...t.on };
      c.wore();
    } else return;
    c.store(); c.audio.play('lock', .7); draw();
  });
}
