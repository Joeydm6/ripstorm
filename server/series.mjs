import { once } from 'node:events';
import assert from 'node:assert/strict';
import { fullSet } from '../public/sim.js';
import { setTimeout as pause } from 'node:timers/promises';

export async function playSeries(api, tokens, req) {
  const sockets = [], got = [[], []];
  const room = crypto.randomUUID().slice(0,5).toUpperCase();
  async function waitFor(test) {
    for (let i=0; i<500; i++) {
      if (test()) return;
      await pause(10);
    }
    throw Error('Timed out waiting for both players');
  }
  let rounds = 0;
  try {
    for (const [i,t] of tokens.entries()) {
      const sock = new WebSocket(api.replace('http','ws') + '/room/' + room + '?t=' + t);
      sockets.push(sock);
      sock.onmessage = event => got[i].push(JSON.parse(event.data));
      await once(sock, 'open');
      sock.send(JSON.stringify({ t:'hello', build:fullSet(i ? 'verdediging' : 'balans'), top:'Test' }));
    }
    await waitFor(()=>got.every(q=>q.some(m=>m.t==='seats' && m.seats.every(p=>p?.build))));
    for (let n=0;n<50;n++) {
      if (n) {
        for (const s of sockets) s.send(JSON.stringify({t:'again'}));
        await waitFor(()=>got.every(q=>q.some(m=>m.t==='rematch')));
      }
      for (let round=1;round<=8;round++) {
        got.forEach(q=>q.length=0);
        sockets.forEach((s,i)=>s.send(JSON.stringify({ t:'rip',round,launch:{power:.65+(n%7)/20,straight:.83,tilt:i*.23,pos:0},tune:{} })));
        await waitFor(()=>got.every(q=>q.some(m=>m.t==='fight')));
        const [a,b] = got.map(q=>q.find(m=>m.t==='fight'));
        const { award: mine, ...first } = a, { award: theirs, ...second } = b;
        assert.deepEqual(first,second);
        if (a.over) {
          const winner = a.pts[0] >= 3 ? 0 : 1;
          for (const [seat, prize] of [mine, theirs].entries()) {
            assert.equal(prize.xp, seat === winner ? 100 : 40);
            assert.equal(prize.scrap, seat === winner ? 90 : 25);
            assert.equal(!!prize.look, seat === winner);
          }
        } else {
          assert.ok(!mine && !theirs);
        }
        rounds++;
        if (a.over) break;
        assert(round<8);
      }
    }
    await pause(250);
    const [a,b] = await Promise.all(tokens.map(t=>req('/rivals',t).then(r=>r.rivals[0])));
    assert.equal(a.wins+a.losses,50);
    assert.equal(a.wins,b.losses);
    assert.equal(a.mine_score,b.rival_score);
    const table = await req('/seasons',tokens[0]);
    assert.equal(table.season.reduce((sum,r)=>sum+r.wins,0),50);
    console.log('50 matches, '+rounds+' identical rounds, history and month totals passed');
  } finally { for (const s of sockets) s.close(); }
}
