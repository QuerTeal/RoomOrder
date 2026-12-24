// Tablet status board. Tablets POST /report with REPORT_KEY; the board reads /api/status with ADMIN_KEY.
// Stores only what the tablets report: no addresses, cart contents or order data.
const MAX_BODY = 2048, STOP_DAYS = 30, RECENT_STOPS = 30;
const STATES = new Set(['active', 'resting', 'cleaning', 'stopped', 'error']);
const PAGES = new Set(['menu', 'cart', 'checkout', 'order', 'other', 'external']);
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}});
async function digest(value) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)); }
async function authorized(request, secret) {
  const header = request.headers.get('authorization') || '';
  if (!secret || !header.startsWith('Bearer ')) return false;
  return crypto.subtle.timingSafeEqual(await digest(header.slice(7)), await digest(secret));
}
const text = (value, max) => typeof value === 'string' ? value.slice(0, max) : '';
const whole = (value, max) => Number.isInteger(value) && value >= 0 && value <= max ? value : null;
function parseReport(body) {
  const room = whole(body?.room, 99), versionCode = whole(body?.versionCode, 1_000_000), retries = whole(body?.retries, 1000), stops = whole(body?.stops, 1_000_000);
  const lastStopAt = whole(body?.lastStopAt, Number.MAX_SAFE_INTEGER);
  if (!room || versionCode === null || retries === null || stops === null || lastStopAt === null) return null;
  if (!STATES.has(body.state) || !PAGES.has(body.page) || typeof body.recovered !== 'boolean') return null;
  return {room, versionCode, retries, stops, lastStopAt, state: body.state, page: body.page, recovered: body.recovered,
    version: text(body.version, 32), update: text(body.update, 32), lastStop: text(body.lastStop, 200)};
}
async function report(request, env) {
  if (!await authorized(request, env.REPORT_KEY)) return json({error: 'unauthorized'}, 401);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({error: 'too_large'}, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({error: 'invalid'}, 400); }
  const r = parseReport(body);
  if (!r) return json({error: 'invalid'}, 400);
  const now = Date.now(), writes = [env.DB.prepare(`INSERT INTO tablets (room, version, version_code, state, page, recovered, retries, stops, update_status, received_at)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
    ON CONFLICT (room) DO UPDATE SET version = ?2, version_code = ?3, state = ?4, page = ?5, recovered = ?6, retries = ?7, stops = ?8, update_status = ?9, received_at = ?10`)
    .bind(r.room, r.version, r.versionCode, r.state, r.page, r.recovered ? 1 : 0, r.retries, r.stops, r.update, now)];
  if (r.lastStopAt) writes.push(env.DB.prepare('INSERT OR IGNORE INTO stops (room, stopped_at, detail) VALUES (?1, ?2, ?3)').bind(r.room, r.lastStopAt, r.lastStop));
  const results = await env.DB.batch(writes);
  if (results[1]?.meta.changes) await env.DB.prepare('DELETE FROM stops WHERE stopped_at < ?1').bind(now - STOP_DAYS * 86_400_000).run();
  return new Response(null, {status: 204});
}
async function status(request, env) {
  if (!await authorized(request, env.ADMIN_KEY)) return json({error: 'unauthorized'}, 401);
  const [tablets, stops] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM tablets ORDER BY room'),
    env.DB.prepare('SELECT * FROM stops ORDER BY stopped_at DESC LIMIT ?1').bind(RECENT_STOPS)]);
  return json({now: Date.now(), tablets: tablets.results, stops: stops.results});
}
export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (pathname === '/report' && request.method === 'POST') return report(request, env);
    if (pathname === '/api/status' && request.method === 'GET') return status(request, env);
    if (pathname === '/' && request.method === 'GET') return new Response(BOARD, {headers: {'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'"}});
    return json({error: 'not_found'}, 404);
  },
};
const BOARD = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>태블릿 현황</title>
<style>
:root{--bg:#f4f6fa;--card:#fff;--ink:#192438;--sub:#5d6b82;--line:#dfe5ee;--ok:#12805c;--warn:#b25e00;--bad:#c62f3b;--mute:#6b7688}
@media (prefers-color-scheme:dark){:root{--bg:#10151f;--card:#1a2230;--ink:#e8edf5;--sub:#9fadc2;--line:#2c3648;--ok:#4cc79c;--warn:#f0a94c;--bad:#ff7a84;--mute:#9aa6b8}}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif}
main{max-width:960px;margin:0 auto;padding:24px 16px}h1{font-size:24px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 8px}p{color:var(--sub);margin:0 0 16px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px}.card h3{margin:0;font-size:20px;display:flex;justify-content:space-between;gap:8px;align-items:center}
.badge{font-size:14px;font-weight:600}.ok{color:var(--ok)}.warn{color:var(--warn)}.bad{color:var(--bad)}.mute{color:var(--mute)}
.card div{color:var(--sub);font-size:14px;margin-top:4px}ul{list-style:none;margin:0;padding:0}li{padding:8px 0;border-bottom:1px solid var(--line);font-size:14px;overflow-wrap:anywhere}
form{display:flex;gap:8px;flex-wrap:wrap}input{flex:1;min-width:0;font:inherit;padding:12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)}button{font:inherit;padding:12px 20px;border:0;border-radius:8px;background:#2272eb;color:#fff}
</style></head><body><main><h1>태블릿 현황</h1><p id="note"></p>
<form id="login" hidden><input id="key" type="password" autocomplete="off" placeholder="관리자 키" aria-label="관리자 키"><button>열기</button></form>
<section id="grid" class="grid"></section><h2 id="stopsTitle" hidden>최근 자동 정리 중단</h2><ul id="stops"></ul></main>
<script>
const STALE=180000,labels={active:['사용 중','ok'],resting:['쉬는 중','ok'],cleaning:['정리 중','ok'],stopped:['자동 정리 중단','bad'],error:['페이지 오류','bad']};
const pages={menu:'메뉴',cart:'장바구니',checkout:'결제',order:'주문',other:'기타',external:'외부 페이지'};
const reasons={unrecognized_cart:'장바구니를 읽지 못함',delete_timeout:'삭제 응답 없음',unsafe_page:'안전하지 않은 화면',missing_delete_control:'삭제 버튼 없음'};
const $=id=>document.getElementById(id);
const load=()=>{try{return localStorage.getItem('adminKey')||''}catch{return ''}},store=v=>{try{v?localStorage.setItem('adminKey',v):localStorage.removeItem('adminKey')}catch{}};
let key=load(),timer=0;
const ago=ms=>{const m=Math.floor(ms/60000);return m<1?'방금':m<60?m+'분 전':m<1440?Math.floor(m/60)+'시간 전':Math.floor(m/1440)+'일 전'};
const when=ms=>new Date(ms).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
function line(text,cls){const d=document.createElement('div');d.textContent=text;if(cls)d.className=cls;return d}
function card(t,now,newest){
 const stale=now-t.received_at>STALE,[label,cls]=stale?['연결 끊김','mute']:labels[t.state]||[t.state,'mute'],c=document.createElement('article');c.className='card';
 const h=document.createElement('h3');h.textContent=t.room+'번방';const b=document.createElement('span');b.className='badge '+cls;b.textContent=label;h.append(b);c.append(h);
 c.append(line('마지막 보고 '+ago(now-t.received_at)));
 c.append(line('버전 '+t.version,t.version_code<newest?'warn':''));
 c.append(line('화면 '+(pages[t.page]||t.page)));
 if(t.stops)c.append(line('앱 실행 후 중단 '+t.stops+'회'+(t.retries?', 재시도 '+t.retries+'회':''),'warn'));
 if(t.recovered)c.append(line('화면 복구 후 주문내역 미확인','warn'));
 return c}
function stopText(s){const reason=s.detail.match(/reason=(\\S*)/)?.[1];return s.room+'번방 · '+when(s.stopped_at)+' · '+(reasons[reason]||'')+' '+s.detail}
async function refresh(){
 clearTimeout(timer);
 if(!key){$('login').hidden=false;$('note').textContent='관리자 키를 입력해 주세요.';return}
 try{
  const r=await fetch('/api/status',{headers:{authorization:'Bearer '+key}});
  if(r.status===401){key='';store('');$('grid').replaceChildren();$('stops').replaceChildren();$('login').hidden=false;$('note').textContent='키가 맞지 않습니다.';return}
  if(!r.ok)throw 0;
  const d=await r.json(),newest=Math.max(0,...d.tablets.map(t=>t.version_code));
  $('login').hidden=true;$('note').textContent=d.tablets.length?when(d.now)+' 기준 · 30초마다 새로고침':'아직 보고한 태블릿이 없습니다.';
  $('grid').replaceChildren(...d.tablets.map(t=>card(t,d.now,newest)));
  $('stopsTitle').hidden=!d.stops.length;
  $('stops').replaceChildren(...d.stops.map(s=>{const li=document.createElement('li');li.textContent=stopText(s);return li}));
 }catch{$('note').textContent='서버에 연결하지 못했습니다. 다시 시도합니다.'}
 timer=setTimeout(refresh,30000)}
$('login').addEventListener('submit',e=>{e.preventDefault();key=$('key').value.trim();$('key').value='';store(key);refresh()});
refresh();
</script></body></html>`;
