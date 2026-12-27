// Ripstorm online: accounts, cloud save and live rooms on Cloudflare Workers, with Neon as the database.
// The browser never holds a database key. Only this Worker talks to Neon, with DATABASE_URL as a secret.
// A room is a Durable Object. When both players have ripped, it runs sim.js for the whole round and sends the result to both phones.
import { createFight, step, DT, NEUTRAL, POINTS } from '../../public/sim.js';
import { standings } from './season.js';
import { neon } from '@neondatabase/serverless';
import { DurableObject } from 'cloudflare:workers';
import { grant } from './awards.js';
export { Challenge } from './challenge.js';

const enc = new TextEncoder(), hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const b64u = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), unb64u = s => atob(s.replace(/-/g, '+').replace(/_/g, '/'));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const NAME = /^[A-Za-z0-9 _.-]{2,16}$/, ITER = 20000; // PBKDF2 rounds: the free plan gives a request about 10 ms of CPU

async function hashPass(pass, salt) { const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER }, k, 256)); }
async function hmac(env, s) { const k = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_KEY || 'dev-only-key'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return b64u(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(s))))); }
async function token(env, p) { const body = b64u(JSON.stringify({ id: p.id, name: p.name, exp: Date.now() + 180 * 864e5 })); return body + '.' + await hmac(env, body); }
async function who(env, t) { if (!t) return null; const [body, sig] = String(t).split('.'); if (!body || sig !== await hmac(env, body)) return null; try { const u = JSON.parse(unb64u(body)); return u.exp > Date.now() ? u : null; } catch { return null; } }

/* ---------- the store: Neon when DATABASE_URL is set, a Durable Object for local tests ---------- */
function neonStore(env) { const sql = neon(env.DATABASE_URL); return {
  player: async name => (await sql`select id, name, pass, salt from players where lower(name) = lower(${name})`)[0] || null,
  // A full gift link is also a passwordless sign-in key.  A failed claim is
  // always re-read by invitation, so two phones converge on one player.
  async gift(code, name) {
    const linked = async () => (await sql`select id, name from players where invite = ${code}`)[0];
    const existing = await linked();
    if (existing) return existing;
    let conflict = false;
    try {
      const made = await this.signup(code, name, '', '');
      if (made) return { ...made, created: true };
    } catch (e) {
      if (e?.code !== '23505') throw e;
      conflict = true;
    }
    return await linked() || (conflict ? { conflict: true } : null);
  },
  // the gift code is the invite: one account per code, inside one statement so two phones cannot both use it
  signup: async (code, name, pass, salt) => (await sql`with inv as (update invites set used_at = now() where code_hash = ${code} and used_at is null returning code_hash) insert into players (name, pass, salt, invite) select ${name}, ${pass}, ${salt}, code_hash from inv returning id, name`)[0] || null,
  getSave: async id => (await sql`select data, updated from saves where player = ${id}`)[0] || null,
  putSave: async (id, data) => { await sql`insert into saves (player, data, updated) values (${id}, ${JSON.stringify(data)}::jsonb, now()) on conflict (player) do update set data = excluded.data, updated = now()`; },
  resetPass: async (name, pass, salt) => (await sql`update players set pass = ${pass}, salt = ${salt} where lower(name) = lower(${name}) returning id, name`)[0] || null,
  seasons: async () => standings(await sql`select a.name as a, b.name as b, w.name as winner, m.created
    from matches m join players a on a.id=m.a join players b on b.id=m.b join players w on w.id=m.winner`),
  rivals: async id => await sql`with mine as (
      select *, case when a = ${id} then b else a end as rival,
        case when winner = ${id} then 1 else 0 end as won,
        case when a = ${id} then score_a else score_b end as mine_score,
        case when a = ${id} then score_b else score_a end as rival_score
      from matches where a = ${id} or b = ${id}
    ), latest as (select distinct on (rival) rival, mine_score, rival_score, created from mine order by rival, created desc)
    select p.id, p.name, count(*) filter (where mine.won = 1)::int as wins,
      count(*) filter (where mine.won = 0)::int as losses, latest.mine_score, latest.rival_score, latest.created as played
    from mine join players p on p.id = mine.rival join latest on latest.rival = mine.rival
    group by p.id, p.name, latest.mine_score, latest.rival_score, latest.created order by latest.created desc`,
  match: async m => { await sql`insert into reward_state (player) values (${m.a}), (${m.b}) on conflict (player) do nothing`;
    for (let attempt = 0; attempt < 3; attempt++) { const old = (await sql`select awards from matches where match_key = ${m.room}`)[0]; if (old) return old.awards;
      const rows = await sql`select player, data, version from reward_state where player in (${m.a}, ${m.b})`, by = Object.fromEntries(rows.map(r => [r.player, r.data || {}])), version = Object.fromEntries(rows.map(r => [r.player, r.version])), awards = {};
      awards[m.a] = grant(by[m.a] ||= {}, { key: m.room + ':a', won: m.winner === m.a, foe: m.buildB }); awards[m.b] = grant(by[m.b] ||= {}, { key: m.room + ':b', won: m.winner === m.b, foe: m.buildA });
      const committed = await sql`with locked as (select player, version from reward_state where player in (${m.a}, ${m.b}) order by player for update), ready as (select count(*) = 2 and bool_and((player = ${m.a} and version = ${version[m.a]}) or (player = ${m.b} and version = ${version[m.b]})) as ok from locked), made as (insert into matches (room, a, b, winner, rounds, score_a, score_b, match_key, awards) select ${m.room}, ${m.a}, ${m.b}, ${m.winner}, ${JSON.stringify(m.rounds)}::jsonb, ${m.scoreA}, ${m.scoreB}, ${m.room}, ${JSON.stringify(awards)}::jsonb from ready where ok on conflict (match_key) do nothing returning awards), written as (update reward_state r set data = case when r.player = ${m.a} then ${JSON.stringify(by[m.a])}::jsonb else ${JSON.stringify(by[m.b])}::jsonb end, version = r.version + 1, updated = now() from made where r.player in (${m.a}, ${m.b}) returning r.player) select (select awards from made) as awards, (select count(*)::int from written) as written`;
      if (committed[0]?.awards && committed[0].written === 2) return committed[0].awards;
    }
    throw Error('Could not issue match award.'); } }; }
