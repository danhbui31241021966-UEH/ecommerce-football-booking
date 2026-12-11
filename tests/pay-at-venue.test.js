// Trả tại sân (tiền mặt, R19). MySQL thật qua HTTP, đồng hồ ứng dụng dịch được.
// Bất biến: đơn chọn trả tại sân luôn qua tay chủ sân, sau duyệt không có hạn chuyển khoản/QR, tiền ghi bằng "Đã nhận tiền";
// đơn chuyển khoản (mặc định) không đổi gì.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { addDays } = require('../src/lib/time');

const pw = 'Matkhau@123';
let app;
let day0;
let day1;
let owner;
let other;
let n = 0;

const login = async (u) => {
  const a = app.agent();
  assert.equal((await a.post('/api/auth/login', { email: u.email, password: pw })).status, 200);
  return a;
};
const person = async (role) => {
  const email = `${role}${++n}${Math.random().toString(36).slice(2, 7)}@test.local`;
  return { ...(await h.makeUser({ role, email, fullName: `Người ${role} ${n}` })), email };
};
/** Mỗi test một cụm sân riêng (2 sân con, có VietQR) để các ô không trùng nhau. manual: chờ duyệt; allow: bật trả tại sân. */
async function mk({ manual = false, allow = true } = {}) {
  const v = await h.makeVenueWithCourt({ ownerId: owner.id, courts: 2, requiresApproval: manual ? 1 : 0 });
  await h.db.query("UPDATE venues SET allow_pay_at_venue = ?, bank_bin = '970436', bank_account = '0011223344', bank_account_name = 'CHU SAN' WHERE id = ?", [allow ? 1 : 0, v.venueId]);
  return v;
}
const HOURS = ['10:00', '11:00', '12:00', '13:00'];
const row = (id) => h.db.one('SELECT * FROM bookings WHERE id = ?', [id]);
const msgs = async (userId) => (await h.db.query('SELECT message FROM notifications WHERE user_id = ?', [userId])).map((m) => m.message);
const touch = (a) => a.get('/api/notifications'); // một request bất kỳ kích hoạt quét hết hạn

test.before(async () => {
  await h.emptyData();
  owner = await person('owner');
  other = await person('owner');
  day0 = h.clock.today();
  day1 = addDays(day0, 1);
  app = await h.startApp();
});
test.beforeEach(() => h.setNow(`${day0} 08:00`));
test.after(async () => {
  h.clock.setOffsetMinutes(0);
  await app.close();
  await h.closeAll();
});
test.afterEach(async () => {
  assert.deepEqual(await h.findClaimDrift(h.db), { missing: [], stale: [] });
});

async function book(court, body = {}, start = '10:00') {
  const u = await person('customer');
  const a = await login(u);
  const r = await a.post('/api/bookings', { courtId: court, date: day1, start, ...body });
  return { u, a, r, start };
}
const ownerAgent = async (u = owner) => login(u);

test('sân tự xác nhận: đơn trả tại sân vẫn chờ chủ sân duyệt, giữ ô 15 phút, chưa có QR', async () => {
  const v = await mk();
  const { a, r, u } = await book(v.courtIds[0], { payMethod: 'venue' });
  assert.equal(r.status, 201, r.text);
  assert.equal(r.body.status, 'pending');
  assert.equal(r.body.payMethod, 'venue');
  assert.equal(r.body.paymentStatus, 'unpaid');
  assert.ok(r.body.expiresAt.startsWith(`${day0} 08:15:`), r.body.expiresAt);
  assert.equal((await a.get(`/api/bookings/${r.body.id}`)).body.paymentQr, null);
  assert.equal(Number((await h.db.one('SELECT COUNT(*) AS n FROM slot_claims WHERE booking_id = ?', [r.body.id])).n), 1);
  assert.ok((await msgs(owner.id)).some((m) => m.includes('trả tại sân')));
  assert.ok((await msgs(u.id)).some((m) => m.includes('tiền mặt tại sân')));
});

test('đơn chuyển khoản ở cùng sân không đổi: tự xác nhận, có hạn chuyển khoản, payMethod = transfer', async () => {
  const v = await mk();
  const { a, r } = await book(v.courtIds[0], {});
  assert.equal(r.status, 201, r.text);
  assert.equal(r.body.status, 'confirmed');
  assert.equal(r.body.payMethod, 'transfer');
  assert.ok(r.body.expiresAt.startsWith(`${day0} 08:15:`));
  assert.ok((await a.get(`/api/bookings/${r.body.id}`)).body.paymentQr);
  const explicit = await book(v.courtIds[1], { payMethod: 'transfer' });
  assert.equal(explicit.r.body.payMethod, 'transfer');
  assert.equal(explicit.r.body.status, 'confirmed');
});

