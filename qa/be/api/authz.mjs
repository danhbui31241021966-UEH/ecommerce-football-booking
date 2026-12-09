// Mục 1: bảng phân quyền ở tầng HTTP. Ghi kết quả vào qa/be/api/result-authz.md.
// Lệnh ghi lên dữ liệu người khác chọn mục tiêu ở trạng thái kết thúc khi có thể; nếu một lệnh "mong bị từ chối" lại trả 2xx thì dừng ngay.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { login, Sess, BASE } from './lib.mjs';

const IMAGE = process.argv[2] || 'unknown'; // tên image đang chạy (vps.sh status) để đặt tên tệp kết quả
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), `result-authz-${IMAGE}.md`);
const rows = [];
let blocked = false;
const short = (t) => String(t ?? '').replace(/\s+/g, ' ').slice(0, 110);
// pass: dùng 'deny' (mong 401/403/404, không 2xx), hoặc danh sách mã cụ thể, hoặc 'allow' (mong không phải 401/403).
async function t(who, label, sess, method, url, body, expect, opts = {}) {
  const r = await sess.req(method, url, body, opts);
  let ok;
  if (expect === 'deny') ok = [401, 403, 404].includes(r.status) ;
  else if (expect === 'denyAny') ok = r.status >= 400 && r.status < 500; // bất kỳ 4xx: 400 nghĩa là kiểm dữ liệu chạy trước kiểm quyền, chưa kết luận
  else if (expect === 'allow') ok = ![401, 403, 0].includes(r.status) && r.status < 500;
  else ok = [].concat(expect).includes(r.status);
  const note = expect === 'denyAny' && r.status === 400 ? ' (400: kiểm dữ liệu trước quyền, chưa kết luận)' : '';
  rows.push({ who, label, method, url, expect: Array.isArray(expect) ? expect.join('/') : expect, status: r.status, ok, body: short(r.text) + note });
  if (r.status >= 500) rows.at(-1).ok = false;
  if (!ok && r.status >= 200 && r.status < 300 && /deny/.test(String(expect))) {
    blocked = true;
    console.log(`!!! CHẶN: ${who} ${method} ${url} -> ${r.status} ${short(r.text)}`);
    flush();
    process.exit(2);
  }
  return r;
}
function flush() {
  const head = `# Kết quả phân quyền HTTP, image ${IMAGE} (${new Date().toISOString()})\n\nBase: ${BASE}\n\n| ai | làm gì | mong đợi | mã | đạt | thân (rút gọn) |\n|---|---|---|---|---|---|\n`;
  fs.writeFileSync(OUT, head + rows.map((r) => `| ${r.who} | ${r.method} ${r.url} ${r.label || ''} | ${r.expect} | ${r.status} | ${r.ok ? 'đạt' : 'LỖI'} | ${r.body.replace(/\|/g, '/')} |`).join('\n') + '\n');
}

const S = await login(['khach1', 'khach2', 'khach3', 'chusan1', 'chusan2']);
const anon = new Sess('anon-' + process.pid); anon.file = '/dev/null'; anon.save = () => {};
await anon.fetchCsrf();
const noCsrf = new Sess('anon2'); noCsrf.file = '/dev/null'; noCsrf.save = () => {}; // không phiên, không token
const admin = (await import('./lib.mjs')).adminSess(); await admin.fetchCsrf();
const BOGUS = 99999999;

