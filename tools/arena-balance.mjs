// Starter tops against each other on every arena: node tools/arena-balance.mjs [fights per pair] [arena]
import * as S from '../public/sim.js';
const T = Object.keys(S.TYPES), N = +process.argv[2] || 300, only = process.argv[3];
for (const bowl of Object.keys(S.BOWLS)) { if (only && bowl !== only) continue; const W = {}, c = {}; let tot = 0, dur = 0;
  for (const a of T) for (const b of T) { let w = 0; for (let i = 0; i < N; i++) { const R = S.mulberry(i * 7919 + T.indexOf(a) * 31 + T.indexOf(b)), sw = i & 1, e = [{ type: sw ? b : a, launch: S.cpuLaunch(R) }, { type: sw ? a : b, launch: S.cpuLaunch(R) }], F = S.runFight(e, i * 104729 + 3, bowl); w += (F.winner === 0) !== !!sw; tot++; dur += F.t; c[F.cause] = (c[F.cause] || 0) + 1; } (W[a] ??= {})[b] = w / N * 100; }
  const avg = T.map(a => [S.TYPES[a].style, T.filter(b => b !== a).reduce((s, b) => s + W[a][b], 0) / 3]);
  console.log(bowl.padEnd(9), avg.map(([n, v]) => `${n} ${v.toFixed(0)}%`).join('  '), '| secs', (dur / tot).toFixed(1), '|', Object.entries(c).map(([k, v]) => `${k} ${(v / tot * 100).toFixed(0)}%`).join(' ')); }
