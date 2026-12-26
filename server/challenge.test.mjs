import { unstable_dev } from 'wrangler';
import assert from 'node:assert/strict';
import { fullSet } from '../public/sim.js';
import { spawn } from 'node:child_process';
const worker = await unstable_dev('src/index.js', { port: 0, ip:'127.0.0.1', persist:false, experimental:{disableExperimentalWarning:true} });
try {
  const api = 'http://127.0.0.1:' + worker.port;
  async function req(path, token, body, status = 200) {
    const response = await fetch(api + path, { method: body ? 'POST' : 'GET', headers:{ 'Content-Type':'application/json', Authorization:'Bearer ' + token }, body:JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status,status,JSON.stringify(data).slice(0,200));
    return data;
  }
  async function player() {
    const code = crypto.randomUUID().replaceAll('-','').slice(0,12);
    await req('/dev/invite', '', { code });
    return (await req('/signup', '', { name:'P'+code, code, pass:'testing' })).token;
  }
  const [a,b,c] = await Promise.all([player(),player(),player()]);
  const shot = { build:fullSet('balans'), launch:{power:.8,straight:.92,tilt:.1,pos:.3} };
  const host = await req('/challenge', a, shot);
  const path = '/challenge/' + host.id;
  const waiting = await req(path, b);
  assert.equal(waiting.seat,-1);
  assert(!('fight' in waiting || 'first' in waiting || 'launch' in waiting));
  assert.equal((await req(path,a,shot)).seat,0);
  const guest = await req(path,b,shot);
  assert.equal(guest.seat,1);
  assert(guest.fight.track.length > 10);
  assert.deepEqual((await req(path,a)).fight,guest.fight);
  assert.deepEqual((await req(path,b,shot)).fight,guest.fight);
  await req(path,c,undefined,403);
  await req('/challenge/'+'0'.repeat(32),b,undefined,410);
  console.log('Private challenge, identical replay, repeat visit and unavailable link passed');
  if (process.argv.includes('--series')) await (await import('./series.mjs')).playSeries(api,[a,b],req);
  if (process.argv.includes('--ui')) {
    const proc = spawn('python',['../tools/challenge_ui.py',api],{stdio:'inherit'});
    assert.equal(await new Promise(resolve=>proc.once('exit',resolve)),0);
  }
} finally { await worker.stop(); }