// ---- A. Ma trận theo vai trò, id không tồn tại: kiểm chặn theo vai trò, không động vào dữ liệu ----
// [method, path, role được phép, body]. Admin đã bị loại khỏi nhóm "được phép" vì chỉ đọc.
const C = 'customer', O = 'owner', A = 'admin', ANY = 'any';
const routes = [
  ['GET', '/api/bookings/mine', C], ['GET', '/api/bookings/reliability', C], ['GET', `/api/bookings/${BOGUS}`, ANY],
  ['POST', '/api/bookings', C, {}], ['POST', `/api/bookings/${BOGUS}/cancel`, C, {}], ['PUT', `/api/bookings/${BOGUS}/refund-bank`, C, {}],
  ['POST', `/api/bookings/${BOGUS}/transfer`, C, {}],
  ['POST', '/api/waitlist', C, {}], ['GET', '/api/waitlist/mine', C], ['DELETE', `/api/waitlist/${BOGUS}`, C],
  ['GET', '/api/notifications', ANY], ['POST', `/api/notifications/${BOGUS}/read`, ANY, {}],
  ['POST', '/api/matches', C, {}], ['GET', '/api/matches/mine', C], ['POST', `/api/matches/${BOGUS}/join`, C, {}], ['POST', `/api/matches/${BOGUS}/result`, C, {}],
  ['PUT', `/api/matches/${BOGUS}/bank`, C, {}], ['POST', `/api/matches/${BOGUS}/topup-received`, C, {}], ['DELETE', `/api/matches/${BOGUS}`, C],
  ['POST', '/api/requests', C, {}], ['GET', '/api/requests/mine', C], ['GET', `/api/requests/${BOGUS}`, C], ['DELETE', `/api/requests/${BOGUS}`, C], ['POST', `/api/requests/${BOGUS}/accept`, C, {}],
  ['GET', '/api/transfers/mine', C], ['POST', `/api/transfers/${BOGUS}/claim`, C, {}], ['DELETE', `/api/transfers/${BOGUS}`, C],
  ['GET', '/api/owner/transfers', O], ['POST', `/api/owner/transfers/${BOGUS}/confirm`, O, {}], ['POST', `/api/owner/transfers/${BOGUS}/reject`, O, {}],
  ['GET', '/api/owner/bookings', O], ['POST', '/api/owner/bookings', O, {}], ['PUT', `/api/owner/bookings/${BOGUS}`, O, {}],
  ...['approve', 'reject', 'cancel', 'paid', 'refund', 'attendance'].map((a) => ['POST', `/api/owner/bookings/${BOGUS}/${a}`, O, {}]),
  ['GET', '/api/owner/venues', O], ['POST', '/api/owner/venues', O, {}], ['PUT', `/api/owner/venues/${BOGUS}`, O, {}], ['POST', `/api/owner/venues/${BOGUS}/courts`, O, {}],
  ['PUT', `/api/owner/courts/${BOGUS}`, O, {}], ['GET', `/api/owner/venues/${BOGUS}/schedule?date=2026-12-10`, O],
  ['POST', '/api/owner/blocks', O, {}], ['DELETE', `/api/owner/blocks/${BOGUS}`, O],
  ['GET', '/api/owner/matches', O], ['POST', `/api/owner/matches/${BOGUS}/confirm-part`, O, {}], ['POST', `/api/owner/matches/${BOGUS}/reject-guest`, O, {}],
  ['POST', `/api/owner/matches/${BOGUS}/result`, O, {}], ['POST', `/api/owner/matches/${BOGUS}/cancel`, O, {}], ['POST', `/api/owner/matches/${BOGUS}/refund`, O, {}],
  ['GET', '/api/owner/requests', O], ['POST', `/api/owner/requests/${BOGUS}/offers`, O, {}], ['DELETE', `/api/owner/offers/${BOGUS}`, O],
  ['GET', '/api/owner/leagues', O], ['POST', '/api/owner/leagues', O, {}], ['GET', `/api/owner/leagues/${BOGUS}`, O], ['PUT', `/api/owner/leagues/${BOGUS}`, O, {}], ['DELETE', `/api/owner/leagues/${BOGUS}`, O],
  ['POST', `/api/owner/leagues/${BOGUS}/teams`, O, {}], ['PUT', `/api/owner/leagues/${BOGUS}/teams/1`, O, {}], ['DELETE', `/api/owner/leagues/${BOGUS}/teams/1`, O], ['POST', `/api/owner/leagues/${BOGUS}/teams/1/withdraw`, O, {}],
  ['POST', `/api/owner/leagues/${BOGUS}/fixtures`, O, {}], ['PUT', `/api/owner/leagues/${BOGUS}/plan`, O, {}], ['POST', `/api/owner/leagues/${BOGUS}/auto-plan`, O, {}], ['POST', `/api/owner/leagues/${BOGUS}/publish`, O, {}],
  ['POST', `/api/owner/leagues/${BOGUS}/matches/1/reschedule`, O, {}], ['POST', `/api/owner/leagues/${BOGUS}/matches/1/score`, O, {}],
  ['GET', '/api/owner/bank-events', O], ['POST', `/api/owner/bank-events/${BOGUS}/resolve`, O, {}],
  ['GET', '/api/admin/users', A], ['POST', '/api/admin/owners', A, {}], ['POST', `/api/admin/users/${BOGUS}/active`, A, { active: true }], ['GET', '/api/admin/logs', A],
  ['GET', '/api/admin/bookings', A],
  ...['cancel', 'paid', 'refund', 'attendance'].map((a) => ['POST', `/api/admin/bookings/${BOGUS}/${a}`, A, {}]),
  ['POST', '/api/auth/email/send', ANY, {}], ['PUT', '/api/auth/email', ANY, { email: 'x' }],
];
// Các lệnh mà vai trò đúng (hoặc admin) có thể thật sự tạo/gửi nếu gọi với thân rỗng: không gọi bằng vai trò được phép.
const skipAllowed = new Set(['POST /api/admin/owners', 'POST /api/auth/email/send', 'PUT /api/auth/email']);
const sessionOf = { customer: S.khach2, owner: S.chusan2, admin: admin, anon };
for (const [method, url, allowed, body] of routes) {
  const key = `${method} ${url.replace(/\?.*/, '')}`;
  for (const [role, sess] of Object.entries(sessionOf)) {
    const permitted = allowed === ANY ? role !== 'anon' : allowed === role;
    // Admin ở nhóm /api/admin: được phép nhưng chỉ đọc: bỏ lệnh ghi bằng vai trò đúng (ghi kiểm bằng id không tồn tại thì vô hại, giữ).
    if (permitted && skipAllowed.has(url === '/api/auth/email' ? `${method} ${url}` : key) ) continue;
    if (permitted && role === 'admin' && /\/api\/admin\/bookings\/\d+\/(cancel|paid|refund|attendance)$/.test(url)) { /* id không tồn tại: vô hại */ }
    if (permitted) await t(role, 'vai đúng, id không tồn tại', sess, method, url, body, 'allow');
    else await t(role, role === 'anon' ? 'chưa đăng nhập' : 'sai vai', sess, method, url, body, role === 'anon' ? [401] : [403]);
  }
}
flush();

