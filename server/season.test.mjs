import { standings } from './src/season.js';
import assert from 'node:assert/strict';
const games = [['2026-12-27','B'], ['2026-12-28','A'], ['2027-01-01','A'], ['2027-01-04','B']]
  .map(([date,winner])=>({created:date+'T00:00:00Z',a:'A',b:'B',winner}));
const jan = standings(games, Date.parse('2027-01-01T00:00:01Z'));
assert.deepEqual(jan.week[0],{name:'A',wins:2,losses:0});
assert.deepEqual(jan.season[0],{name:'A',wins:1,losses:0});
assert.deepEqual(jan.champions,[{month:'2026-12',names:['A','B']}]);
const monday = standings(games, Date.parse('2027-01-04T00:00:00Z'));
assert.equal(monday.week[0].name,'B');
assert.equal(monday.season[0].losses,1);
assert.deepEqual(monday.champions,jan.champions);
assert.deepEqual(standings([]).week,[]);
console.log('Weekly and monthly rollovers, ties and title history passed');
