// Sân tự xác nhận (không cần chủ sân duyệt): chủ sân vẫn nhận thông báo "có đơn mới" trong web, có link tới đúng đơn, và KHÔNG có thư nào cho chủ sân.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const mail = require('../src/mail/embedded');
const { createMailService } = require('../src/mail/service');
const { addDays } = require('../src/lib/time');

let app; let owner; let customer; let auto; let manual; let sent = [];
const transport = { send: async (m) => { sent.push(m); } };
const login = async (u) => { const a = app.agent(); const r = await a.post('/api/auth/login', { identifier: u.email, password: 'Matkhau@123' }); assert.equal(r.status, 200); return a; };
const book = (a, v, start) => a.post('/api/bookings', { courtId: v.courtIds[0], date: addDays(h.clock.today(), 2), start });

test.before(async () => {
  await h.emptyData();
  owner = { ...(await h.makeUser({ role: 'owner', email: 'chu-moi@test.local' })), email: 'chu-moi@test.local' };
  customer = { ...(await h.makeUser({ role: 'customer', email: 'khach-moi@test.local' })), email: 'khach-moi@test.local' };
  await h.db.query('UPDATE users SET email_verified_at = ? WHERE id IN (?)', [h.clock.now(), [owner.id, customer.id]]); // cả hai đều có email đã xác nhận: thư gửi được cho cả hai nếu mã có gửi
  auto = await h.makeVenueWithCourt({ ownerId: owner.id });
  manual = await h.makeVenueWithCourt({ ownerId: owner.id, requiresApproval: 1 });
  mail.configure(createMailService({ config: { secret: 'k'.repeat(40), publicOrigin: 'https://ggo.example', from: 'GGO <x@y.z>', limits: { dailyCap: 400, dailyVerifyCap: 250 }, ipVerifyPerHour: 1000 }, transport }));
  app = await h.startApp();
});
test.after(async () => { mail.configure(null); await app.close(); await h.closeAll(); });

test('sân tự xác nhận: chủ sân có thông báo đơn mới trỏ đúng đơn, không có thư cho chủ sân', async () => {
  sent = [];
  const a = await login(customer);
  const r = await book(a, auto, '18:00');
  assert.equal(r.status, 201, r.text);
  const id = r.body.id ?? r.body.booking?.id;
  const notes = await h.db.query('SELECT message, link, booking_id, is_read FROM notifications WHERE user_id = ? ORDER BY id', [owner.id]);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].bookingId, id);
  assert.equal(notes[0].link, `/owner-bookings.html?id=${id}`);
  assert.equal(notes[0].isRead, 0);
  assert.match(notes[0].message, /vừa đặt/);
  // Thư: chờ hàng đợi trống rồi kiểm không thư nào tới chủ sân (khách có thư "giữ chỗ" của riêng họ).
  await mail.current().idle();
  assert.equal(sent.filter((m) => m.to === owner.email).length, 0);
  assert.equal(sent.filter((m) => m.to === customer.email).length, 1);
  const o = await login(owner);
  const list = await o.get('/api/notifications');
  assert.equal(list.status, 200);
  assert.ok(JSON.stringify(list.body).includes(`/owner-bookings.html?id=${id}`));
});

test('sân chờ duyệt: vẫn đúng một thông báo cho chủ sân (câu "đang chờ bạn đồng ý"), không thêm thông báo thứ hai', async () => {
  const before = Number((await h.db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?', [owner.id])).n);
  const a = await login(customer);
  const r = await book(a, manual, '19:00');
  assert.equal(r.status, 201, r.text);
  const notes = await h.db.query('SELECT message FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 5', [owner.id]);
  assert.equal(Number((await h.db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?', [owner.id])).n) - before, 1);
  assert.match(notes[0].message, /đang chờ bạn đồng ý/);
});

test('chủ sân tự đặt sân của mình: không tự nhận thông báo đơn mới', async () => {
  const before = Number((await h.db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?', [owner.id])).n);
  await h.db.query("UPDATE users SET role = 'customer' WHERE id = ?", [owner.id]); // vai khách để đặt được; vẫn là chủ của sân
  const a = await login(owner);
  const r = await book(a, auto, '20:00');
  assert.equal(r.status, 201, r.text);
  assert.equal(Number((await h.db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?', [owner.id])).n) - before, 1, 'chỉ thông báo "bạn đã có sân" của chính họ');
  await h.db.query("UPDATE users SET role = 'owner' WHERE id = ?", [owner.id]);
});