// ---- B. Cùng vai trò nhưng khác chủ: khách↔khách ----
const k1b = (await S.khach1.get('/api/bookings/mine')).json; // chỉ đọc danh sách của khách A
const k1Terminal = k1b.filter((b) => ['expired', 'cancelled', 'completed', 'rejected'].includes(b.status)).map((b) => b.id);
for (const b of k1b) await t('khach2→khach1', 'đọc lịch đặt', S.khach2, 'GET', `/api/bookings/${b.id}`, undefined, 'deny');
for (const id of k1Terminal.slice(0, 3)) {
  await t('khach2→khach1', 'hủy lịch', S.khach2, 'POST', `/api/bookings/${id}/cancel`, { reason: 'QA test' }, 'deny');
  await t('khach2→khach1', 'sửa tk nhận hoàn', S.khach2, 'PUT', `/api/bookings/${id}/refund-bank`, { bin: '970436', account: '123456789', accountName: 'QA TEST' }, 'deny');
  await t('khach2→khach1', 'đăng pass', S.khach2, 'POST', `/api/bookings/${id}/transfer`, { askPrice: 1000 }, 'deny');
}
const k2b = (await S.khach2.get('/api/bookings/mine')).json;
for (const b of k2b) await t('khach1→khach2', 'đọc lịch đặt', S.khach1, 'GET', `/api/bookings/${b.id}`, undefined, 'deny');
for (const id of k2b.filter((b) => ['expired', 'cancelled'].includes(b.status)).map((b) => b.id)) await t('khach1→khach2', 'hủy lịch', S.khach1, 'POST', `/api/bookings/${id}/cancel`, { reason: 'QA test' }, 'deny');
// tin nhờ báo giá
for (const id of [1, 2, 3]) await t('khach2→khach1', 'đọc tin nhờ báo giá', S.khach2, 'GET', `/api/requests/${id}`, undefined, 'deny');
await t('khach2→khach1', 'nhận báo giá', S.khach2, 'POST', '/api/requests/3/accept', { offerId: 1 }, 'denyAny');
await t('khach2→khach1', 'hủy tin báo giá (đang chọn)', S.khach2, 'DELETE', '/api/requests/3', undefined, 'deny');
await t('khach1→khach2', 'đọc tin nhờ báo giá', S.khach1, 'GET', '/api/requests/4', undefined, 'deny');
// pass / kèo / hàng chờ
await t('khach1→khach2', 'rút pass của người khác', S.khach1, 'DELETE', '/api/transfers/1', undefined, 'denyAny');
await t('khach3→khach2', 'rút pass của người khác', S.khach3, 'DELETE', '/api/transfers/2', undefined, 'denyAny');
await t('khach2→khach1', 'rút hàng chờ của người khác', S.khach2, 'DELETE', '/api/waitlist/3', undefined, 'deny');
for (const id of [1, 2, 4, 5]) {
  await t('khach3→kèo', 'báo kết quả kèo không tham gia', S.khach3, 'POST', `/api/matches/${id}/result`, { winner: 'a' }, 'denyAny');
  await t('khach3→kèo', 'đặt tk nhận tiền kèo', S.khach3, 'PUT', `/api/matches/${id}/bank`, { bin: '970436', account: '123456789', accountName: 'QA TEST' }, 'denyAny');
  await t('khach3→kèo', 'xác nhận đã nhận tiền', S.khach3, 'POST', `/api/matches/${id}/topup-received`, {}, 'denyAny');
  await t('khach3→kèo', 'rút khỏi kèo không tham gia', S.khach3, 'DELETE', `/api/matches/${id}`, undefined, 'denyAny');
}
// thông báo: id người khác
const k1n = (await S.khach1.get('/api/notifications')).json.items.map((n) => n.id);
const k2n = (await S.khach2.get('/api/notifications')).json.items.map((n) => n.id);
rows.push({ who: 'khach1/khach2', label: 'danh sách thông báo không giao nhau', method: 'GET', url: '/api/notifications', expect: 'rỗng', status: 200, ok: !k1n.some((i) => k2n.includes(i)), body: `k1=${k1n.length} k2=${k2n.length} giao=${k1n.filter((i) => k2n.includes(i)).length}` });
for (const id of k1n.slice(0, 2)) await t('khach2→khach1', 'đánh dấu đã đọc thông báo', S.khach2, 'POST', `/api/notifications/${id}/read`, {}, 'deny');
flush();

