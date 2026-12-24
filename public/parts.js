// Part catalogue, stats for the interface, rivals and scouting texts.
import { TYPES, SLOTS, baseStats, fullSet, makeStats, NEUTRAL } from './sim.js';
export const FAM = Object.keys(TYPES);
export const SLOT = { kern: 'Core', slagring: 'Strike ring', frame: 'Frame', schijf: 'Weight disc', hoogtestuk: 'Spacer', punt: 'Tip' };
export const WHAT = { kern: 'Decides which power fires during a fight.', slagring: 'Does the hitting. The biggest share of attack.', frame: 'Holds everything together under hard hits.', schijf: 'Carries the weight. The biggest share of stamina.', hoogtestuk: 'Sets how high you make contact.', punt: 'Decides how hard your top hunts.' };
const P = (n, t) => ({ n, t });
export const PART = {
  kern: { aanval: P('Storm Cell', 'Charges on hits, then one huge strike per round.'), verdediging: P('Tide Pulse', 'Up to four short shields per round.'), uithouding: P('Calm Eye', 'Up to four pulses that steady a wobble.'), balans: P('Crossfire', 'One charged strike, in a tougher shell.') },
  slagring: { aanval: P('Shear Talon', 'Three heavy claws. Hits hardest.'), verdediging: P('Breakwater Wall', 'Six bolted shields. Shrugs off hits.'), uithouding: P('Barometer Band', 'A closed ring that slides off contact.'), balans: P('Crosswind Hammer', 'Two blades, two bumpers.') },
  frame: { aanval: P('Razor Frame', 'Light and quick, easier to burst.'), verdediging: P('Bulkhead', 'Keeps its grip under pressure.'), uithouding: P('Halo Frame', 'Smooth and steady.'), balans: P('Gyro Frame', 'Adds a little bite to every hit.') },
  schijf: { aanval: P('Trident Disc', 'Heavy and aggressive, tires sooner.'), verdediging: P('Anchor Disc', 'Dense and hard to move.'), uithouding: P('Flywheel', 'Weight on the rim. Spins longest.'), balans: P('Quad Disc', 'Even weight, no weak spot.') },
  hoogtestuk: { aanval: P('Fang Spacer', 'Clawed, for low attacks.'), verdediging: P('Buoy Spacer', 'Wide base that soaks up blows.'), uithouding: P('Mast Spacer', 'Slim, with little drag.'), balans: P('Keel Spacer', 'Stable at any angle.') },
  punt: { aanval: P('Rubber Flat', 'Maximum grip. Charges non-stop.'), verdediging: P('Ball Bearing', 'Holds the middle.'), uithouding: P('Needle', 'Barely touches the bowl. Saves spin.'), balans: P('Cone', 'Hunts now, holds later.') }
};
const range = k => { const v = FAM.map(f => baseStats(fullSet(f))[k]); return [Math.min(...v), Math.max(...v)]; };
const nrm = (v, k, inv) => { const [a, b] = range(k), t = (v - a) / (b - a); return Math.max(5, Math.min(100, Math.round(20 + 70 * (inv ? 1 - t : t)))); };
export const STAT = [['Attack', 'atk'], ['Defense', 'def'], ['Stamina', 'loss', 1], ['Aggression', 'grip'], ['Burst guard', 'clamp'], ['Weight', 'mass']];
export const uiStats = b => { const s = baseStats(b); return STAT.map(([n, k, i]) => [n, nrm(s[k], k, i)]); };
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
  else if (b.Stamina > 70) { r.expect = 'Conserves spin and waits for you to fade. A long round is their round.'; r.pick = { k: 'tip', v: 1, why: 'Force contact before they outlast you.' }; }
  else if (b.Defense > 65) { r.expect = 'Hard to move and hard to burst. Expect a slow grind in the middle.'; r.pick = { k: 'weight', v: 1, why: 'You will not knock them out easily, so spin longer.' }; }
  else { r.expect = 'No clear weak spot. The better launch decides it.'; r.pick = a.Stamina >= b.Stamina ? { k: 'weight', v: 1, why: 'You already last longer. Build on that.' } : { k: 'tip', v: 1, why: 'They last longer than you, so go looking for hits.' }; }
  return r; }
