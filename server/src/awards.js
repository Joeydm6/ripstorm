// Server-owned live-match awards. This state never reads or writes a browser save.
import * as Looks from '../../public/looks.js';

const SLOTS = ['kern', 'slagring', 'frame', 'schijf', 'hoogtestuk', 'punt'];
const FAMILIES = ['aanval', 'verdediging', 'uithouding', 'balans'];
const PARTS = SLOTS.flatMap(slot => FAMILIES.map(family => [slot, family]));
const seed = text => { let n = 2166136261; for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return n >>> 0; };
const random = text => { let n = seed(text); return () => { n |= 0; n = n + 0x6D2B79F5 | 0; let x = Math.imul(n ^ n >>> 15, 1 | n); x ^= x + Math.imul(x ^ x >>> 7, 61 | x); return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };
const own = state => { state.parts ||= []; state.looks ||= {}; return state; };

export function grant(state, { key, won, foe }) {
  state = own(state); const rnd = random(`${key}:${state.matches || 0}`), award = { xp: won ? 100 : 40, scrap: won ? 90 : 25, part: null, look: null };
  state.matches = (state.matches || 0) + 1;
  if (won) {
    state.wins = (state.wins || 0) + 1;
    const missing = PARTS.filter(([slot, family]) => !state.parts.some(p => p[0] === slot && p[1] === family));
    const favoured = missing.filter(([slot, family]) => foe?.[slot] === family);
    const pool = favoured.length ? favoured : missing;
    if (pool.length && (state.wins <= 6 || rnd() < .5)) { award.part = pool[rnd() * pool.length | 0]; state.parts.push(award.part); }
    const me = { looks: state.looks, build: {} }; award.look = Looks.roll(me, rnd); state.looks = me.looks;
  }
  return award;
}