export class Store extends DurableObject { // local only: the same calls on Durable Object storage
  async player(name) { return (await this.ctx.storage.get('p:' + name.toLowerCase())) || null; }
  async signup(code, name, pass, salt) { const inv = await this.ctx.storage.get('inv:' + code); if (inv === undefined || inv) return null; if (await this.player(name)) return null; const p = { id: crypto.randomUUID(), name, pass, salt }; await this.ctx.storage.put({ ['p:' + name.toLowerCase()]: p, ['inv:' + code]: p.id }); return { id: p.id, name }; }
  async gift(code, name) {
    const inv = await this.ctx.storage.get('inv:' + code);
    if (inv === undefined) return null;
    if (inv) {
      const players = await this.ctx.storage.list({ prefix: 'p:' });
      const p = [...players.values()].find(x => x.id === inv);
      return p ? { id: p.id, name: p.name, created: false } : null;
    }
    if (await this.player(name)) return { conflict: true };
    const p = await this.signup(code, name, '', '');
    return p && { ...p, created: true };
  }
  async getSave(id) { return (await this.ctx.storage.get('s:' + id)) || null; }
  async putSave(id, data) { await this.ctx.storage.put('s:' + id, { data, updated: new Date().toISOString() }); }
  async resetPass(name, pass, salt) { const p = await this.player(name); if (!p) return null; Object.assign(p, { pass, salt }); await this.ctx.storage.put('p:' + p.name.toLowerCase(), p); return { id: p.id, name: p.name }; }
  async match(m) { const k = 'm:' + m.room, old = await this.ctx.storage.get(k); if (old) return old.awards; const a = (await this.ctx.storage.get('award:' + m.a)) || {}, b = (await this.ctx.storage.get('award:' + m.b)) || {}, awards = { [m.a]: grant(a, { key: m.room + ':a', won: m.winner === m.a, foe: m.buildB }), [m.b]: grant(b, { key: m.room + ':b', won: m.winner === m.b, foe: m.buildA }) }; await this.ctx.storage.put({ ['award:' + m.a]: a, ['award:' + m.b]: b, [k]: { ...m, awards, created: new Date().toISOString() } }); return awards; }
  async seasons() {
    const people = new Map([...(await this.ctx.storage.list({ prefix: 'p:' })).values()].map(p => [p.id, p.name]));
    const games = [...(await this.ctx.storage.list({ prefix: 'm:' })).values()];
    return standings(games.map(m => ({ created: m.created, a: people.get(m.a), b: people.get(m.b), winner: people.get(m.winner) })));
  }
  async rivals(id) { const rows = await this.ctx.storage.list({ prefix: 'm:' }), people = [...(await this.ctx.storage.list({ prefix: 'p:' })).values()], out = new Map(); for (const m of rows.values()) { if (m.a !== id && m.b !== id) continue; const mineA = m.a === id, rival = mineA ? m.b : m.a; let r = out.get(rival); if (!r) { const p = people.find(x => x.id === rival); if (!p) continue; r = { id: p.id, name: p.name, wins: 0, losses: 0 }; out.set(rival, r); } if (m.winner === id) r.wins++; else r.losses++; if (!r.played || r.played < m.created) Object.assign(r, { mine_score: mineA ? m.scoreA : m.scoreB, rival_score: mineA ? m.scoreB : m.scoreA, played: m.created }); } return [...out.values()].sort((a, b) => b.played.localeCompare(a.played)); }
  async invite(code) { if ((await this.ctx.storage.get('inv:' + code)) === undefined) await this.ctx.storage.put('inv:' + code, null); } }
const store = env => env.DATABASE_URL ? neonStore(env) : env.STORE.get(env.STORE.idFromName('dev'));

/* ---------- http ---------- */
const cors = (env, req) => { const o = req.headers.get('Origin') || '', ok = (env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o); return { 'Access-Control-Allow-Origin': ok ? o : 'null', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS', Vary: 'Origin' }; };
const json = (h, body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...h, 'Content-Type': 'application/json' } });

