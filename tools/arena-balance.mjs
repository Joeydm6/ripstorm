// Starter tops against each other on every arena: node tools/arena-balance.mjs [fights per pair] [arena]
import * as S from '../public/sim.js';

const types = Object.keys(S.TYPES);
const rounds = Number(process.argv[2]) || 300;
const only = process.argv[3];
for (const bowl of Object.keys(S.BOWLS)) {
  if (only && bowl !== only) continue;
  const wins = Object.fromEntries(types.map(type => [type, 0]));
  const causes = {};
  let total = 0, duration = 0;
  for (const [index, a] of types.entries()) {
    for (const b of types.slice(index + 1)) {
      for (let i = 0; i < rounds; i++) {
        const rand = S.mulberry(i * 7919 + index * 31 + types.indexOf(b));
        const roles = i % 2 === 0 ? [a, b] : [b, a];
        const entries = roles.map(type => ({ type, launch: S.cpuLaunch(rand) }));
        const fight = S.runFight(entries, i * 104729 + 3, bowl);
        if (fight.winner === null) {
          wins[a] += .5;
          wins[b] += .5;
        } else {
          wins[roles[fight.winner]]++;
        }
        total++;
        duration += fight.t;
        causes[fight.cause] = (causes[fight.cause] || 0) + 1;
      }
    }
  }
  const average = types.map(type => `${S.TYPES[type].style} ${(wins[type] * 100 / (rounds * (types.length - 1))).toFixed(1)}%`);
  const finishes = Object.entries(causes).map(([cause, count]) => `${cause} ${(count * 100 / total).toFixed(0)}%`);
  console.log(bowl.padEnd(9), average.join('  '), '| secs', (duration / total).toFixed(1), '|', finishes.join(' '));
}