test('duyệt đơn trả tại sân: confirmed, không hạn, không QR, chưa trả; khách được báo trả tiền mặt', async () => {
  const v = await mk({ manual: true });
  const { a, r, u } = await book(v.courtIds[0], { payMethod: 'venue' });
  assert.equal(r.body.status, 'pending');
  const o = await ownerAgent();
  assert.equal((await o.post(`/api/owner/bookings/${r.body.id}/approve`)).status, 200);
  const b = (await a.get(`/api/bookings/${r.body.id}`)).body;
  assert.equal(b.status, 'confirmed');
  assert.equal(b.expiresAt, null);
  assert.equal(b.paymentStatus, 'unpaid');
  assert.equal(b.paymentQr, null);
  assert.ok((await msgs(u.id)).some((m) => m.includes('tiền mặt tại sân') && m.includes('không cần chuyển khoản')));
  // Qua hạn chuyển khoản của đơn thường (15 phút, 1 giờ, 1 ngày) vẫn giữ ô, không hết hạn.
  h.setNow(`${day1} 05:00`);
  await touch(a);
  assert.equal((await row(r.body.id)).status, 'confirmed');
});

test('chủ sân bấm "Đã nhận tiền": paid, paidVia owner; ghi nhận được cả sau khi đã đá', async () => {
  const v = await mk();
  const { a, r } = await book(v.courtIds[0], { payMethod: 'venue' });
  const o = await ownerAgent();
  await o.post(`/api/owner/bookings/${r.body.id}/approve`);
  const first = await o.post(`/api/owner/bookings/${r.body.id}/paid`, {});
  assert.equal(first.status, 200, first.text);
  const b = (await a.get(`/api/bookings/${r.body.id}`)).body;
  assert.equal(b.paymentStatus, 'paid');
  assert.equal(b.paidVia, 'owner');
  assert.equal(b.payMethod, 'venue');
  assert.equal((await o.post(`/api/owner/bookings/${r.body.id}/paid`, {})).status, 409);
  // Nhật ký (admin cũng đọc) mang dấu tiền mặt để không bị đọc như một khoản chuyển khoản.
  assert.equal((await h.db.one("SELECT note FROM booking_history WHERE booking_id = ? AND action = 'paid'", [r.body.id])).note, 'Tiền mặt tại sân');

  const later = await book(v.courtIds[1], { payMethod: 'venue' });
  await o.post(`/api/owner/bookings/${later.r.body.id}/approve`);
  h.setNow(`${day1} 23:30`);
  assert.equal((await o.post(`/api/owner/bookings/${later.r.body.id}/attendance`, { result: 'completed' })).status, 200);
  assert.equal((await o.post(`/api/owner/bookings/${later.r.body.id}/paid`, {})).status, 200);
  const done = await row(later.r.body.id);
  assert.equal(done.status, 'completed');
  assert.equal(done.paymentStatus, 'paid');
});

test('bùng sân của đơn trả tại sân vẫn tính vào độ tin cậy; khách bị hạn chế vẫn chọn được trả tại sân', async () => {
  const v = await mk();
  const u = await person('customer');
  const a = await login(u);
  const o = await ownerAgent();
  const made = [];
  for (let i = 0; i < 2; i += 1) {
    const r = await a.post('/api/bookings', { courtId: v.courtIds[0], date: day1, start: HOURS[i % 4], payMethod: 'venue' });
    assert.equal(r.status, 201, r.text);
    await o.post(`/api/owner/bookings/${r.body.id}/approve`);
    made.push(r.body.id);
  }
  h.setNow(`${day1} 23:30`);
  for (const id of made) assert.equal((await o.post(`/api/owner/bookings/${id}/attendance`, { result: 'no_show' })).status, 200);
  assert.equal((await a.get('/api/bookings/reliability')).body.noShows, 2);
  assert.equal((await a.get('/api/bookings/reliability')).body.restricted, true);
  h.setNow(`${day0} 08:00`);
  const again = await a.post('/api/bookings', { courtId: v.courtIds[1], date: day1, start: '12:00', payMethod: 'venue' });
  assert.equal(again.status, 201, again.text);
  assert.equal(again.body.status, 'pending');
});

test('hủy sát giờ đơn trả tại sân tính hủy muộn, không có khoản hoàn vì chưa nhận tiền', async () => {
  const v = await mk();
  const { a, r } = await book(v.courtIds[0], { payMethod: 'venue' });
  const o = await ownerAgent();
  await o.post(`/api/owner/bookings/${r.body.id}/approve`);
  h.setNow(`${day1} 02:00`); // còn 5 giờ tới giờ đá 07:00 trở đi
  const start = (await row(r.body.id)).startAt;
  assert.ok(start);
  const c = await a.post(`/api/bookings/${r.body.id}/cancel`, { reason: 'bận' });
  assert.equal(c.status, 200, c.text);
  const after = await row(r.body.id);
  assert.equal(after.status, 'cancelled');
  assert.equal(after.refundStatus, 'none');
  assert.equal(after.lateCancel, 1);
});