export default { async fetch(req, env) {
  const url = new URL(req.url), h = cors(env, req), path = url.pathname;
  if (req.method === 'OPTIONS') return new Response(null, { headers: h });
  try {
    if (path === '/health') return json(h, { ok: true, db: env.DATABASE_URL ? 'neon' : 'dev' });
    if (/^\/challenge(?:\/[a-f0-9]{32})?$/.test(path)) { const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', '')); if (!u) return json(h, { error: 'Sign in again.' }, 401); const id = path.split('/')[2] || crypto.randomUUID().replaceAll('-', ''); const result = await env.CHALLENGE.get(env.CHALLENGE.idFromName(id)).handle(id, u, req.method, path === '/challenge', req.method === 'POST' ? await req.json() : null); return json(h, result, result.status || 200); }
    if (path === '/signup' && req.method === 'POST') { const { code, name, pass } = await req.json(); if (typeof name !== 'string' || typeof code !== 'string' || !NAME.test(name) || String(pass || '').length < 6 || !/^[a-z0-9]{8,24}$/.test(code)) return json(h, { error: 'Name 2 to 16 letters or digits, password at least 6.' }, 400);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16))), id16 = (await sha(code)).slice(0, 16), db = store(env);
      if (await db.player(name)) return json(h, { error: 'That name is taken.' }, 409);
      const p = await db.signup(id16, name, await hashPass(pass, salt), salt); if (!p) return json(h, { error: 'This gift code is unknown or already has an account.' }, 403);
      return json(h, { token: await token(env, p), name: p.name }); }
    if (path === '/gift' && req.method === 'POST') { const { code, name } = await req.json(); if (typeof name !== 'string' || typeof code !== 'string' || !NAME.test(name) || !/^[a-z0-9]{8,24}$/.test(code)) return json(h, { error: 'Open your personal gift link again.' }, 400);
      // A new gift-only player has empty password fields. Never treat them as login credentials.
      const p = await store(env).gift((await sha(code)).slice(0, 16), name);
      if (p?.conflict) return json(h, { error: 'That name already belongs to another account.' }, 409);
      if (!p) return json(h, { error: 'Open your personal gift link again.' }, 403);
      return json(h, { token: await token(env, p), name: p.name, created: p.created === true }); }
    if (path === '/signin' && req.method === 'POST') { const { name, pass } = await req.json(), p = await store(env).player(String(name || '')); if (!p?.pass || await hashPass(String(pass || ''), p.salt) !== p.pass) return json(h, { error: 'Wrong name or password.' }, 401); return json(h, { token: await token(env, p), name: p.name }); }
    if (path === '/admin/reset-password' && req.method === 'POST') { const key = req.headers.get('X-Admin-Reset') || '', expected = env.ADMIN_RESET_KEY || (!env.DATABASE_URL ? 'dev-reset-key' : ''); if (!expected || key !== expected) return json(h, { error: 'Reset not authorised.' }, 403); const { name, pass } = await req.json(); if (!NAME.test(name || '') || String(pass || '').length < 6) return json(h, { error: 'Name 2 to 16 letters or digits, password at least 6.' }, 400); const salt = hex(crypto.getRandomValues(new Uint8Array(16))), p = await store(env).resetPass(name, await hashPass(pass, salt), salt); if (!p) return json(h, { error: 'Player not found.' }, 404); return json(h, { ok: true, name: p.name }); }
    if (path === '/save') { const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', '')); if (!u) return json(h, { error: 'Sign in again.' }, 401); const db = store(env);
      if (req.method === 'GET') return json(h, (await db.getSave(u.id)) || { data: null });
      if (req.method === 'PUT') { const t = await req.text(); if (t.length > 200000) return json(h, { error: 'Save too big.' }, 413); await db.putSave(u.id, JSON.parse(t).data); return json(h, { ok: true }); } }
    if (path === '/seasons' && req.method === 'GET') {
      const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', ''));
      if (!u) return json(h, { error: 'Sign in again.' }, 401);
      return json(h, await store(env).seasons());
    }
    if (path === '/rivals' && req.method === 'GET') { const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', '')); if (!u) return json(h, { error: 'Sign in again.' }, 401); return json(h, { rivals: await store(env).rivals(u.id) }); }
    const watch = /^\/tournament\/([A-Z0-9]{5})\/watch\/(\d)\/(\d)$/.exec(path);
    if (watch && req.method === 'GET') {
      const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', ''));
      if (!u) return json(h, { error: 'Sign in again.' }, 401);
      const cup = env.TOURN.get(env.TOURN.idFromName(watch[1]));
      const after = url.searchParams.has('after') ? Number(url.searchParams.get('after')) : undefined;
      const result = await cup.watch(u.id, +watch[2], +watch[3], Number.isInteger(after) && after >= 0 ? after : undefined);
      return result.status === 204 ? new Response(null, { status: 204, headers: h }) : json(h, result, result.status || 200);
    }
    const cup = /^\/tournament\/([A-Z0-9]{5})(?:\/(join|room|start|attendance|cheer|clap|storm))?$/.exec(path);
    if (cup) { const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', '')); if (!u) return json(h, { error: 'Sign in again.' }, 401);
      const d = env.TOURN.get(env.TOURN.idFromName(cup[1]));
      const body = req.method === 'POST' ? await req.text() : null;
      const r = await d.fetch(new Request('https://tournament/' + (cup[2] || 'state'), { method: req.method, headers: { 'X-Player': JSON.stringify({ id: u.id, name: u.name }), 'Content-Type': 'application/json' }, body }));
      return new Response(r.body, { status: r.status, headers: { ...h, 'Content-Type': 'application/json' } }); }
    if (path === '/tournament' && req.method === 'POST') { const u = await who(env, (req.headers.get('Authorization') || '').replace('Bearer ', '')), body = await req.json(), size = Math.max(3, Math.min(10, Math.round(+body?.size || 8))); let id;
      for (let n = 0; n < 4; n++) { id = Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join(''); const d = env.TOURN.get(env.TOURN.idFromName(id)); const r = await d.fetch(new Request('https://tournament/create', { method: 'POST', headers: { 'X-Cup': id, 'X-Player': JSON.stringify({ id: u.id, name: u.name }), 'Content-Type': 'application/json' }, body: JSON.stringify({ size, manual: body?.manual === true, portrait: body?.portrait }) })); if (r.ok) return json(h, { ...(await r.json()), id }); } return json(h, { error: 'Could not make a bracket.' }, 503); }
    const m = /^\/room\/([A-Z0-9]{5})$/.exec(path);
    if (m) { if (req.headers.get('Upgrade') !== 'websocket') return json(h, { error: 'WebSocket only.' }, 426); const u = await who(env, url.searchParams.get('t')); if (!u) return json(h, { error: 'Sign in again.' }, 401);
      const r = new Request(req); r.headers.set('X-Player', JSON.stringify({ id: u.id, name: u.name })); r.headers.delete('X-Tournament'); const cupId = /^[A-Z0-9]{5}$/.test(url.searchParams.get('cup') || '') && url.searchParams.get('cup'); if (cupId) { const q = await env.TOURN.get(env.TOURN.idFromName(cupId)).fetch(new Request('https://tournament/authorize', { headers: { 'X-Player': JSON.stringify({ id: u.id, name: u.name }), 'X-Room': m[1] } })); if (!q.ok) return json(h, await q.json(), q.status); r.headers.set('X-Tournament', cupId); } return env.ROOM.get(env.ROOM.idFromName(cupId ? cupId + '/' + m[1] : m[1])).fetch(r); }
    if (path === '/dev/invite' && !env.DATABASE_URL && req.method === 'POST') { const { code } = await req.json(); await env.STORE.get(env.STORE.idFromName('dev')).invite((await sha(code)).slice(0, 16)); return json(h, { ok: true }); }
    return json(h, { error: 'Not found.' }, 404);
  } catch (e) { return json(h, { error: 'Server error.' }, 500); } } };

