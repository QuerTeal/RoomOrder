// Runs the real Worker locally with an empty throwaway database. Never touches a deployed server.
import {createServer} from 'node:http';
import {spawn, spawnSync} from 'node:child_process';
import {createHash, randomBytes} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const cwd = join(import.meta.dirname, '..', 'status-server'), store = mkdtempSync(join(tmpdir(), 'roomorder-status-'));
const wrangler = join(cwd, 'node_modules/wrangler/bin/wrangler.js'), base = 'http://127.0.0.1:8789', admin = randomBytes(24).toString('hex');
// Called directly, because wrangler dev rewrites redirect addresses. The page itself is not needed here.
const source = readFileSync(join(cwd, 'src/index.js'), 'utf8').replace("import BOARD from './board.html';", "const BOARD = '';");
const worker = (await import('data:text/javascript,' + encodeURIComponent(source))).default;
for (const [path, method] of [['/', 'GET'], ['/api/status?a=1', 'GET'], ['/report', 'POST']]) {
  const plain = await worker.fetch(new Request('http://board.example' + path, {method}), {});
  assert.equal(plain.status, 308, 'http moves to https'); assert.equal(plain.headers.get('location'), 'https://board.example' + path);
}
assert.equal((await worker.fetch(new Request('https://board.example/'), {})).status, 200, 'https is served');
const schema = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'roomorder-status', '--local', '--persist-to', store, '--file=schema.sql'], {cwd, encoding: 'utf8'});
assert.equal(schema.status, 0, schema.stderr);
const manifests = {'/latest/download/update.json': {versionCode: 40, versionName: '4.0'}, '/download/v4.1/update.json': {versionCode: 41, versionName: '4.1'}, '/download/v4.2/update.json': {versionCode: 42, versionName: '9.9'}};
let limited = 0, asked = 0; // GitHub refuses this many of the next requests.
const release = createServer((request, response) => { asked++; if (limited > 0) { limited--; response.statusCode = 429; return response.end('Too Many Requests'); } const m = manifests[request.url]; response.statusCode = m ? 200 : 404; response.end(JSON.stringify(m ?? {})); }).listen(8790, '127.0.0.1');
const server = spawn(process.execPath, [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', '8789', '--persist-to', store, '--var', `ADMIN_KEY:${admin}`, '--var', 'RELEASES_URL:http://127.0.0.1:8790'], {cwd, stdio: ['pipe', 'pipe', 'pipe']});
let log = ''; server.stdout.on('data', d => log += d); server.stderr.on('data', d => log += d);
const newKey = () => randomBytes(32).toString('hex'), id = key => createHash('sha256').update(key).digest('hex');
const sample = {room: 5, version: '9.9', versionCode: 99, state: 'resting', page: 'menu', recovered: false, retries: 0, stops: 0, lastStop: '', lastStopAt: 0, idleSeconds: 180, battery: 80, plugged: true, update: 'current'};
const send = (key, body = sample) => fetch(base + '/report', {method: 'POST', headers: {authorization: 'Bearer ' + key}, body: typeof body === 'string' ? body : JSON.stringify(body)}).then(r => r.status);
const call = (path, method = 'GET', key = admin) => fetch(base + path, {method, headers: {authorization: 'Bearer ' + key}});
const board = async () => (await call('/api/status')).json();
try {
  for (let i = 0; ; i++) {
    try { await fetch(base); break; } catch { if (i > 60) throw new Error('Server did not start\n' + log); await new Promise(r => setTimeout(r, 500)); }
  }
  const sql = command => { const r = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'roomorder-status', '--local', '--persist-to', store, '--command', command], {cwd, encoding: 'utf8'}); assert.equal(r.status, 0, r.stderr); };
  limited = 99; assert.equal((await board()).latest, null, 'never read yet'); assert.equal(asked, 3, 'three tries when nothing is known');
  limited = 0; assert.equal((await board()).latest, null); assert.equal(asked, 3, 'a failed check waits a minute');
  sql('DELETE FROM latest_release'); limited = 2; assert.equal((await board()).latest.versionCode, 40, 'the third try succeeds');
  asked = 0; await Promise.all([board(), board(), board()]); assert.equal(asked, 0, 'the checked version is shared for a minute');
  sql('UPDATE latest_release SET checked_at = 0'); limited = 99; assert.equal((await board()).latest.versionCode, 40, 'a refused check keeps the last known version');
  assert.equal(asked, 1, 'the board does not wait for more tries'); limited = 0;
  const page = await fetch(base); assert.equal(page.status, 200); assert.match(await page.text(), /태블릿 현황/);
  assert.match(page.headers.get('strict-transport-security'), /max-age=\d+/);
  assert.equal((await call('/api/status', 'GET', 'wrong')).status, 401);
  assert.equal((await fetch(base + '/api/status')).status, 401);
  const key = newKey(), device = id(key);
  assert.equal(await send('short'), 401);
  assert.equal(await send(key, '{'), 400);
  assert.equal(await send(key, 'null'), 400);
  for (const bad of [{room: 0}, {state: 'x'}, {battery: 101}, {plugged: 1}, {idleSeconds: -1}]) assert.equal(await send(key, {...sample, ...bad}), 400);
  assert.equal(await send(key, 'x'.repeat(3000)), 413);
  assert.equal((await board()).tablets.length, 0, 'rejected reports must not enroll');
  const stop = {...sample, state: 'stopped', stops: 1, lastStopAt: Date.now(), lastStop: 'phase=1 reason=delete_timeout'};
  assert.equal(await send(key, stop), 202);
  let data = await board();
  assert.equal(data.tablets[0].device, device); assert.equal(data.tablets[0].approved, 0); assert.equal(data.stops.length, 0, 'pending tablets must not write stops');
  assert.ok(!JSON.stringify(data).includes(key), 'the key must never be stored');
  assert.equal((await call('/api/tablets/' + device, 'POST', key)).status, 401, 'a tablet key must not approve');
  assert.equal((await call('/api/tablets/' + device, 'POST')).status, 400);
  assert.equal((await call('/api/tablets/' + device + '?as=test', 'POST')).status, 204);
  assert.equal((await board()).tablets[0].approved, 2); assert.equal(await send(key), 204, 'a test tablet reports normally');
  assert.equal((await call('/api/tablets/' + device + '?as=store', 'POST')).status, 204);
  assert.equal(await send(key, stop), 204); assert.equal(await send(key, stop), 204);
  data = await board(); assert.equal(data.stops.length, 1, 'one stop is recorded once'); assert.equal(data.tablets[0].approved, 1, 'a report must not change the role');
  const update = (method, admin2 = admin) => call('/api/tablets/' + device + '/update', method, admin2).then(r => r.status);
  const latest = data.latest.versionCode, old = {...sample, versionCode: 33, state: 'active'};
  assert.equal(await update('POST', key), 401); assert.equal(await update('POST'), 409, 'an up-to-date tablet has nothing to install');
  assert.equal(await send(key, {...sample, versionCode: 32}), 204); assert.equal(await update('POST'), 409, 'older apps cannot be asked');
  {
    assert.equal(await send(key, old), 204); assert.equal(await update('POST'), 204);
    const reply = await fetch(base + '/report', {method: 'POST', headers: {authorization: 'Bearer ' + key}, body: JSON.stringify(old)});
    assert.equal(reply.status, 200); assert.deepEqual(await reply.json(), {update: latest});
    assert.equal(await update('DELETE'), 204); assert.equal(await send(key, old), 204, 'a cancelled request is not sent');
    assert.equal(await update('POST'), 204); assert.equal(await send(key, {...old, versionCode: latest}), 204);
    assert.equal((await board()).tablets.find(t => t.device === device).update_code, 0, 'an installed update ends the request');
  }
  {
    const app = {...sample, versionCode: 37}, find = async () => (await board()).tablets.find(t => t.device === device);
    const named = (version, admin2 = admin) => call('/api/tablets/' + device + '/update?version=' + encodeURIComponent(version), 'POST', admin2).then(r => r.status);
    const answer = async (body = app) => { const r = await fetch(base + '/report', {method: 'POST', headers: {authorization: 'Bearer ' + key}, body: JSON.stringify(body)}); return r.status === 200 ? r.json() : r.status; };
    const role = as => call('/api/tablets/' + device + '?as=' + as, 'POST').then(r => r.status);
    assert.equal(await answer(), 204);
    assert.equal(await named('4.1'), 409, 'a store tablet never gets a named version');
    assert.equal(await role('test'), 204);
    assert.equal(await named('4.1', key), 401);
    for (const bad of ['', '4', 'v4.1', '4.1/../4.2', '4.1-dev', '../latest']) assert.equal(await named(bad), 400, 'malformed ' + bad);
    assert.equal(await named('4.3'), 422, 'an unpublished version'); assert.equal(await named('4.2'), 422, 'a release that carries another version');
    assert.equal(await answer({...app, versionCode: 36}), 204); assert.equal(await named('4.1'), 409, 'older apps cannot read the name');
    assert.equal(await answer(), 204); assert.equal(await named('4.1'), 204);
    assert.deepEqual(await answer(), {update: 41, name: '4.1'}); assert.equal((await find()).update_name, '4.1');
    assert.equal((await board()).latest.versionCode, 40, 'the latest release is unaffected');
    assert.equal(await role('store'), 204); assert.equal(await answer(), 204, 'becoming a store tablet ends a named request');
    assert.equal(await role('test'), 204); assert.equal(await named('4.1'), 204);
    assert.equal(await update('POST'), 204); assert.deepEqual(await answer(), {update: 40}, 'a plain request replaces a named one');
    assert.equal(await role('store'), 204); assert.deepEqual(await answer(), {update: 40}, 'a plain request survives a role change');
    // A new release is offered at once when asked for, although the board may remember the old one for a minute.
    manifests['/latest/download/update.json'] = {versionCode: 43, versionName: '4.3'};
    limited = 2; assert.equal(await update('POST'), 204); assert.deepEqual(await answer(), {update: 43}, 'a request tries again when refused');
    limited = 3; assert.equal(await update('POST'), 204, 'a request still works with the last known version'); assert.deepEqual(await answer(), {update: 43});
    sql(`UPDATE tablets SET update_at = ${Date.now() - 86_400_000 + 60_000}`); assert.deepEqual(await answer(), {update: 43}, 'just under a day');
    sql(`UPDATE tablets SET update_at = ${Date.now() - 86_400_000 - 1}`);
    assert.equal((await find()).update_code, 0, 'the board does not show an expired request'); assert.equal(await answer(), 204, 'a request ends after a day');
    sql(`UPDATE tablets SET update_at = ${Date.now()}`); assert.equal((await find()).update_code, 0, 'an expired request is erased, not only hidden');
  }
  for (let i = 0; i < 20; i++) assert.equal(await send(newKey()), 202);
  assert.equal(await send(newKey()), 429);
  assert.equal(await send(key), 204, 'a full waiting list must not affect approved tablets');
  assert.equal((await call('/api/tablets/' + device, 'DELETE')).status, 204);
  assert.equal((await call('/api/tablets/' + device, 'DELETE')).status, 404);
  assert.equal(await send(key), 429, 'a removed tablet has to ask again');
  console.log('PASS: enrollment, approval, removal, validation, stop records, waiting-list limit, update requests, named versions, expiry and refused release checks');
} finally {
  release.close();
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/t', '/f']); else server.kill();
  await new Promise(r => setTimeout(r, 500));
  try { rmSync(store, {recursive: true, force: true}); } catch { /* A leftover temporary folder is harmless. */ }
}
