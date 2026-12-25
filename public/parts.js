// Part catalogue, stats for the interface, rivals and scouting texts.
import { TYPES, SLOTS, baseStats, fullSet, makeStats, NEUTRAL } from './sim.js';
export const FAM = Object.keys(TYPES);
export const SLOT = { kern: 'Core', slagring: 'Strike ring', frame: 'Frame', schijf: 'Weight disc', hoogtestuk: 'Spacer', punt: 'Tip' };
export const WHAT = { kern: 'Decides which power fires during a fight.', slagring: 'Does the hitting. The biggest share of attack.', frame: 'Holds everything together under hard hits.', schijf: 'Carries the weight. The biggest share of stamina.', hoogtestuk: 'Sets how high you make contact.', punt: 'Decides how hard your top hunts.' };
const P = (n, t) => ({ n, t });
export const PART = {
  kern: { aanval: P('Storm Cell', 'Hits charge it. Once full, it hurls your top at the rival. Once per round.'), verdediging: P('Tide Pulse', 'Raises a shield up to four times a round. Hits do 45% less while it holds.'), uithouding: P('Calm Eye', 'Up to four pulses that stop the wobble and give back spin.'), balans: P('Crossfire', 'Hits charge it. Once full, a shockwave throws the rival back.') },
  slagring: { aanval: P('Shear Talon', 'Critical hits land for 110% extra instead of 75%.'), verdediging: P('Breakwater Wall', 'Sends 13% of the damage you take back to the rival.'), uithouding: P('Barometer Band', 'Steals a little spin from the rival on every contact.'), balans: P('Crosswind Hammer', 'Every third hit lands 55% harder.') },
  frame: { aanval: P('Razor Frame', 'Adds 7 points to your chance of a critical hit.'), verdediging: P('Bulkhead', 'Halves the first two heavy hits of a round.'), uithouding: P('Halo Frame', 'Almost one in five hits slides off for a third of the damage.'), balans: P('Gyro Frame', 'An 80% chance to catch itself just before it falls. Others get 33%.') },
  schijf: { aanval: P('Trident Disc', 'Charges at the rival 12% faster.'), verdediging: P('Anchor Disc', 'Hits push you back 24% less.'), uithouding: P('Flywheel', 'You lose 20% less spin when hit.'), balans: P('Quad Disc', 'Tires five seconds later in a long round.') },
  hoogtestuk: { aanval: P('Fang Spacer', 'Your hits push the rival 13% further.'), verdediging: P('Buoy Spacer', 'It takes 32% more speed to throw you over the rim.'), uithouding: P('Mast Spacer', 'Hits loosen your build 22% less.'), balans: P('Keel Spacer', 'A crooked launch costs nothing, and wobble fades twice as fast.') },
  punt: { aanval: P('Rubber Flat', 'Grips the bowl and charges the most.'), verdediging: P('Ball Bearing', 'Holds its ground. Hits push you 12% less.'), uithouding: P('Needle', 'Loses 10% less spin, but hits push you 10% further.'), balans: P('Cone', 'Hunts above half spin, then switches to saving energy.') }
};
const range = k => { const v = FAM.map(f => baseStats(fullSet(f), true)[k]); return [Math.min(...v), Math.max(...v)]; };
const nrm = (v, k, inv) => { const [a, b] = range(k), t = (v - a) / (b - a); return Math.max(5, Math.min(100, Math.round(20 + 70 * (inv ? 1 - t : t)))); };
export const STAT = [['Attack', 'atk'], ['Defense', 'def'], ['Stamina', 'loss', 1], ['Aggression', 'grip'], ['Burst guard', 'clamp'], ['Weight', 'mass']];
export const uiStats = b => { const s = baseStats(b, true); return STAT.map(([n, k, i]) => [n, nrm(s[k], k, i)]); };
export const RIVALS = [
  { id: 'mara', name: 'Mara', top: 'Breakwater', skill: .25, build: fullSet('verdediging'), line: 'Lets you tire yourself out.' },
  { id: 'kade', name: 'Kade', top: 'Shearbolt', skill: .45, build: fullSet('aanval'), line: 'Wants it over in ten seconds.' },
  { id: 'rook', name: 'Rook', top: 'Barometer', skill: .6, build: fullSet('uithouding'), line: 'Has never been in a hurry.' },
  { id: 'vex', name: 'Vex', top: 'Riptide', skill: .75, build: { kern: 'balans', slagring: 'aanval', frame: 'verdediging', schijf: 'uithouding', hoogtestuk: 'balans', punt: 'balans' }, line: 'Builds a new top every week.' },
  { id: 'warden', name: 'The Warden', top: 'Black Harbor', skill: .95, build: { kern: 'aanval', slagring: 'balans', frame: 'verdediging', schijf: 'verdediging', hoogtestuk: 'verdediging', punt: 'aanval' }, line: 'Runs the platform.' }
];
export const TUNE = [
  { k: 'weight', n: 'Weight', o: ['Inside', 'Middle', 'Outside'], t: ['5% more attack, 5% less stamina', 'No change', '5% more stamina, 5% less attack'] },
  { k: 'clamp', n: 'Clamp', o: ['Loose', 'Normal', 'Tight'], t: ['5% more defense, 16% less burst guard', 'No change', '16% more burst guard, 5% less defense'] },
  { k: 'tip', n: 'Tip', o: ['Round', 'Normal', 'Sharp'], t: ['5% more stamina, 28% less aggression', 'No change', '28% more aggression, 5% less stamina'] }
];
export function scout(mine, theirs) { const a = Object.fromEntries(uiStats(mine)), b = Object.fromEntries(uiStats(theirs)), e = Object.entries(b).filter(([k]) => k !== 'Weight').sort((x, y) => y[1] - x[1]);
  const hot = b.Attack + b.Aggression, r = { strong: e[0][0], weak: e.at(-1)[0], a, b };
  if (hot > 120) { r.expect = 'Charges from the first second. Survive the opening and you win on spin.'; r.pick = b.Attack > a['Burst guard'] ? { k: 'clamp', v: 1, why: 'Their hits are hard enough to burst you.' } : { k: 'weight', v: 1, why: 'Outlast them once their rush fades.' }; }
  else if (b.Stamina > 70) { r.expect = 'Conserves spin and waits for you to fade. A long round is their round.'; r.pick = { k: 'tip', v: -1, why: 'Conserve spin and keep your footing late in the round.' }; }
  else if (b.Defense > 65) { r.expect = 'Hard to move and hard to burst. Expect a slow grind in the middle.'; r.pick = { k: 'weight', v: 1, why: 'You will not knock them out easily, so spin longer.' }; }
  else { r.expect = 'No clear weak spot. The better launch decides it.'; r.pick = a.Stamina >= b.Stamina ? { k: 'weight', v: 1, why: 'You already last longer. Build on that.' } : { k: 'tip', v: 1, why: 'They last longer than you, so go looking for hits.' }; }
  return r; }

