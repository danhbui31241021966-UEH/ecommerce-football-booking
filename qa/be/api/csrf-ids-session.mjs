// Mục 1 (CSRF, id lạ) và mục 4 (phiên). Chỉ dùng lệnh vô hại; 1 lần đăng nhập thêm (khach3, phiên tạm bị đăng xuất).
import { login, Sess, USERS, DEMO_PW } from './lib.mjs';
const S = await login(['khach2', 'chusan2']);
const log = (...a) => console.log(...a);
const sn = (t) => String(t).replace(/\s+/g, ' ').slice(0, 110);
const leaky = (t) => /stack|at .*\.js|ER_|SQL|mysql|node_modules|\bselect\b.*\bfrom\b|Cannot |TypeError|ReferenceError/i.test(t);

log('== CSRF (đích: id không tồn tại, vô hại) ==');
const T = 99999999;
const csrfCases = [['POST', `/api/notifications/${T}/read`], ['POST', '/api/bookings', { courtId: 1 }], ['PUT', `/api/bookings/${T}/refund-bank`, {}], ['DELETE', `/api/waitlist/${T}`], ['POST', '/api/auth/logout-noop-check']];
for (const [who, s] of [['khach2', S.khach2], ['chusan2', S.chusan2]]) {
  const okTok = s.csrf;
  for (const [m, u, b] of [['POST', `/api/notifications/${T}/read`, {}], ['PUT', `/api/bookings/${T}/refund-bank`, {}], ['DELETE', `/api/waitlist/${T}`, undefined], ['POST', `/api/owner/blocks`, {}], ['POST', '/api/bookings', {}], ['POST', '/api/auth/email/confirm', {}]]) {
    const none = await s.req(m, u, b, { csrf: false });
    const bad = await s.req(m, u, b, { csrf: false, headers: { 'x-csrf-token': 'sai-token' } });
    const other = await s.req(m, u, b, { csrf: false, headers: { 'x-csrf-token': who === 'khach2' ? S.chusan2.csrf : S.khach2.csrf } });
    const good = await s.req(m, u, b, { csrf: false, headers: { 'x-csrf-token': okTok } });
    log(who, m, u, '| thiếu:', none.status, '| sai:', bad.status, '| token phiên khác:', other.status, '| đúng:', good.status);
  }
}
const anon = new Sess('a'); anon.file = '/dev/null'; anon.save = () => {};
log('đăng nhập không có token ->', (await anon.post('/api/auth/login', { identifier: USERS.khach3, password: 'x' }, { csrf: false })).status);
log('đăng xuất không có token ->', (await anon.post('/api/auth/logout', {}, { csrf: false })).status);
const ct = await S.khach2.req('POST', `/api/notifications/${T}/read`, 'a=b', { raw: true, headers: { 'content-type': 'text/plain', 'x-csrf-token': S.khach2.csrf } }); log('text/plain có token đúng ->', ct.status);
const ct2 = await S.khach2.req('POST', `/api/notifications/${T}/read`, 'a=b', { raw: true, csrf: false, headers: { 'content-type': 'application/x-www-form-urlencoded' } }); log('form-encoded không token (kiểu CSRF từ trang ngoài) ->', ct2.status);

