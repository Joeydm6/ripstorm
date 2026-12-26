import assert from 'node:assert/strict';
import { circuit, prize } from '../public/story.js';
import * as S from '../public/sim.js';
const me = { riv: {} }, story = circuit(), league = circuit(true);
assert.equal(story.length, 20);
assert.equal(league.length, 20);
assert.equal(new Set(story.map(f => f.arena)).size, 5);
for (const [i, f] of story.entries()) {
  assert.notDeepEqual(f.build, league[i].build);
  assert.ok(f.skill < league[i].skill);
  for (const foe of [f, league[i]]) {
    assert.ok(S.BOWLS[foe.arena]);
    for (const slot of S.SLOTS) assert.ok(S.TYPES[foe.build[slot]]);
    const rand = S.mulberry(i + 1);
    const fight = S.runFight(['balans', foe.build].map(type => ({ type, launch: S.cpuLaunch(rand, foe.skill) })), i + 1, foe.arena);
    assert.ok([0, 1].includes(fight.winner));
    assert.equal(foe.boss, i % 4 === 3);
    const reward = prize(me, foe);
    if (!foe.hard && foe.boss) assert.match(reward, /slot/);
    me.riv[foe.id] = { w: 1 };
    assert.equal(prize(me, foe), '');
  }
}
assert.equal(me.extraSlots, 5);
console.log('40 circuit fights, 5 unique unlocks, no repeat prizes');