// ---- C. Chủ sân B → sân chủ sân A (chusan1 sở hữu venue 1, court 1..3) ----
// Danh sách mặc định bị cắt 200 dòng (mới nhất trước, toàn đơn confirmed): lấy đơn kết thúc bằng bộ lọc trạng thái.
const c1Term = [...(await S.chusan1.get('/api/owner/bookings?status=completed')).json.slice(0, 1), ...(await S.chusan1.get('/api/owner/bookings?status=cancelled')).json.slice(0, 1)].map((b) => b.id);
const c1Live = (await S.chusan1.get('/api/owner/bookings?status=confirmed')).json.slice(0, 1).map((b) => b.id);
for (const id of [...c1Term, ...c1Live]) {
  await t('chusan2→chusan1', 'đọc lịch đặt', S.chusan2, 'GET', `/api/bookings/${id}`, undefined, 'deny');
}
for (const id of c1Term) {
  for (const a of ['approve', 'reject', 'cancel', 'paid', 'refund', 'attendance']) await t('chusan2→chusan1', a + ' lịch', S.chusan2, 'POST', `/api/owner/bookings/${id}/${a}`, { reason: 'QA test', note: 'QA test', result: 'completed', part: 'full' }, 'deny');
  await t('chusan2→chusan1', 'sửa lịch điện thoại', S.chusan2, 'PUT', `/api/owner/bookings/${id}`, { note: 'QA test' }, 'deny');
}
await t('chusan2→chusan1', 'đặt lịch điện thoại trên sân A', S.chusan2, 'POST', '/api/owner/bookings', { courtId: 1, date: '2026-12-11', start: '06:00', customerName: 'QA test', phone: '0900000000', note: 'QA test' }, 'denyAny');
await t('chusan2→chusan1', 'chặn giờ sân A', S.chusan2, 'POST', '/api/owner/blocks', { courtId: 1, date: '2026-12-11', start: '05:00', end: '06:00', reason: 'QA test' }, 'denyAny');
await t('chusan2→chusan1', 'xem lịch sân A', S.chusan2, 'GET', '/api/owner/venues/1/schedule?date=2026-12-10', undefined, 'deny');
await t('chusan2→chusan1', 'sửa thông tin sân A (thân rỗng)', S.chusan2, 'PUT', '/api/owner/venues/1', {}, 'deny');
await t('chusan2→chusan1', 'thêm sân con vào A', S.chusan2, 'POST', '/api/owner/venues/1/courts', { name: 'QA test', fieldType: '5', price: 100000, peakPrice: 100000 }, 'denyAny');
await t('chusan2→chusan1', 'sửa sân con của A (thân rỗng)', S.chusan2, 'PUT', '/api/owner/courts/1', {}, 'deny');
const leak = await S.chusan2.get('/api/owner/bookings?venueId=1&withTotal=1');
rows.push({ who: 'chusan2', label: 'lọc ?venueId=1 chỉ ra lịch của mình', method: 'GET', url: '/api/owner/bookings?venueId=1', expect: '0 đơn của sân 1', status: leak.status, ok: leak.status === 200 && !leak.json.items.some((b) => b.venueId === 1), body: `items=${leak.json?.items?.length}` });
const lv = await S.chusan2.get('/api/owner/venues'); const lv1 = (await S.chusan1.get('/api/owner/venues')).json.map((v) => v.id); rows.push({ who: 'chusan2', label: 'danh sách sân không có sân của chusan1', method: 'GET', url: '/api/owner/venues', expect: 'không giao', status: lv.status, ok: !lv.json.some((v) => lv1.includes(v.id)), body: `n=${lv.json.length}` });
// giải, báo giá, hàng chờ ngân hàng, pass, kèo
await t('chusan2→chusan1', 'đọc giải A', S.chusan2, 'GET', '/api/owner/leagues/1', undefined, 'deny');
await t('chusan2→chusan1', 'sửa giải A', S.chusan2, 'PUT', '/api/owner/leagues/1', {}, 'deny');
await t('chusan2→chusan1', 'thêm đội vào giải A', S.chusan2, 'POST', '/api/owner/leagues/1/teams', { name: 'QA test' }, 'denyAny');
await t('chusan2→chusan1', 'xếp lịch giải A', S.chusan2, 'POST', '/api/owner/leagues/1/fixtures', {}, 'deny');
await t('chusan2→chusan1', 'công bố giải A', S.chusan2, 'POST', '/api/owner/leagues/1/publish', {}, 'deny');
await t('chusan2→chusan1', 'xóa giải A', S.chusan2, 'DELETE', '/api/owner/leagues/1', undefined, 'deny');
await t('chusan1→chusan2', 'đọc giải B (đã kết thúc)', S.chusan1, 'GET', '/api/owner/leagues/3', undefined, 'deny');
await t('chusan1→chusan2', 'sửa giải B', S.chusan1, 'PUT', '/api/owner/leagues/3', {}, 'deny');
const ro = (await S.chusan1.get('/api/owner/requests')).json;
const offerIds = ro.flatMap((r) => (r.offers || []).map((o) => o.id));
rows.push({ who: 'chusan1', label: 'ids báo giá của A', method: 'GET', url: '/api/owner/requests', expect: '-', status: 200, ok: true, body: `offers=${offerIds.join(',')}` });
for (const id of offerIds.slice(0, 2)) await t('chusan2→chusan1', 'rút báo giá của A', S.chusan2, 'DELETE', `/api/owner/offers/${id}`, undefined, 'deny');
await t('chusan2→chusan1', 'gửi báo giá cho tin nhờ của sân khác (tin 4: sân 7)', S.chusan2, 'POST', '/api/owner/requests/4/offers', { courtId: 16, start: '19:00', price: 1 }, 'denyAny');
await t('chusan2→chusan1', 'xử lý khoản ngân hàng', S.chusan2, 'POST', '/api/owner/bank-events/1/resolve', { note: 'QA test' }, 'deny');
for (const id of [1, 2, 3]) {
  await t('chusan2→chusan1', 'xác nhận pass', S.chusan2, 'POST', `/api/owner/transfers/${id}/confirm`, { note: 'QA test' }, 'denyAny');
  await t('chusan2→chusan1', 'từ chối pass', S.chusan2, 'POST', `/api/owner/transfers/${id}/reject`, { reason: 'QA test' }, 'denyAny');
}
for (const id of [1, 2, 4, 5]) {
  await t('chusan2→chusan1', 'xác nhận kèo', S.chusan2, 'POST', `/api/owner/matches/${id}/confirm-part`, { part: 'host', note: 'QA test' }, 'denyAny');
  await t('chusan2→chusan1', 'hủy kèo', S.chusan2, 'POST', `/api/owner/matches/${id}/cancel`, { reason: 'QA test' }, 'denyAny');
  await t('chusan2→chusan1', 'hoàn tiền kèo', S.chusan2, 'POST', `/api/owner/matches/${id}/refund`, { part: 'host', note: 'QA test' }, 'denyAny');
}
flush();