test('sân không bật trả tại sân: payMethod venue bị 409 và không tạo đơn; giá trị lạ bị 400', async () => {
  const w = await mk({ allow: false });
  const v = await mk();
  const before = Number((await h.db.one('SELECT COUNT(*) AS n FROM bookings')).n);
  const { r } = await book(w.courtIds[0], { payMethod: 'venue' });
  assert.equal(r.status, 409, r.text);
  for (const bad of ['cash', 'VENUE', '', 1, true, [], {}]) {
    const x = await book(v.courtIds[0], { payMethod: bad });
    assert.equal(x.r.status, 400, `payMethod=${JSON.stringify(bad)} ${x.r.text}`);
  }
  assert.equal(Number((await h.db.one('SELECT COUNT(*) AS n FROM bookings')).n), before);
});

test('chỉ chủ sân của sân đó bật được; khách và chủ sân khác bị chặn; giá trị không phải boolean bị 400', async () => {
  const w = await mk({ allow: false });
  const flag = async (id) => Number((await h.db.one('SELECT allow_pay_at_venue AS f FROM venues WHERE id = ?', [id])).f);
  const customer = await login(await person('customer'));
  assert.ok([401, 403].includes((await customer.put(`/api/owner/venues/${w.venueId}`, { allowPayAtVenue: true })).status));
  assert.equal(await flag(w.venueId), 0);
  const stranger = await ownerAgent(other);
  assert.equal((await stranger.put(`/api/owner/venues/${w.venueId}`, { allowPayAtVenue: true })).status, 403);
  assert.equal(await flag(w.venueId), 0);
  const o = await ownerAgent();
  for (const bad of ['true', 1, 'yes', null]) {
    assert.equal((await o.put(`/api/owner/venues/${w.venueId}`, { allowPayAtVenue: bad })).status, 400, JSON.stringify(bad));
  }
  assert.equal(await flag(w.venueId), 0);
  const on = await o.put(`/api/owner/venues/${w.venueId}`, { allowPayAtVenue: true });
  assert.equal(on.status, 200, on.text);
  assert.equal(on.body.allowPayAtVenue, true);
  assert.equal((await (await login(await person('customer'))).get(`/api/venues/${w.venueId}`)).body.allowPayAtVenue, true);
  // Tắt lại: đơn trả tại sân đã đặt giữ nguyên, đơn mới bị chặn.
  const { r } = await book(w.courtIds[0], { payMethod: 'venue' });
  assert.equal(r.status, 201, r.text);
  assert.equal((await o.put(`/api/owner/venues/${w.venueId}`, { allowPayAtVenue: false })).body.allowPayAtVenue, false);
  assert.equal((await row(r.body.id)).payMethod, 'venue');
  assert.equal((await row(r.body.id)).status, 'pending');
  assert.equal((await book(w.courtIds[0], { payMethod: 'venue' })).r.status, 409);
});

test('payMethod không đổi sau khi đặt, kể cả khi khách gửi lại', async () => {
  const v = await mk();
  const { a, r } = await book(v.courtIds[0], { payMethod: 'venue' });
  for (const path of [`/api/bookings/${r.body.id}`]) {
    const x = await a.put(path, { payMethod: 'transfer' });
    assert.ok([404, 405].includes(x.status), String(x.status));
  }
  assert.equal((await row(r.body.id)).payMethod, 'venue');
});

test('đơn trả tại sân không pass (R12) được', async () => {
  const v = await mk();
  const { a, r } = await book(v.courtIds[0], { payMethod: 'venue' });
  const o = await ownerAgent();
  await o.post(`/api/owner/bookings/${r.body.id}/approve`);
  await o.post(`/api/owner/bookings/${r.body.id}/paid`, {});
  const t = await a.post(`/api/bookings/${r.body.id}/transfer`, { askPrice: 100000 });
  assert.equal(t.status, 409, t.text);
});

test('chủ sân từ chối đơn trả tại sân: nhả ô; chờ duyệt quá 15 phút thì hết hạn', async () => {
  const v = await mk({ manual: true });
  const x = await book(v.courtIds[0], { payMethod: 'venue' });
  const o = await ownerAgent();
  assert.equal((await o.post(`/api/owner/bookings/${x.r.body.id}/reject`, { reason: 'Kín lịch' })).status, 200);
  assert.equal((await row(x.r.body.id)).status, 'rejected');
  const y = await book(v.courtIds[0], { payMethod: 'venue' });
  h.setNow(`${day0} 08:20`);
  await touch(x.a);
  assert.equal((await row(y.r.body.id)).status, 'expired');
});

test('danh sách của chủ sân và của khách đều có payMethod', async () => {
  const v = await mk();
  const { a, r } = await book(v.courtIds[0], { payMethod: 'venue' });
  const o = await ownerAgent();
  const list = (await o.get('/api/owner/bookings')).body;
  assert.equal(list.find((b) => b.id === r.body.id).payMethod, 'venue');
  assert.equal((await a.get('/api/bookings/mine')).body.find((b) => b.id === r.body.id).payMethod, 'venue');
});