// Matchups between styles, measured with npm run balance: who beats whom and why, in one line each
export const FAMN = { aanval: 'Attack', verdediging: 'Defense', uithouding: 'Stamina', balans: 'Balance' };
export const famOf = b => { const c = {}; for (const s of SLOTS) c[b[s]] = (c[b[s]] || 0) + 1 + (s === 'slagring' ? .5 : 0); return Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]; };
const MU = {
  'aanval>verdediging': ['Defense beats Attack', 'Your hits bounce off and shake your own top loose. Expect bursts.'],
  'aanval>uithouding': ['Attack beats Stamina', 'Hit early, before their long spin starts to count.'],
  'aanval>balans': ['Attack beats Balance', 'You hit harder and more often. Keep the pressure on.'],
  'verdediging>aanval': ['Defense beats Attack', 'Let them hit you. Every hit costs them spin and hold.'],
  'verdediging>uithouding': ['Stamina beats Defense', 'You cannot push them out, and they spin longer than you.'],
  'verdediging>balans': ['Close matchup', 'Neither side has the edge. The better launch decides it.'],
  'uithouding>aanval': ['Attack beats Stamina', 'Their rush can knock you out before your spin counts.'],
  'uithouding>verdediging': ['Stamina beats Defense', 'They cannot reach you. Stay calm and outspin them.'],
  'uithouding>balans': ['Balance beats Stamina', 'They spin nearly as long as you and hit far harder.'],
  'balans>aanval': ['Attack beats Balance', 'Their hits land faster and harder than yours.'],
  'balans>verdediging': ['Close matchup', 'You hit harder, they hold better. The launch decides it.'],
  'balans>uithouding': ['Balance beats Stamina', 'Your hits land and they cannot run.'] };
const BEATS = { verdediging: 'uithouding', uithouding: 'balans', aanval: 'verdediging', balans: 'aanval' };
export function matchup(mine, theirs) { const a = famOf(mine), b = famOf(theirs), [head, why] = a === b ? ['Mirror match', 'Same style on both sides. The better launch decides it.'] : MU[a + '>' + b];
  return { a, b, head, why, counter: BEATS[b] !== a ? `${FAMN[BEATS[b]]} parts beat ${FAMN[b]}.` : '' }; }

// one line per part for the round report, only when the part really did something
const n = (v, a, b) => `${v} ${v === 1 ? a : b}`;
const DID = {
  kern: { aanval: u => `fired once`, verdediging: u => `raised ${n(u, 'shield', 'shields')}`, uithouding: u => `gave ${n(u, 'pulse', 'pulses')}`, balans: u => 'sent out its shockwave' },
  slagring: { aanval: u => `landed ${n(u, 'critical hit', 'critical hits')}`, verdediging: u => `returned ${u.toFixed(1)} damage`, uithouding: u => `stole ${Math.round(u * 8000)} rpm`, balans: u => `landed ${n(u, 'hammer hit', 'hammer hits')}` },
  frame: { aanval: u => `turned ${n(u, 'hit', 'hits')} critical`, verdediging: u => `halved ${n(u, 'heavy hit', 'heavy hits')}`, uithouding: u => `let ${n(u, 'hit', 'hits')} slide off`, balans: () => 'saved you from falling' },
  schijf: { aanval: u => `powered ${n(u, 'charge', 'charges')}`, verdediging: u => `absorbed ${n(u, 'shove', 'shoves')}`, uithouding: u => `saved ${Math.round(u * 8000)} rpm`, balans: u => `kept you fresh for ${u.toFixed(1)} s` },
  hoogtestuk: { aanval: u => `added push to ${n(u, 'hit', 'hits')}`, verdediging: u => `kept you in the bowl ${n(u, 'time', 'times')}`, uithouding: u => `shielded you from ${(u * .22).toFixed(1)} damage`, balans: () => 'cancelled the launch wobble' },
  punt: { aanval: u => `charged ${n(u, 'time', 'times')}`, verdediging: u => `held its ground ${n(u, 'time', 'times')}`, uithouding: () => 'saved spin all round', balans: () => 'switched to saving energy' }
};
export function report(top) { return SLOTS.map(s => { const a = top.b[s], u = s === 'punt' && a === 'uithouding' ? 1 : top.use[s]; return u > .01 ? [s, a, PART[s][a].n, DID[s][a](u)] : null; }).filter(Boolean); }