log('== id lạ (GET, vô hại) ==');
const ids = ['-1', '0', 'abc', '1.5', '1e3', '99999999999999999999', '9223372036854775807', "1'%20OR%20'1'='1", '%00', '%FF', 'undefined', 'NaN', '0x10', ' 1'.replace(' ', '%20')];
const paths = (id) => [`/api/bookings/${id}`, `/api/venues/${id}`, `/api/venues/${id}/schedule?date=2026-12-10`, `/api/requests/${id}`, `/api/matches/${id}`, `/api/transfers/${id}`, `/api/leagues/${id}`, `/api/owner/leagues/${id}`, `/api/owner/venues/${id}/schedule?date=2026-12-10`];
const bad = [];
for (const id of ids) for (const u of paths(id)) {
  const s = u.includes('/owner/') ? S.chusan2 : S.khach2;
  const r = await s.get(u);
  const flag = r.status >= 500 || leaky(r.text) || r.status === 200;
  if (flag) bad.push(`${u} -> ${r.status} ${sn(r.text)}`);
}
log('lệnh GET id lạ:', ids.length * 9, '| bất thường (5xx / lộ lỗi nội bộ / 200):', bad.length); bad.forEach((x) => log('  ', x));
const wr = [['POST', '/api/bookings', { courtId: -1, date: '2026-12-10', start: '06:00' }], ['POST', '/api/bookings', { courtId: 'abc', date: '2026-12-10', start: '06:00' }], ['POST', '/api/bookings', { courtId: 1e30, date: '2026-12-10', start: '06:00' }], ['POST', '/api/bookings', { courtId: [1], date: '2026-12-10', start: '06:00' }], ['POST', '/api/bookings', { courtId: { $gt: 0 }, date: '2026-12-10', start: '06:00' }], ['POST', '/api/bookings', { courtId: 1, date: '2026-12-10', start: '06:00', note: 'x'.repeat(40000) }], ['POST', '/api/bookings', { courtId: 1, date: "2026-12-10' OR 1=1", start: '06:00' }], ['POST', '/api/bookings', { courtId: 1, date: '9999-12-31', start: '06:00' }], ['POST', '/api/bookings', { courtId: 1, date: '2020-01-01', start: '06:00' }], ['POST', '/api/bookings/-1/cancel', {}], ['POST', '/api/bookings/abc/cancel', {}], ['POST', '/api/waitlist', { courtId: -5, date: '2026-12-10', start: '06:00' }]];
for (const [m, u, b] of wr) { const r = await S.khach2.req(m, u, b); log('ghi ', m, u, sn(JSON.stringify(b)).slice(0, 60), '->', r.status, sn(r.text).slice(0, 70), leaky(r.text) ? '<<<< LỘ' : ''); }
const big = await S.khach2.req('POST', '/api/bookings', 'x'.repeat(60000), { raw: true, headers: { 'content-type': 'application/json' } }); log('thân 60KB ->', big.status, sn(big.text));
// chủ sân: giá âm / lớn, trường lạ (mọi lệnh bị từ chối nên không đổi dữ liệu)
const cp = await S.chusan2.put('/api/owner/courts/4', { price: -1 }); log('chusan2 sân con 4 giá -1 ->', cp.status, sn(cp.text));
const cp2 = await S.chusan2.put('/api/owner/courts/4', { price: 'abc' }); log('chusan2 sân con 4 giá chữ ->', cp2.status, sn(cp2.text));
const cp3 = await S.chusan2.put('/api/owner/courts/4', { price: 99999999999 }); log('chusan2 sân con 4 giá 99999999999 ->', cp3.status, sn(cp3.text));
const vo = await S.chusan2.put('/api/owner/venues/2', { ownerId: 2, owner_id: 2 }); log('chusan2 đổi ownerId sân 2 ->', vo.status);
const still = (await S.chusan2.get('/api/owner/venues')).json.some((v) => v.id === 2); const c1 = (await login(['chusan1'])).chusan1; const gone = (await c1.get('/api/owner/venues')).json.some((v) => v.id === 2);
log('sau đó sân 2 vẫn của chusan2:', still, '| chusan1 thấy sân 2:', gone);

log('== PHIÊN ==');
const probe = async (label, cookie) => { const s = new Sess('p'); s.file = '/dev/null'; s.save = () => {}; s.cookie = cookie; const me = await s.get('/api/auth/me'); const nt = await s.get('/api/notifications'); const bk = await s.get('/api/bookings/mine'); log(label, '| /me:', me.status, JSON.stringify(me.json), '| notifications:', nt.status, '| bookings/mine:', bk.status, sn(bk.text).slice(0, 60), leaky(me.text + nt.text + bk.text) ? '<<<< LỘ' : ''); };
await probe('không cookie', '');
await probe('cookie rác', 'fb.sid=rac');
await probe('cookie rác dài 8KB', 'fb.sid=' + 'A'.repeat(8000));
await probe('sid đúng định dạng, sai chữ ký', 'fb.sid=s%3Aabcdefabcdefabcdefabcdef.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
await probe('cookie không có tiền tố s:', 'fb.sid=' + (S.khach2.cookie.split('=')[1].split('.')[0].replace(/^s%3A/, '')));
await probe('cookie có ký tự lạ', 'fb.sid=%E0%A4%A');
await probe('hai cookie fb.sid (cái đầu rác)', 'fb.sid=rac; ' + S.khach2.cookie);
// dùng lại cookie sau đăng xuất + cố định phiên
const t = new Sess('khach3-tmp'); t.file = '/dev/null'; t.save = () => {};
await t.fetchCsrf(); const pre = t.cookie;
const li = await t.post('/api/auth/login', { identifier: USERS.khach3, password: DEMO_PW }); log('đăng nhập khach3 tạm ->', li.status);
log('cookie đổi sau đăng nhập (chống cố định phiên):', pre !== t.cookie);
await probe('cookie TRƯỚC đăng nhập (đã đăng nhập sau đó)', pre);
await t.fetchCsrf(); const old = t.cookie, tok = t.csrf;
await probe('cookie phiên mới', old);
const lo = await t.post('/api/auth/logout', {}); log('đăng xuất ->', lo.status, lo.headers.getSetCookie().map((c) => c.replace(/fb\.sid=[^;]+/, 'fb.sid=<ẩn>')).join('|'));
await probe('cookie CŨ sau đăng xuất', old);
const w = new Sess('w'); w.file = '/dev/null'; w.save = () => {}; w.cookie = old; w.csrf = tok;
log('ghi bằng cookie+token cũ sau đăng xuất ->', (await w.post(`/api/notifications/${T}/read`, {})).status);
log('đăng xuất lần 2 bằng cookie cũ ->', (await w.post('/api/auth/logout', {})).status);
