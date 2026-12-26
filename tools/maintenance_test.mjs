import assert from 'node:assert/strict';
import * as S from '../public/sim.js';
import { prepare, after, canLaunch } from '../public/maintenance.js';

const starter = S.fullSet('balans');
const me = { build: { ...starter }, scrap: 80 };
const base = S.makeStats(me.build), ready = S.makeStats(me.build, S.NEUTRAL, prepare(me).maintenance);
assert.equal(ready.atk, base.atk, 'default steel keeps the starter balance unchanged');
const worn = S.makeStats(me.build, S.NEUTRAL, { condition: Object.fromEntries(S.SLOTS.map(s => [s, 0])), material: Object.fromEntries(S.SLOTS.map(s => [s, 'steel'])) });
assert.ok(worn.atk / ready.atk >= .849 && worn.atk / ready.atk <= .851, 'broken parts lose at most 15% strength');
const oneWorn = S.makeStats(me.build, S.NEUTRAL, { condition: { slagring: 0 }, material: Object.fromEntries(S.SLOTS.map(s => [s, 'steel'])) });
assert.ok(oneWorn.atk < ready.atk, 'one worn part changes its weighted stat contribution');
assert.deepEqual(S.makeStats(me.build), base, 'ordinary builds have unchanged stats');

const fight = { t: 24, tops: [{ b: me.build, use: { kern: 2, slagring: 3, frame: 1, schijf: 3, hoogtestuk: 1, punt: 4 }, dealt: 3, taken: 3, nHit: 12 }] };
for (let i = 0; i < 80; i++) after(me, fight);
for (const slot of S.SLOTS) assert.equal(me.maintenance.parts[`${slot}:${starter[slot]}`].wear, .7, 'starter parts never become unusable');

me.build.kern = 'aanval';
for (let i = 0; i < 80; i++) after(me, fight);
assert.equal(me.maintenance.parts['kern:aanval'].wear, 0, 'non-starter parts can break and be repaired');
assert.deepEqual(canLaunch(me).broken, ['kern'], 'a broken custom part blocks its CPU launch');
assert.equal(canLaunch(me).fallback.kern, 'balans', 'the original starter remains a usable fallback');
console.log('maintenance model passed');