// ---- D. admin ↔ chủ sân, khách/chủ sân → admin (id thật nhưng thân vô hại; admin chỉ bị thử chặn ở route chủ sân) ----
await t('chusan1', 'khóa tài khoản', S.chusan1, 'POST', '/api/admin/users/4/active', { active: false }, 'deny');
await t('khach1', 'khóa tài khoản', S.khach1, 'POST', '/api/admin/users/5/active', { active: false }, 'deny');
await t('khach1', 'tạo chủ sân', S.khach1, 'POST', '/api/admin/owners', { fullName: 'QA test', email: 'qa-test@example.invalid', phone: '0900000001', password: 'Matkhau@123' }, 'deny');
await t('chusan1', 'tạo chủ sân', S.chusan1, 'POST', '/api/admin/owners', { fullName: 'QA test', email: 'qa-test@example.invalid', phone: '0900000001', password: 'Matkhau@123' }, 'deny');
for (const id of c1Term.slice(0, 1)) for (const a of ['approve', 'reject']) await t('admin→route chủ sân', a + ' lịch', admin, 'POST', `/api/owner/bookings/${id}/${a}`, { reason: 'QA test' }, 'deny');
await t('admin→route chủ sân', 'chặn giờ', admin, 'POST', '/api/owner/blocks', { courtId: 1, date: '2026-12-11', start: '05:00', end: '06:00', reason: 'QA test' }, 'deny');
await t('admin→route chủ sân', 'đặt lịch điện thoại', admin, 'POST', '/api/owner/bookings', { courtId: 1, date: '2026-12-11', start: '06:00', customerName: 'QA test', phone: '0900000000' }, 'deny');
await t('admin→route chủ sân', 'sửa sân', admin, 'PUT', '/api/owner/venues/1', {}, 'deny');
await t('admin→route chủ sân', 'sửa giải', admin, 'PUT', '/api/owner/leagues/1', {}, 'deny');
await t('admin→route khách', 'đặt sân', admin, 'POST', '/api/bookings', { courtId: 1, date: '2026-12-11', start: '06:00' }, 'deny');
await t('admin→route khách', 'hủy lịch của khách', admin, 'POST', `/api/bookings/${k1Terminal[0]}/cancel`, {}, 'deny');
await t('chusan1', 'route admin: lịch /api/admin/bookings', S.chusan1, 'GET', '/api/admin/bookings', undefined, 'deny');
await t('khach1', 'route chủ sân: /api/owner/bookings', S.khach1, 'GET', '/api/owner/bookings', undefined, 'deny');
// khách đọc lịch của chủ sân?
await t('khach2', 'đọc lịch sân bằng route chủ sân', S.khach2, 'GET', '/api/owner/venues/1/schedule?date=2026-12-10', undefined, 'deny');
flush();
console.log('xong', rows.length, 'dòng; LỖI =', rows.filter((r) => !r.ok).length);
for (const r of rows.filter((r) => !r.ok)) console.log('LỖI', r.who, r.method, r.url, r.expect, '->', r.status, r.body);
