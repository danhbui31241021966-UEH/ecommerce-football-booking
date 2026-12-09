// Mục 4: các lỗi báo sáng nay: còn / hết / đổi dạng. Chỉ lệnh vô hại; đơn QA tạo ra (1 đơn) được hủy ở cuối.
import { login, Sess, USERS } from './lib.mjs';
const S = await login(['khach1', 'khach2', 'khach3', 'chusan1', 'chusan2']);
const stamp = () => new Date().toTimeString().slice(0, 8);
const sn = (t) => String(t).replace(/\s+/g, ' ').slice(0, 110);
const P = (...a) => console.log(stamp(), ...a);
const pub = new Sess('p'); pub.file = '/dev/null'; pub.save = () => {};
P('--- 1. %FF trên route có :id');
const pctRoutes = (id) => [['khach2', `/api/bookings/${id}`], ['khach2', `/api/venues/${id}`], ['khach2', `/api/venues/${id}/schedule?date=2026-12-10`], ['khach2', `/api/requests/${id}`], ['khach2', `/api/matches/${id}`], ['khach2', `/api/transfers/${id}`], ['khach2', `/api/leagues/${id}`], ['chusan2', `/api/owner/leagues/${id}`], ['chusan2', `/api/owner/venues/${id}/schedule?date=2026-12-10`]];
const res = {};
for (const id of ['%FF', '%', '%E0%A4%A', '%00', '%C0%AF']) for (const [w, u] of pctRoutes(id)) { const r = await S[w].get(u); (res[id] ||= []).push(r.status); if (r.status >= 500) P('  5xx', u, r.status, sn(r.text)); }
for (const [id, c] of Object.entries(res)) P(' ', id, 'mã trên 9 route:', c.join(','));
const r404 = await pub.get('/%FF'); P('  GET /%FF (tĩnh)', r404.status, sn(r404.text).slice(0, 50));
const g = await pub.get('/api/%FF'); P('  GET /api/%FF', g.status, sn(g.text));
P('--- 2. thân JSON lớn');
const created = [];
for (const kb of [49, 51, 60, 200]) { const body = JSON.stringify({ courtId: 1, date: '2026-12-10', start: '06:00', note: 'x'.repeat(kb * 1024) }); /* thân ≤50KB hợp lệ SẼ TẠO ĐƠN thật: phải dọn theo id */ const r = await S.khach2.req('POST', '/api/bookings', body, { raw: true, headers: { 'content-type': 'application/json' } }); P(`  ${kb}KB ->`, r.status, sn(r.text)); if (r.status === 201) created.push(r.json.id); }
P('--- 3. courtId mảng / id dạng khác (đã dọn nếu tạo ra đơn)');
for (const c of [[1], ['1'], [1, 2], { x: 1 }, '1', ' 1', '0x1', '1e0', true]) { const r = await S.khach2.post('/api/bookings', { courtId: c, date: '2026-12-11', start: '07:00', note: 'QA test' }); P('  courtId', JSON.stringify(c), '->', r.status, sn(r.text).slice(0, 80)); if (r.status === 201) { created.push(r.json.id); break; } if (r.status === 200) break; }
const own = (await S.khach2.get('/api/bookings/mine')).json[0].id;
for (const id of [`0x${own.toString(16)}`, `${own}.0`, `${own}e0`, `%20${own}`, `${own}abc`, `+${own}`, `0${own}`]) { const r = await S.khach2.get(`/api/bookings/${id}`); P('  GET /api/bookings/' + id, '(đơn của chính khach2 =', own + ') ->', r.status); }
for (const id of ['0x10', '16']) { const r = await S.khach1.get(`/api/bookings/${id}`); P('  khach1 GET /api/bookings/' + id, '->', r.status, r.status === 200 ? 'userId?=' + r.json.customerName : ''); }
P('--- 4. topup-received của người không liên quan');
for (const id of [1, 2, 4, 5]) { const r = await S.khach3.post(`/api/matches/${id}/topup-received`, {}); P('  khach3 POST matches/' + id + '/topup-received ->', r.status, sn(r.text)); }
P('--- 5. /styleguide');
for (const u of ['/styleguide', '/styleguide.html', '/styleguide/', '/js/api-mock.js']) { const r = await pub.get(u); P(' ', u, r.status, r.headers.get('location') || '', sn(r.text).slice(0, 50)); }
P('--- 6. khách đặt sân tự xác nhận -> chủ sân có thông báo?');
const before = (await S.chusan1.get('/api/notifications')).json; const maxId = Math.max(0, ...before.items.map((n) => n.id));
const r = await S.khach2.post('/api/bookings', { courtId: 1, date: '2026-12-11', start: '08:00', note: 'QA test' });
P('  khach2 đặt sân 1/court 1 12-11 08:00 ->', r.status, r.json?.status, 'id', r.json?.id); if (r.status === 201) created.push(r.json.id);
if (r.status === 201) {
  const t0 = Date.now(); let seen = null;
  for (let i = 0; i < 20 && !seen; i++) { const n = (await S.chusan1.get('/api/notifications')).json; seen = n.items.find((x) => x.id > maxId && x.bookingId === r.json.id); if (!seen) await new Promise((z) => setTimeout(z, 150)); }
  P('  chusan1 nhận thông báo:', seen ? `có, id ${seen.id}, sau ~${Date.now() - t0}ms: "${sn(seen.message)}" link=${seen.link}` : 'KHÔNG (sau 3 giây)');
  const own2 = await S.chusan1.get(`/api/bookings/${r.json.id}`); P('  chusan1 mở đơn ở link của thông báo ->', own2.status);
}
P('--- 7. độ uy tín tài khoản mẫu (chỉ đọc)');
for (const k of ['khach1', 'khach2', 'khach3']) { const x = (await S[k].get('/api/bookings/reliability')).json; P(' ', k, JSON.stringify({ noShows: x.noShows, lateCancels: x.lateCancels, violations: x.violations, max: x.maxViolations, restricted: x.restricted })); }
const gate = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['khachnen' + String(i + 1).padStart(2, '0'), null])); // không đăng nhập thêm
P('--- 8. dọn');
for (const id of created) { const c = await S.khach2.post(`/api/bookings/${id}/cancel`, { reason: 'QA test dọn' }); P('  hủy', id, c.status, c.json?.status); }