/* ---------- a live room ---------- */
// The round is computed here in full the moment both launches are in. Phones play back the track and the events, so both see the same fight.
const DYN = ['x', 'z', 'vx', 'vz', 'y', 'vy', 'spin', 'wob', 'hp', 'dash', 'charge', 'charge2', 'shield', 'pulses'], FLAG = ['alive', 'used'], EVERY = 4; // a frame every 4 steps: 30 per second
const r4 = v => Math.round(v * 1e3) / 1e3, cl = (x, a, b) => Math.min(b, Math.max(a, x));
const okBuild = b => b && typeof b === 'object' && ['kern', 'slagring', 'frame', 'schijf', 'hoogtestuk', 'punt'].every(s => ['aanval', 'verdediging', 'uithouding', 'balans'].includes(b[s]));
const okTune = t => ({ weight: cl(Math.round(+t?.weight || 0), -1, 1), clamp: cl(Math.round(+t?.clamp || 0), -1, 1), tip: cl(Math.round(+t?.tip || 0), -1, 1) });
const okLaunch = l => ({ power: cl(+l?.power || 0, .05, 1), straight: cl(+l?.straight || 0, 0, 1), pos: cl(+l?.pos || 0, -1, 1), tilt: cl(+l?.tilt || 0, 0, 1) });
const okArena = a => ['platform', 'rime', 'reef', 'sinkhole', 'deck'].includes(a) ? a : 'platform';
export { okBuild, okLaunch, who };
export function runRound(entries, seed, bowl = 'platform') {
  const F = createFight(entries, seed, bowl), track = []; let n = 0;
  const rec = () => track.push(F.tops.flatMap(s => [...DYN.map(k => r4(s[k])), ...FLAG.map(k => s[k] ? 1 : 0)]));
  rec(); while (!F.over && n < 120 * 120) { step(F); if (++n % EVERY === 0) rec(); } rec();
  const end = F.tops.map(s => { const o = {}; for (const k in s) if (k !== 's' && k !== 'b') o[k] = typeof s[k] === 'number' ? r4(s[k]) : s[k]; return o; });
  return { seed, bowl, dt: DT * EVERY, track, events: F.events.map(e => { const o = {}; for (const k in e) o[k] = typeof e[k] === 'number' ? r4(e[k]) : e[k]; return o; }), end, dur: r4(F.t), winner: F.winner, cause: F.cause, DYN, FLAG };
}
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.env = env; this.s = null; ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || { seats: [null, null], pts: [0, 0], round: 1, match: 1, rips: [null, null], rounds: [], again: [false, false], over: false, gone: [0, 0], arena: 'platform' }; }); }
  save() { return this.ctx.storage.put('s', this.s); }
  async alarmAt(when) { const current = await this.ctx.storage.getAlarm(); if (!current || current > when) await this.ctx.storage.setAlarm(when); }
  sockets(i) { return this.ctx.getWebSockets(String(i)); }
  send(i, m) { const t = JSON.stringify(m); for (const w of this.sockets(i)) try { w.send(t); } catch { } }
  all(m) { this.send(0, m); this.send(1, m); }
  async cupUpdate(body, finish = false) {
    const s = this.s;
    if (!s.cup) return true;
    try {
      const r = await this.env.TOURN.get(this.env.TOURN.idFromName(s.cup)).fetch(new Request('https://tournament/' + (finish ? 'result' : 'progress'), {
        method: 'POST', headers: { 'X-Room': this.ctx.id.toString(), 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      }));
      if (!r.ok) throw Error('Cup update refused');
      if (finish) s.cupRecorded = true;
      return true;
    } catch (e) {
      s.cupRetry = finish ? { body } : s.cupRetry;
      await this.alarmAt(Date.now() + 1000);
      return false;
    }
  }
  async done() { const s = this.s; if (s.recorded) return s.awards; const winner = s.seats[s.pts[0] >= 3 ? 0 : 1].id; try { s.awards = await store(this.env).match({ room: this.ctx.id.toString().slice(0, 16) + ':' + (s.match || 1), a: s.seats[0].id, b: s.seats[1].id, winner, rounds: s.rounds, scoreA: s.pts[0], scoreB: s.pts[1], buildA: s.seats[0].build, buildB: s.seats[1].build }); s.recorded = true; await this.save(); } catch (e) { console.error('Live award retry', e); s.awardRetry = true; await this.save(); await this.ctx.storage.setAlarm(Date.now() + 1000); return null; } return s.awards; }
  view(i) { const s = this.s; return { t: 'room', you: i, seats: s.seats.map(p => p && { name: p.name, top: p.top, build: p.build, title: p.title, on: this.sockets(s.seats.indexOf(p)).length > 0 }), pts: s.pts, round: s.round, ripped: s.rips.map(Boolean), over: s.over, award: s.awards?.[s.seats[i]?.id] || null, arena: s.arena }; }
  async fetch(req) { const s = this.s, path = new URL(req.url).pathname, cup = req.headers.get('X-Tournament');
    if (cup && !s.cup) { s.cup = cup; s.arena = 'platform'; await this.save(); }
    if (path === '/walkover' && req.method === 'POST') { const body = await req.json().catch(() => ({}));
      if (!s.cup || cup !== s.cup) return Response.json({ error: 'Tournament match only.' }, { status: 403 });
      if (s.walkover) return s.walkover.noShow === body.noShow ? Response.json({ ok: true, repeat: true }) : Response.json({ error: 'A different walkover is already reserved.' }, { status: 409 });
      if (s.rounds.length || s.rips.some(Boolean) || s.over) return Response.json({ error: 'This match has already begun.' }, { status: 409 });
      if (this.sockets(0).length && this.sockets(1).length) return Response.json({ error: 'Both players are present.' }, { status: 409 });
      if (s.seats.some((seat, i) => seat?.id === body.noShow && this.sockets(i).length))
        return Response.json({ error: 'That player is in the room.' }, { status: 409 });
      s.walkover = { noShow: body.noShow }; await this.save();
      await this.ctx.storage.deleteAlarm();
      this.all({ t: 'walkover', noShow: body.noShow });
      for (const i of [0, 1]) for (const ws of this.sockets(i)) try { ws.close(1000, 'walkover'); } catch { }
      return Response.json({ ok: true }); }
    if (s.walkover) return new Response('This match was awarded by walkover.', { status: 409 });
    const p = JSON.parse(req.headers.get('X-Player')); if (s.cup && cup !== s.cup) return new Response('Tournament match only', { status: 403 }); let i = s.seats.findIndex(x => x?.id === p.id);
    if (i < 0) { i = s.seats.findIndex(x => !x); if (i < 0) return new Response('Room is full', { status: 409 }); s.seats[i] = { id: p.id, name: p.name }; await this.save(); if (s.walkover) return new Response('This match was awarded by walkover.', { status: 409 }); }
    const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b, [String(i)]); const back = !!s.gone[i]; s.gone[i] = 0;
    if (back && s.gone[1-i] && !s.over) {
      s.gone[1-i] = Date.now();
      await this.alarmAt(s.gone[1-i] + 30000);
    }
    await this.save(); if (back) this.send(1 - i, { t: 'back', i });
    return new Response(null, { status: 101, webSocket: a }); }
  async webSocketMessage(ws, raw) { if (this.s.walkover) return; const i = +this.ctx.getTags(ws)[0], s = this.s; let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello') {
      if (!s.over && s.rips.every(Boolean)) await this.fight();
      if (!okBuild(m.build)) return ws.send(JSON.stringify({ t: 'error', error: 'Bad build.' })); const lk = m.look || {}, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : undefined;
      if (!s.cup && !s.seats[1] && i === 0) s.arena = okArena(m.arena); // the host chooses once, before their friend joins
      Object.assign(s.seats[i], { build: m.build, top: str(m.top, 16) || 'Top', title: str(m.title, 24) || '', look: { fin: str(lk.fin, 40), aura: str(lk.aura, 32), trail: str(lk.trail, 32) } }); await this.save(); this.all({ t: 'seats', arena: s.arena, seats: s.seats.map(x => x && { name: x.name, top: x.top, build: x.build, title: x.title, look: x.look }) }); ws.send(JSON.stringify(this.view(i))); if (Number.isInteger(m.resumeRound) && m.resumeRound < s.rounds.length) { const replay = await this.latest(m.resumeRound); if (!replay.status) ws.send(JSON.stringify({ t: 'resume', ...replay })); } return; }
    if (m.t === 'ping') return ws.send('{"t":"pong"}');
    if (m.t === 'rip') {
      if (s.over || m.round !== s.round || s.rips[i] || !s.seats.every(p => p?.build)) return;
      s.rips[i] = { launch: okLaunch(m.launch), tune: okTune(m.tune) };
      if (s.rips.every(Boolean)) return this.fight();
      await this.save();
      if (m.round === s.round) this.send(1 - i, { t: 'ripped', i });
      return;
    }
    if (m.t === 'again') { if (s.cup || !s.over) return; s.again[i] = true; await this.save(); this.send(1 - i, { t: 'again', i }); if (s.again[0] && s.again[1]) { Object.assign(s, { pts: [0, 0], round: 1, match: (s.match || 1) + 1, rips: [null, null], rounds: [], again: [false, false], over: false, recorded: false, awards: null, awardRetry: false }); await this.save(); this.all({ t: 'rematch' }); } } }
  async latest(after) {
    const s = this.s;
    if (!s.rounds.length) return { status: 409, error: 'Waiting for both launches.' };
    const index = Number.isInteger(after) ? Math.max(0, after) : s.rounds.length - 1, locked = s.rounds.slice(index).find(r => r.forfeit == null);
    if (!locked) return { status: 204, error: 'No new round.' };
    const fight = runRound(locked.entries, locked.seed, s.arena);
    if (fight.cause !== locked.cause || fight.winner !== locked.winner)
      return { status: 409, error: 'This replay needs an earlier game version.' };
    return { names: s.seats.map(p => p.name), seat: 0, fight: { ...fight, entries: locked.entries }, round: s.rounds.indexOf(locked) + 1, played: s.rounds.length, before: locked.before || [0, 0], pts: locked.pts || s.pts, over: !!locked.over };
  }
  async fight() { const s = this.s, seed = crypto.getRandomValues(new Uint32Array(1))[0] | 0, entries = [0, 1].map(k => ({ type: s.seats[k].build, tune: s.rips[k].tune, launch: s.rips[k].launch }));
    const r = runRound(entries, seed, s.arena), w = r.winner, p = POINTS[r.cause] || 1, before = [...s.pts]; if (w === 0 || w === 1) s.pts[w] = Math.min(3, s.pts[w] + p);
    s.over = s.pts[0] >= 3 || s.pts[1] >= 3; s.rounds.push({ seed, entries, winner: w, cause: r.cause, before, pts: [...s.pts], over: s.over }); const round = s.round; s.round++; s.rips = [null, null];
    const cupBody = { status: s.over ? 'finished' : 'live', roomA: s.seats[0]?.id, players: s.seats.map(({ id, top, build }) => ({ id, top, build })), score: [...s.pts], played: s.rounds.length, cause: r.cause, winner: s.over && w != null ? s.seats[w].id : null, top: s.over && w != null ? s.seats[w].top : null, build: s.over && w != null ? s.seats[w].build : null, revealAt: Date.now() + Math.ceil(r.dur * 1000) + 2800 };
    const out = { t: 'fight', round, entries, pts: [...s.pts], over: s.over, arena: s.arena, ...r };
    await this.save();
    if (!out.over) this.all(out);
    await this.cupUpdate(cupBody, out.over);
    if (out.over) {
      const awards = await this.done();
      await this.save();
      for (const i of [0, 1]) this.send(i, { ...out, award: awards?.[s.seats[i].id] || null });
    }
  }
  // a player who drops out has 30 seconds to come back, then loses the round they are in
  async webSocketClose(ws) { if (this.s.walkover) return; const i = +this.ctx.getTags(ws)[0]; if (this.sockets(i).some(w => w !== ws && w.readyState === 1)) return; this.s.gone[i] = Date.now(); await this.save(); this.send(1 - i, { t: 'left', i, wait: 30 }); await this.alarmAt(Date.now() + 30000); }
  async webSocketError(ws) { return this.webSocketClose(ws); }
  async alarm() {
    const s = this.s;
    if (s.walkover) return;
    if (s.cupRetry?.body) {
      const saved = s.cupRetry; s.cupRetry = null;
      await this.cupUpdate(saved.body, true); await this.save();
    }
    if (s.over) {
      if (!s.recorded && s.awardRetry) {
        const awards = await this.done();
        if (awards) for (const i of [0, 1]) this.send(i, { t: 'award', award: awards[s.seats[i].id] || null });
      }
      return;
    }
    // A previous disconnect's alarm can fire before the new grace period ends.
    // Pause when both are away. The first player back restarts the other timer.
    for (const i of [0, 1]) {
      const w = 1 - i;
      if (!s.gone[i] || this.sockets(i).length || !this.sockets(w).length) continue;
      const due = s.gone[i] + 30000;
      if (Date.now() < due) return this.alarmAt(due);
      s.pts[w] = Math.min(3, s.pts[w] + 1);
      s.rounds.push({ forfeit: i }); s.round++; s.rips = [null, null];
      s.over = s.pts[w] >= 3; s.gone[i] = Date.now();
      const update = { status: s.over ? 'finished' : 'waiting', roomA: s.seats[0].id,
        score: [...s.pts], played: s.rounds.length, cause: 'forfeit', revealAt: Date.now(),
        winner: s.over ? s.seats[w].id : null, top: s.seats[w].top, build: s.seats[w].build };
      const msg = { t: 'forfeit', i, pts: update.score, round: s.round, over: s.over };
      await this.save(); await this.cupUpdate(update, msg.over);
      const awards = msg.over ? await this.done() : null;
      await this.save(); this.send(w, { ...msg, award: awards?.[s.seats[w].id] || null });
      if (!s.over && s.gone[i]) await this.alarmAt(s.gone[i] + 30000);
      return;
    }
  }
}

