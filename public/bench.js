// Test bench: runs real fights off the main thread, so the workshop can show measured results.
import * as S from './sim.js';
import { RIVALS } from './parts.js';
export function measure(build, n = 36) { let w = 0, t = 0, dealt = 0, hits = 0, ko = 0, lost = 0, N = 0; for (const r of RIVALS) for (let i = 0; i < n; i++) { const R = S.mulberry(i * 7919 + 11), F = S.runFight([{ type: build, launch: { power: .85, straight: .85, pos: R() * 2 - 1, tilt: R() } }, { type: r.build, launch: S.cpuLaunch(R, .7) }], i * 104729 + 5), m = F.tops[0]; N++; w += F.winner === 0; t += F.t; dealt += m.dealt; hits += m.nHit; if (F.winner !== 0 && F.cause !== 'spinout') ko++; if (F.winner === 0 && F.cause !== 'spinout') lost++; }
  return { win: w / N * 100, time: t / N, hit: dealt / Math.max(1, hits) * 100, ko: lost / N * 100, out: ko / N * 100 }; }
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => self.postMessage({ id: e.data.id, r: measure(e.data.build) });
