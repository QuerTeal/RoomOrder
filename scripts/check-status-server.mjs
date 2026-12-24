// Runs the real Worker locally with an empty throwaway database. Never touches a deployed server.
import {spawn, spawnSync} from 'node:child_process';
import {createHash, randomBytes} from 'node:crypto';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const cwd = join(import.meta.dirname, '..', 'status-server'), store = mkdtempSync(join(tmpdir(), 'roomorder-status-'));
const wrangler = join(cwd, 'node_modules/wrangler/bin/wrangler.js'), base = 'http://127.0.0.1:8789', admin = randomBytes(24).toString('hex');
const schema = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'roomorder-status', '--local', '--persist-to', store, '--file=schema.sql'], {cwd, encoding: 'utf8'});
assert.equal(schema.status, 0, schema.stderr);
const server = spawn(process.execPath, [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', '8789', '--persist-to', store, '--var', `ADMIN_KEY:${admin}`], {cwd, stdio: ['pipe', 'pipe', 'pipe']});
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
  const page = await fetch(base); assert.equal(page.status, 200); assert.match(await page.text(), /태블릿 현황/);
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
  assert.equal((await call('/api/tablets/' + device, 'POST')).status, 204);
  assert.equal(await send(key, stop), 204); assert.equal(await send(key, stop), 204);
  data = await board(); assert.equal(data.stops.length, 1, 'one stop is recorded once'); assert.equal(data.tablets[0].approved, 1);
  for (let i = 0; i < 20; i++) assert.equal(await send(newKey()), 202);
  assert.equal(await send(newKey()), 429);
  assert.equal(await send(key), 204, 'a full waiting list must not affect approved tablets');
  assert.equal((await call('/api/tablets/' + device, 'DELETE')).status, 204);
  assert.equal((await call('/api/tablets/' + device, 'DELETE')).status, 404);
  assert.equal(await send(key), 429, 'a removed tablet has to ask again');
  assert.ok(data.latest?.versionCode >= 31, 'published version');
  console.log('PASS: enrollment, approval, removal, validation, stop records, waiting-list limit and published version');
} finally {
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/t', '/f']); else server.kill();
  await new Promise(r => setTimeout(r, 500));
  try { rmSync(store, {recursive: true, force: true}); } catch { /* A leftover temporary folder is harmless. */ }
}
