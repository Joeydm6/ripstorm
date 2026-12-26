import { DurableObject } from 'cloudflare:workers';
import { okBuild, okLaunch, runRound } from './index.js';
import { SLOTS, NEUTRAL } from '../../public/sim.js';

const day = 86400000;
function entry(body) {
  if (!okBuild(body?.build) || !body.launch || !['power', 'straight', 'pos', 'tilt'].every(k => Number.isFinite(body.launch[k]))) return null;
  return { type: Object.fromEntries(SLOTS.map(k => [k, body.build[k]])), tune: NEUTRAL, launch: okLaunch(body.launch) };
}

// Single-round exhibitions. Store only the two locked inputs until a replay exists.
// Split the serialized replay so no individual value needs to exceed 128 KiB.
export class Challenge extends DurableObject {
  async handle(id, user, method, create, body) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const db = this.ctx.storage;
      let state = await db.get('state');
      if (create) {
        const first = entry(body);
        if (state || method !== 'POST' || !first) return { status: 400, error: 'Invalid launch.' };
        state = { ids: [user.id], names: [user.name], first, expires: Date.now() + 3 * day };
        await db.setAlarm(state.expires);
        await db.put('state', state);
      }
      if (!state || state.expires <= Date.now()) return { status: 410, error: 'Challenge expired.' };
      let seat = state.ids.indexOf(user.id);
      if (seat < 0 && state.ids.length === 2) return { status: 403, error: 'Challenge already taken.' };
      if (seat < 0 && method === 'POST') {
        const second = entry(body);
        if (!second) return { status: 400, error: 'Invalid launch.' };
        second.launch.pos *= -1;
        const entries = [state.first, second];
        const round = runRound(entries, crypto.getRandomValues(new Int32Array(1))[0]);
        const chunks = JSON.stringify({ ...round, entries }).match(/.{1,60000}/g);
        const writes = {};
        chunks.forEach((v, i) => { writes['part' + i] = v; });
        state.parts = chunks.length;
        state.ids.push(user.id);
        state.names.push(user.name);
        delete state.first;
        await db.put({ ...writes, state });
        seat = 1;
      }
      const result = { id, seat, names: state.names, expires: state.expires };
      if (state.parts) {
        const keys = Array.from({ length: state.parts }, (_, i) => 'part' + i);
        const values = await db.get(keys);
        result.fight = JSON.parse(keys.map(k => values.get(k)).join(''));
      }
      return result;
    });
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
