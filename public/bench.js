// Test bench: runs real fights off the main thread, so the workshop can show measured results.
import * as S from './sim.js';
import { RIVALS } from './parts.js';
function upkeep(build, parts) {
  if (!parts) return;
  const condition = {}, material = {};
  for (const slot of S.SLOTS) {
    const part = parts[slot + ':' + build[slot]];
    condition[slot] = part?.wear ?? 1;
    material[slot] = part?.material ?? 'steel';
  }
  return { condition, material };
}
export function measure(build, n = 36, parts) { let w = 0, t = 0, dealt = 0, hits = 0, ko = 0, lost = 0, N = 0; for (const r of RIVALS) for (let i = 0; i < n; i++) { const R = S.mulberry(i * 7919 + 11), F = S.runFight([{ type: build, maintenance: upkeep(build, parts), launch: { power: .85, straight: .85, pos: R() * 2 - 1, tilt: R() } }, { type: r.build, launch: S.cpuLaunch(R, .7) }], i * 104729 + 5), m = F.tops[0]; N++; w += F.winner === 0; t += F.t; dealt += m.dealt; hits += m.nHit; if (F.winner !== 0 && F.cause !== 'spinout') ko++; if (F.winner === 0 && F.cause !== 'spinout') lost++; }
  return { win: w / N * 100, time: t / N, hit: dealt / Math.max(1, hits) * 100, ko: lost / N * 100, out: ko / N * 100 }; }
// Odds for one matchup: real fights with your usual pull against the rival's launches. The same seeds for every option, so they compare fairly.
export function odds(q, n = 48) { const won = { spinout: 0, ringout: 0, burst: 0 }, lost = { spinout: 0, ringout: 0, burst: 0 }; let w = 0;
  for (let i = 0; i < n; i++) { const R = S.mulberry(i * 7919 + 3), F = S.runFight([{ type: q.me, maintenance: upkeep(q.me, q.parts), tune: q.tune, launch: { power: q.power, straight: q.straight, pos: R() * 2 - 1, tilt: .25 } }, { type: q.foe, tune: q.ftune, launch: S.cpuLaunch(R, q.skill) }], i * 104729 + 9, q.bowl); const c = F.cause in won ? F.cause : 'spinout'; if (F.winner === 0) { w++; won[c]++; } else lost[c]++; }
  for (const o of [won, lost]) for (const k in o) o[k] /= n; const pts = { a: [won.spinout, won.ringout + won.burst], b: [lost.spinout, lost.ringout + lost.burst] }, memo = {};
  // first to three: one point for a spin out, two for a ring out or a burst
  const f = (x, y) => x >= 3 ? 1 : y >= 3 ? 0 : memo[x * 9 + y] ??= pts.a[0] * f(x + 1, y) + pts.a[1] * f(x + 2, y) + pts.b[0] * f(x, y + 1) + pts.b[1] * f(x, y + 2);
  return { win: w / n, won, lost, match: f(q.pts?.[0] || 0, q.pts?.[1] || 0) }; }
// every single tuning change you may make this round, measured
export function options(q) { const L = [[null, 0]]; for (const k of ['weight', 'clamp', 'tip']) for (const v of [-1, 0, 1]) if (v !== (q.prev[k] || 0)) L.push([k, v]); return L.map(([k, v]) => { const tune = { ...q.prev }; if (k) tune[k] = v; return { k, v, ...odds({ ...q, tune }, q.n || 40) }; }); }
// Every candidate is evaluated with the same seeds and launches. This only runs
// after a finished loss, in a worker, so it cannot interrupt a fight.
export function recommend(q) {
  const base = odds(q, q.n || 32), candidates = [];
  for (const slot of S.SLOTS) for (const family of Object.keys(S.TYPES)) {
    if (q.me[slot] === family || q.parts?.[slot + ':' + family]?.wear === 0) continue;
    const build = { ...q.me, [slot]: family }, result = odds({ ...q, me: build }, q.n || 32);
    const saves = (base.lost[q.cause] || 0) - (result.lost[q.cause] || 0);
    if (result.win >= base.win && result.match > base.match) candidates.push({ slot, family, result, score: result.match - base.match + saves * .15 });
  }
  candidates.sort((a, b) => b.score - a.score || b.result.match - a.result.match);
  return { base, best: candidates[0] };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => self.postMessage({ id: e.data.id, r: e.data.scout ? options(e.data.scout) : e.data.coach ? recommend(e.data.coach) : measure(e.data.build, 36, e.data.parts) });
