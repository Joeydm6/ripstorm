// Passwordless gift entry against an isolated local Worker. No real invite or
// player data is used.
import { unstable_dev } from 'wrangler';

let API;
const ok = (value, message) => { if (!value) throw Error(message); console.log('ok', message); };
const post = (path, body, token) => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }).then(async response => ({ status: response.status, ...(await response.json()) }));
const get = (path, token) => fetch(API + path, { headers: { Authorization: `Bearer ${token}` } }).then(async response => ({ status: response.status, ...(await response.json()) }));
const invite = code => post('/dev/invite', { code });
const worker = await unstable_dev('src/index.js', { port: 0, ip: '127.0.0.1', persist: false, logLevel: 'error', experimental: { disableExperimentalWarning: true } });
try {
  API = `http://127.0.0.1:${worker.port}`;

  const first = 'gifta123', legacy = 'giftb123', collision = 'giftc123', parallel = 'giftd123', other = 'gifte123';
  await Promise.all([first, legacy, collision, parallel, other].map(invite));

  const a = await post('/gift', { code: first, name: 'Gift Alpha' });
  ok(a.status === 200 && a.created === true && a.token, 'first gift link creates a passwordless account');
  await fetch(API + '/save', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${a.token}` }, body: JSON.stringify({ data: { xp: 42 } }) });
  const aAgain = await post('/gift', { code: first, name: 'Different Name' });
  ok(aAgain.status === 200 && aAgain.created === false && aAgain.name === 'Gift Alpha', 'same gift link re-enters its original account');
  ok((await get('/save', aAgain.token)).data?.xp === 42, 'gift re-entry keeps the cloud save');
  ok((await post('/signin', { name: 'Gift Alpha', pass: 'anything' })).status === 401, 'new gift account has no guessable password');
  ok((await post('/signin', { name: 'Gift Alpha', pass: '' })).status === 401, 'empty password cannot open a gift account');
  const publicId = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(first))).toString('hex').slice(0, 16);
  ok((await post('/gift', { code: publicId, name: 'Gift Alpha' })).status === 403, 'the public card id cannot sign in');
  ok((await post('/gift', { code: 'notacode', name: 'Gift Alpha' })).status === 403, 'unknown raw code is refused');
  ok((await post('/gift', { code: 12345678, name: 'Gift Alpha' })).status === 400, 'non-string code is refused before hashing');

  const legacyAccount = await post('/signup', { code: legacy, name: 'Legacy Player', pass: 'secret12' });
  ok(legacyAccount.status === 200 && legacyAccount.token, 'legacy password account is created');
  await fetch(API + '/save', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${legacyAccount.token}` }, body: JSON.stringify({ data: { xp: 99 } }) });
  const legacyGift = await post('/gift', { code: legacy, name: 'Ignored Name' });
  ok(legacyGift.status === 200 && legacyGift.created === false && legacyGift.name === 'Legacy Player', 'gift link reaches legacy account');
  ok((await get('/save', legacyGift.token)).data?.xp === 99, 'legacy cloud save is preserved');
  ok((await post('/signin', { name: 'Legacy Player', pass: 'secret12' })).token, 'legacy password sign-in still works');

  const holder = await post('/signup', { code: other, name: 'Taken Name', pass: 'secret12' });
  ok(holder.status === 200, 'unrelated account reserves a name');
  ok((await post('/gift', { code: collision, name: 'Taken Name' })).status === 409, 'name collision cannot enter an unrelated account');
  ok((await post('/gift', { code: collision, name: 'Free Name' })).created === true, 'collision leaves that gift code usable with its owner name');

  const pair = await Promise.all([post('/gift', { code: parallel, name: 'Parallel Name' }), post('/gift', { code: parallel, name: 'Parallel Name' })]);
  ok(pair.every(x => x.status === 200 && x.name === 'Parallel Name') && pair.filter(x => x.created).length === 1, 'two first opens make one account');
} finally {
  await worker.stop();
}