/* ---------- invited players, one bracket ---------- */
const cupCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const CUP_PORTRAITS = new Set(['volt', 'violet', 'orange', 'cobalt', 'emerald', 'copper', 'teal', 'crimson']);
const cupPlayer = (p, portrait) => ({ id: p.id, name: p.name, portrait: CUP_PORTRAITS.has(portrait) ? portrait : null });
export class Tournament extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.ctx = ctx; this.env = env; this.s = null; ctx.blockConcurrencyWhile(async () => { this.s = (await ctx.storage.get('s')) || { seats: [], matches: [], started: false, champion: null, size: 8, host: null, bracket: 8 }; }); }
  async save() { await this.ctx.storage.put('s', this.s); }
  me(req) { try { return JSON.parse(req.headers.get('X-Player')); } catch { return null; } }
  async honours(id, win = false, cup = '') {
    const d = this.env.TOURN.get(this.env.TOURN.idFromName('__ripstorm_honours__'));
    const r = await d.fetch(new Request('https://tournament/honours/' + (win ? 'win' : 'get'), { method: win ? 'POST' : 'GET', headers: { 'X-Honours-Player': id, 'X-Honours-Cup': cup } }));
    if (!r.ok) throw Error('Title service unavailable');
    return r.json();
  }
  async recordTitle() {
    const s = this.s;
    if (!s.champion || s.titleRecorded) return;
    try {
      const honour = await this.honours(s.champion.id, true, s.code);
      Object.assign(s.champion, honour);
      s.titleRecorded = true;
      await this.save();
    } catch { await this.ctx.storage.setAlarm(Date.now() + 5000); }
  }
  async alarm() {
    await this.recordTitle();
  }
  async watch(id, round, slot, after) {
    const s = this.s;
    if (!s.seats.some(p => p.id === id)) return { status: 403, error: 'Only cup players can watch.' };
    const match = s.matches.find(m => m.round === round && m.slot === slot);
    if (!match?.room) return { status: 404, error: 'No match here.' };
    const rooms = this.env.ROOM;
    return rooms.get(rooms.idFromName(s.code + '/' + match.room)).latest(after);
  }
  publicFor(id) { const s = this.s, mine = s.seats.some(p => p.id === id), resolved = m => m.resolved ?? !!m.winner, active = s.seats.filter(p => !s.absent?.[p.id]); const reactions = Object.values(s.reactions || {});
    const person = p => p && { id: p.id, name: p.name, portrait: p.portrait || null, top: p.top || null, build: p.build || null, titles: p.titles || 0, defending: !!p.defending };
    const match = m => ({ round: m.round, slot: m.slot, a: person(m.a), b: person(m.b), winner: person(m.winner), noShow: m.noShow || null, bye: resolved(m) && !m.a !== !m.b, room: mine && (m.a?.id === id || m.b?.id === id) && !resolved(m) ? m.room : undefined, status: m.status || (m.resolved ? 'finished' : 'waiting'), score: m.score === undefined ? [0, 0] : m.score, played: m.played || 0, cause: m.cause || null, top: m.top || null, build: m.build || null, revealAt: m.revealAt || null, watchable: !!m.watchable, finishedAt: m.finishedAt || null });
    return { ok: true, reaction: s.reactions?.[id], cheers: ['cheer','clap','storm'].map(k => reactions.filter(v => v === k).length), you: id, isHost: s.host === id, manual: !!s.manual, bracket: s.bracket, absent: Object.keys(s.absent || {}), size: s.size || 8, canStart: !s.started && s.host === id && active.length >= 3, seats: s.seats.map(person), started: s.started, champion: person(s.champion), finalAt: s.finalAt || null, matches: s.matches.map(match) }; }
  start() { const s = this.s, shuffled = s.seats.filter(p => !s.absent?.[p.id]), bracket = 2 ** Math.ceil(Math.log2(Math.max(3, shuffled.length))); for (let i = shuffled.length - 1; i; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]; } const bits = Math.log2(bracket), bitReverse = n => { let out = 0; for (let i = 0; i < bits; i++) out = out * 2 + ((n >> i) & 1); return out; }, slots = Array(bracket).fill(null); shuffled.forEach((p, i) => { slots[bitReverse(i)] = p; }); s.started = true; s.bracket = bracket; s.matches = Array.from({ length: bracket / 2 }, (_, slot) => ({ round: 1, slot, a: slots[slot * 2], b: slots[slot * 2 + 1], winner: null, resolved: false, room: null, status: 'waiting', score: [0, 0], played: 0 })); this.advance(); }
  resolve(m) { if (m.resolved || (m.a && m.b)) return false; m.winner = m.a || m.b || null; m.resolved = true; return true; }
  advance() { const s = this.s, last = Math.log2(s.bracket); let changed = true; while (changed) { changed = false; for (const m of s.matches) if (this.resolve(m)) changed = true; for (let round = 1; round < last; round++) { const here = s.matches.filter(m => m.round === round); if (here.length && here.every(m => m.resolved) && !s.matches.some(m => m.round === round + 1)) { for (let slot = 0; slot < here.length / 2; slot++) s.matches.push({ round: round + 1, slot, a: here[slot * 2].winner, b: here[slot * 2 + 1].winner, winner: null, resolved: false, room: null, status: 'waiting', score: [0, 0], played: 0 }); changed = true; } } }
    for (const m of s.matches) if (!m.resolved && m.a && m.b && !m.room) { m.room = cupCode(); if (m.round === last && !s.finalAt) { const semiReveal = Math.max(0, ...s.matches.filter(x => x.round === last - 1).map(x => x.revealAt || 0)); s.finalAt = Math.max(Date.now(), semiReveal) + 6500; } } const final = s.matches.find(m => m.round === last); if (final?.resolved && final.winner) s.champion = final.winner; }
  async fetch(req) { const p = this.me(req), path = new URL(req.url).pathname, s = this.s;
    if (path.startsWith('/honours/')) {
      const id = req.headers.get('X-Honours-Player'), cup = req.headers.get('X-Honours-Cup');
      if (!id) return Response.json({ error: 'No player.' }, { status: 400 });
      const titles = (await this.ctx.storage.get('titles')) || {}, cups = (await this.ctx.storage.get('cups')) || {};
      if (path === '/honours/win' && req.method === 'POST' && cup && !cups[cup]) { cups[cup] = id; titles[id] = (titles[id] || 0) + 1; await this.ctx.storage.put({ titles, cups, champion: id }); }
      const champion = await this.ctx.storage.get('champion');
      return Response.json({ titles: titles[id] || 0, defending: champion === id });
    }
    if ((path === '/progress' || path === '/result') && req.method === 'POST') {
      const roomId = req.headers.get('X-Room'), body = await req.json(), m = s.matches.find(x => x.room && this.env.ROOM.idFromName(s.code + '/' + x.room).toString() === roomId);
      if (!m) return Response.json({ error: 'Bad room.' }, { status: 400 });
      const aSeat = m.a?.id === body.winner ? 0 : m.b?.id === body.winner ? 1 : -1;
      if (m.resolved || body.played < m.played) return Response.json({ ok: true, repeat: true });
      if ((body.winner || path === '/result') && aSeat < 0) return Response.json({ error: 'Bad winner.' }, { status: 400 });
      if (Array.isArray(body.players)) for (const player of body.players) { const cupPlayer = s.seats.find(x => x.id === player?.id); if (cupPlayer) Object.assign(cupPlayer, { top: player.top || cupPlayer.top, build: player.build || cupPlayer.build }); }
      if (Array.isArray(body.score) && body.score.length === 2) { const roomA = body.score.map(Number); m.score = m.a?.id === body.roomA ? roomA : roomA.reverse(); }
      m.status = body.status || m.status || 'waiting'; m.played = Math.max(m.played || 0, Number(body.played) || 0); m.cause = body.cause || m.cause || null; m.watchable = m.played > 0 && m.cause !== 'forfeit'; m.revealAt = body.revealAt || m.revealAt || null;
      if (path === '/progress') { await this.save(); return Response.json({ ok: true }); }
      m.winner = aSeat === 0 ? m.a : m.b; m.top = body.top || null; m.build = body.build || null; m.status = 'finished'; m.finishedAt = Date.now(); m.resolved = true; this.advance(); if (s.champion?.id === m.winner.id) Object.assign(s.champion, { top: m.top || s.champion.top, build: m.build || s.champion.build });
      await this.save(); await this.recordTitle(); return Response.json({ ok: true });
    }
    if (!p) return Response.json({ error: 'No player.' }, { status: 401 });
    if (path === '/create') { if (s.seats.length) return Response.json({ error: 'Taken.' }, { status: 409 }); const body = await req.json(), size = Math.round(+body?.size || 8); if (size < 3 || size > 10) return Response.json({ error: 'Choose 3 to 10 players.' }, { status: 400 }); const honour = await this.honours(p.id); if (s.seats.length) return Response.json({ error: 'Taken.' }, { status: 409 }); Object.assign(s, { code: req.headers.get('X-Cup'), host: p.id, size, manual: body?.manual === true, absent: {}, bracket: 2 ** Math.ceil(Math.log2(size)) }); s.seats.push({ ...cupPlayer(p, body?.portrait), ...honour }); await this.save(); return Response.json({ id: this.ctx.id.toString(), ...this.publicFor(p.id) }); }
    if (!s.code) return Response.json({ error: 'Tournament not found.' }, { status: 404 });
    if (path === '/join' && req.method === 'POST') { const body = await req.json().catch(() => ({})); if (s.seats.some(x => x.id === p.id)) return Response.json(this.publicFor(p.id)); const honour = await this.honours(p.id); if (s.seats.some(x => x.id === p.id)) return Response.json(this.publicFor(p.id)); if (s.started) return Response.json({ error: 'This bracket has already started.' }, { status: 409 }); if (s.seats.length >= s.size) return Response.json({ error: 'This bracket is full.' }, { status: 409 }); s.seats.push({ ...cupPlayer(p, body?.portrait), ...honour }); if (s.seats.length === s.size && !s.manual) this.start(); await this.save(); return Response.json(this.publicFor(p.id)); }
    if (path === '/attendance' && req.method === 'POST') { const body = await req.json().catch(() => ({})), member = s.seats.find(x => x.id === body?.id); if (p.id !== s.host) return Response.json({ error: 'Only the host can manage attendance.' }, { status: 403 }); if (!member) return Response.json({ error: 'Player not found.' }, { status: 404 });
      if (typeof body.absent !== 'boolean') return Response.json({ error: 'Choose present or absent.' }, { status: 400 });
      if (!s.started) { s.absent ||= {}; if (body.absent) s.absent[member.id] = true; else delete s.absent[member.id]; await this.save(); return Response.json(this.publicFor(p.id)); }
      const m = s.matches.find(x => x.round === +body.round && x.slot === +body.slot);
      if (m?.resolved) return m.noShow === member.id ? Response.json(this.publicFor(p.id)) : Response.json({ error: 'That match is already decided.' }, { status: 409 });
      if (!body.absent || !m || !m.room || ![m.a?.id, m.b?.id].includes(member.id)) return Response.json({ error: 'That walkover is no longer available.' }, { status: 409 });
      const room = this.env.ROOM.get(this.env.ROOM.idFromName(s.code + '/' + m.room));
      const reserved = await room.fetch(new Request('https://room/walkover', { method: 'POST', headers: { 'X-Tournament': s.code, 'Content-Type': 'application/json' }, body: JSON.stringify({ noShow: member.id }) }));
      if (!reserved.ok) return Response.json(await reserved.json(), { status: reserved.status });
      if (m.resolved) return m.noShow === member.id ? Response.json(this.publicFor(p.id)) : Response.json({ error: 'That match is already decided.' }, { status: 409 });
      m.noShow = member.id; m.winner = m.a.id === member.id ? m.b : m.a; m.score = null; m.cause = 'walkover'; m.status = 'finished'; m.finishedAt = Date.now(); m.revealAt = Date.now(); m.resolved = true; this.advance(); await this.save(); await this.recordTitle(); return Response.json(this.publicFor(p.id)); }
    if (['/cheer','/clap','/storm'].includes(path) && req.method === 'POST') {
      if (!s.seats.some(x => x.id === p.id)) return Response.json({ error: 'Join this cup first.' }, { status: 403 });
      const votes = s.reactions ||= {}, choice = path.slice(1);
      if (votes[p.id] !== choice) { votes[p.id] = choice; await this.save(); }
      return Response.json(this.publicFor(p.id));
    }
    if (path === '/start' && req.method === 'POST') { if (s.started) return Response.json(this.publicFor(p.id)); if (p.id !== s.host) return Response.json({ error: 'Only the host can start the bracket.' }, { status: 403 }); if (s.seats.filter(x => !s.absent?.[x.id]).length < 3) return Response.json({ error: 'Three present players are needed.' }, { status: 409 }); this.start(); await this.save(); return Response.json(this.publicFor(p.id)); }
    if (path === '/authorize') { const room = req.headers.get('X-Room'), recent = m => !m.resolved || (m.finishedAt && Date.now() - m.finishedAt < 120000); const m = s.matches.find(x => x.room === room && recent(x) && (x.a?.id === p.id || x.b?.id === p.id)); return m ? Response.json({ ok: true }) : Response.json({ error: 'This is not your tournament match.' }, { status: 403 }); }
    if (path === '/room') { const m = s.matches.find(x => !x.resolved && (x.a?.id === p.id || x.b?.id === p.id)); return m ? Response.json({ room: m.room, round: m.round }) : Response.json({ room: null }); }
    if (path === '/state') return s.seats.some(x => x.id === p.id) ? Response.json(this.publicFor(p.id)) : Response.json({ error: 'Join this cup first.' }, { status: 403 }); return Response.json({ error: 'Not found.' }, { status: 404 }); }
}
