// Tablet status board. Each tablet reports with a key it generated itself and stays pending until the
// administrator approves it on the board, so no key is typed on a tablet or shipped in the public APK.
// Stores only what the tablets report: no addresses, cart contents or order data.
import BOARD from './board.html';

const MAX_BODY = 2048, DAY = 86_400_000, STOP_DAYS = 30, RECENT_STOPS = 30;
// Anyone can ask to join, so unapproved tablets are few, rarely written and forgotten after a day.
const MAX_PENDING = 20, PENDING_WRITE_MS = 90_000;
const RELEASES_URL = 'https://github.com/QuerTeal/RoomOrder/releases', RELEASE_MS = 60_000; // Local checks replace the address with env.RELEASES_URL.
// Older apps do not read the answer to a report, or not the release name in it.
const REMOTE_UPDATE_VERSION = 33, NAMED_UPDATE_VERSION = 37;
// A tablet that was off for days must not install what was asked for back then.
const REQUEST_MS = DAY;
const requestLive = (tablet, now) => tablet.update_code > 0 && now - tablet.update_at < REQUEST_MS;
const STATES = new Set(['active', 'resting', 'cleaning', 'stopped', 'error']);
const PAGES = new Set(['menu', 'cart', 'checkout', 'order', 'other', 'external']);
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}});
const digest = value => crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
const hex = buffer => [...new Uint8Array(buffer)].map(byte => byte.toString(16).padStart(2, '0')).join('');
const bearer = request => (request.headers.get('authorization') || '').match(/^Bearer (.+)$/)?.[1] || '';
async function isAdmin(request, env) {
  const key = bearer(request);
  return !!env.ADMIN_KEY && !!key && crypto.subtle.timingSafeEqual(await digest(key), await digest(env.ADMIN_KEY));
}
const text = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';
const whole = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
function parseReport(b) {
  if (!b || !whole(b.room, 99) || !b.room || !whole(b.versionCode, 1e6) || !whole(b.retries, 1000) || !whole(b.stops, 1e6)) return null;
  if (!whole(b.lastStopAt, Number.MAX_SAFE_INTEGER) || !whole(b.idleSeconds, 86_400) || !whole(b.battery, 100)) return null;
  if (!STATES.has(b.state) || !PAGES.has(b.page) || typeof b.recovered !== 'boolean' || typeof b.plugged !== 'boolean') return null;
  return b;
}
async function report(request, env) {
  const key = bearer(request);
  if (!/^[0-9a-f]{64}$/.test(key)) return json({error: 'unauthorized'}, 401);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({error: 'too_large'}, 413);
  let r;
  try { r = parseReport(JSON.parse(raw)); } catch { r = null; }
  if (!r) return json({error: 'invalid'}, 400);
  const device = hex(await digest(key)), now = Date.now();
  const known = await env.DB.prepare('SELECT approved, received_at, update_code, update_name, update_at FROM tablets WHERE device = ?1').bind(device).first();
  if (!known) {
    await env.DB.prepare('DELETE FROM tablets WHERE approved = 0 AND received_at < ?1').bind(now - DAY).run();
    const pending = await env.DB.prepare('SELECT COUNT(*) AS n FROM tablets WHERE approved = 0').first('n');
    if (pending >= MAX_PENDING) return json({error: 'too_many_pending'}, 429);
  } else if (!known.approved && now - known.received_at < PENDING_WRITE_MS) return json({pending: true}, 202);
  const writes = [env.DB.prepare(`INSERT INTO tablets (device, room, version, version_code, state, page, recovered, retries, stops, idle_seconds, battery, plugged, update_status, received_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)
    ON CONFLICT (device) DO UPDATE SET room = ?2, version = ?3, version_code = ?4, state = ?5, page = ?6, recovered = ?7, retries = ?8, stops = ?9,
      idle_seconds = ?10, battery = ?11, plugged = ?12, update_status = ?13, received_at = ?14,
      update_code = CASE WHEN update_code <= ?4 OR update_at <= ?15 THEN 0 ELSE update_code END`)
    .bind(device, r.room, text(r.version, 32), r.versionCode, r.state, r.page, +r.recovered, r.retries, r.stops, r.idleSeconds, r.battery, +r.plugged, text(r.update, 32), now, now - REQUEST_MS)];
  if (known?.approved && r.lastStopAt) writes.push(env.DB.prepare('INSERT OR IGNORE INTO stops (device, stopped_at, room, detail) VALUES (?1, ?2, ?3, ?4)')
    .bind(device, r.lastStopAt, r.room, text(r.lastStop, 200)));
  const results = await env.DB.batch(writes);
  if (results[1]?.meta.changes) await env.DB.prepare('DELETE FROM stops WHERE stopped_at < ?1').bind(now - STOP_DAYS * DAY).run();
  if (!known?.approved) return json({pending: true}, 202);
  if (known.update_code <= r.versionCode || !requestLive(known, now)) return new Response(null, {status: 204});
  return json({update: known.update_code, ...known.update_name && {name: known.update_name}});
}
// GitHub answers 429 now and then because Workers share addresses; another try a moment later usually works.
async function readRelease(env, path, tries) {
  for (let left = tries - 1; ; left--) {
    const response = await fetch(`${env.RELEASES_URL || RELEASES_URL}/${path}/update.json`, {headers: {'user-agent': 'roomorder-status'}, signal: AbortSignal.timeout(5000)});
    if (response.ok) {
      const m = JSON.parse(await response.text());
      if (!whole(m.versionCode, 1e6)) throw new Error('no version');
      return {versionCode: m.versionCode, versionName: text(m.versionName, 32)};
    }
    await response.body?.cancel();
    if (left <= 0 || response.status !== 429 && response.status < 500) throw new Error(`HTTP ${response.status}`);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}
// The published version, so a fleet that is entirely out of date does not look current. Kept in the database, so
// every copy of this Worker shares one check a minute and a failed check shows the last known version.
async function latestRelease(env, fresh = false) {
  const now = Date.now(), row = await env.DB.prepare('SELECT * FROM latest_release WHERE id = 1').first();
  const known = row?.version_code ? {versionCode: row.version_code, versionName: row.version_name} : null;
  if (!fresh && row && now - row.checked_at < RELEASE_MS) return known;
  let latest = known;
  try {
    latest = await readRelease(env, 'latest/download', fresh || !known ? 3 : 1);
  } catch (error) { // Tried again in a minute.
    console.warn('release check failed', String(error));
  }
  await env.DB.prepare('INSERT OR REPLACE INTO latest_release (id, version_code, version_name, checked_at) VALUES (1, ?1, ?2, ?3)')
    .bind(latest?.versionCode ?? 0, latest?.versionName ?? '', now).run();
  return latest;
}
async function status(env) {
  const [[tablets, stops], latest] = await Promise.all([env.DB.batch([
    env.DB.prepare('SELECT * FROM tablets ORDER BY room, device'),
    env.DB.prepare('SELECT * FROM stops ORDER BY stopped_at DESC LIMIT ?1').bind(RECENT_STOPS)]), latestRelease(env)]);
  const now = Date.now();
  return json({now, latest, tablets: tablets.results.map(t => requestLive(t, now) ? t : {...t, update_code: 0}), stops: stops.results});
}
async function change(request, env, device) {
  const role = {store: 1, test: 2}[new URL(request.url).searchParams.get('as')];
  if (request.method === 'POST' && !role) return json({error: 'invalid'}, 400);
  const result = await (request.method === 'POST' ? env.DB.prepare("UPDATE tablets SET approved = ?2, update_code = CASE WHEN ?2 = 1 AND update_name <> '' THEN 0 ELSE update_code END WHERE device = ?1").bind(device, role)
    : env.DB.prepare('DELETE FROM tablets WHERE device = ?1').bind(device)).run();
  return result.meta.changes ? new Response(null, {status: 204}) : json({error: 'not_found'}, 404);
}
// Only names a published version; the tablet downloads and verifies it from the release itself.
// ?version= names a release that need not be the latest, for test tablets only.
async function requestUpdate(request, env, device) {
  const name = new URL(request.url).searchParams.get('version'), now = Date.now();
  let result;
  if (request.method === 'DELETE') result = await env.DB.prepare('UPDATE tablets SET update_code = 0 WHERE device = ?1').bind(device).run();
  else if (name !== null) {
    if (!/^\d{1,3}(\.\d{1,3}){1,3}$/.test(name)) return json({error: 'invalid'}, 400);
    let named = null;
    try { named = await readRelease(env, 'download/v' + name, 3); } catch (error) { console.warn('release read failed', name, String(error)); }
    if (named?.versionName !== name) return json({error: 'no_such_release'}, 422);
    result = await env.DB.prepare('UPDATE tablets SET update_code = ?2, update_name = ?3, update_at = ?4 WHERE device = ?1 AND approved = 2 AND version_code >= ?5 AND version_code < ?2')
      .bind(device, named.versionCode, name, now, NAMED_UPDATE_VERSION).run();
  } else {
    const latest = await latestRelease(env, true); // The tablet installs exactly this version, so an old answer would never be installed.
    if (!latest) return json({error: 'release_unknown'}, 503);
    result = await env.DB.prepare("UPDATE tablets SET update_code = ?2, update_name = '', update_at = ?4 WHERE device = ?1 AND approved > 0 AND version_code >= ?3 AND version_code < ?2")
      .bind(device, latest.versionCode, REMOTE_UPDATE_VERSION, now).run();
  }
  return result.meta.changes ? new Response(null, {status: 204}) : json({error: 'not_applicable'}, 409);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url), {pathname} = url, {method} = request;
    // The administrator key must not be typed on an unencrypted page. Local checks run without https.
    if (url.protocol === 'http:' && url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      url.protocol = 'https:';
      return Response.redirect(url.href, 308);
    }
    if (pathname === '/report' && method === 'POST') return report(request, env);
    if (pathname === '/' && method === 'GET') return new Response(BOARD, {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=31536000',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"}});
    const [, device, action] = pathname.match(/^\/api\/tablets\/([0-9a-f]{64})(\/update)?$/) || [];
    if (pathname === '/api/status' && method === 'GET' || device && (method === 'POST' || method === 'DELETE')) {
      if (!await isAdmin(request, env)) return json({error: 'unauthorized'}, 401);
      return action ? requestUpdate(request, env, device) : device ? change(request, env, device) : status(env);
    }
    return json({error: 'not_found'}, 404);
  },
};
