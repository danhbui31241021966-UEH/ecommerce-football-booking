// Xác nhận email và thư thông báo đặt sân trên backend: trạng thái trong DB, link mở ở trình duyệt khác, mail lỗi không làm hỏng đặt sân.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const mail = require('../src/mail/embedded');
const { createMailService } = require('../src/mail/service');
const { addDays } = require('../src/lib/time');

const SECRET = 'k'.repeat(40);
let clockMs = Date.now();
let app; let sent; let failing = false; let svc; let owner; let venue; let manual;
const transport = { send: async (m) => { if (failing) throw Object.assign(new Error('smtp'), { code: 'ECONNECTION' }); sent.push(m); } };
const build = (over = {}) => createMailService({
  config: { secret: SECRET, publicOrigin: 'https://ggo.example', from: 'GGO <x@y.z>', limits: { dailyCap: 400, dailyVerifyCap: 250 }, ipVerifyPerHour: 1000, ...over },
  transport, now: () => clockMs,
});
const waitFor = async (fn, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await new Promise((r) => setTimeout(r, 25)); } return false; };
const tokenIn = (m) => /verify-email\.html\?t=([A-Za-z0-9_.-]+)/.exec(m.text)[1];
const login = async (email) => { const a = app.agent(); const r = await a.post('/api/auth/login', { identifier: email, password: 'Matkhau@123' }); assert.equal(r.status, 200, r.text); return a; };
const REFUND = { bin: '970423', account: '10002544163', accountName: 'NGUYEN VAN A' };
let seq = 0;
const newUser = async (role = 'customer') => { seq += 1; const email = `u${seq}${Date.now()}@test.local`; const u = await h.makeUser({ role, email }); return { ...u, email }; };
const book = (a, venueInfo, start, extra = {}) => a.post('/api/bookings', { courtId: venueInfo.courtIds[0], date: addDays(h.clock.today(), 2), start, ...extra });

test.before(async () => {
  await h.emptyData();
  owner = await newUser('owner');
  venue = await h.makeVenueWithCourt({ ownerId: owner.id, courts: 1 });
  manual = await h.makeVenueWithCourt({ ownerId: owner.id, requiresApproval: 1, courts: 1 });
  app = await h.startApp();
});
test.beforeEach(() => { sent = []; failing = false; clockMs = Date.now(); svc = build(); mail.configure(svc); });
test.after(async () => { mail.configure(null); await app.close(); await h.closeAll(); });

test('xác nhận trọn vòng: gửi mail, mở link ở trình duyệt khác chưa đăng nhập, quay lại trình duyệt đầu thấy đã xác nhận; bấm lại vẫn 200', async () => {
  const a = app.agent();
  const reg = await a.post('/api/auth/register', { fullName: 'Học Sinh', email: 'hs@lop.vn', phone: '0912000001', password: 'matkhau123' });
  assert.equal(reg.status, 201, reg.text);
  assert.equal((await a.post('/api/auth/email/send')).status, 200);
  assert.ok(await waitFor(() => sent.length === 1));
  assert.equal(sent[0].to, 'hs@lop.vn');
  assert.equal((await a.get('/api/auth/email')).body.verified, false);
  const b = app.agent(); // trình duyệt khác, chưa đăng nhập
  const t = tokenIn(sent[0]);
  const c1 = await b.post('/api/auth/email/confirm', { t });
  assert.equal(c1.status, 200, c1.text);
  assert.equal(c1.body.email, 'hs@lop.vn');
  assert.equal((await a.get('/api/auth/email')).body.verified, true);
  assert.equal((await b.post('/api/auth/email/confirm', { t })).status, 200);
  assert.ok(!JSON.stringify(sent).includes('matkhau123'));
});

test('đăng ký đòi email khi mail đã cấu hình; không cấu hình thì tùy chọn', async () => {
  const a = app.agent();
  const r = await a.post('/api/auth/register', { fullName: 'Thiếu Mail', phone: '0912000002', password: 'matkhau123' });
  assert.equal(r.status, 400);
  assert.equal(r.body.field, 'email');
  mail.configure(null);
  assert.equal((await app.agent().post('/api/auth/register', { fullName: 'Không Mail', phone: '0912000002', password: 'matkhau123' })).status, 201);
  const u = await newUser();
  const x = await login(u.email);
  const off = await x.put('/api/auth/email', { email: 'moi@test.local' });
  assert.equal(off.status, 503);
  assert.equal(off.body.code, 'unavailable');
  assert.equal((await x.get('/api/meta')).body.mailEnabled, false);
});

test('đổi email thì mất xác nhận; liên kết của email cũ báo changed, liên kết mới dùng được; email trùng 409', async () => {
  const u = await newUser(); const a = await login(u.email);
  await a.post('/api/auth/email/send');
  assert.ok(await waitFor(() => sent.length === 1));
  const old = tokenIn(sent[0]);
  assert.equal((await app.agent().post('/api/auth/email/confirm', { t: old })).status, 200);
  assert.equal((await a.get('/api/auth/email')).body.verified, true);
  const dup = await a.put('/api/auth/email', { email: owner.email });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.field, 'email');
  const chg = await a.put('/api/auth/email', { email: `Moi${seq}@Test.Local` });
  assert.equal(chg.status, 200, chg.text);
  assert.equal(chg.body.verified, false);
  assert.equal(chg.body.email, `moi${seq}@test.local`);
  assert.ok(await waitFor(() => sent.length === 2));
  const stale = await app.agent().post('/api/auth/email/confirm', { t: old });
  assert.equal(stale.status, 400);
  assert.equal(stale.body.code, 'changed');
  assert.equal((await app.agent().post('/api/auth/email/confirm', { t: tokenIn(sent[1]) })).status, 200);
  assert.equal((await a.get('/api/auth/email')).body.verified, true);
});

test('token sai, hết hạn, của tài khoản khác hoặc của người xóa: từ chối rõ ràng, không xác nhận nhầm tài khoản', async () => {
  const u1 = await newUser(); const u2 = await newUser();
  const a1 = await login(u1.email); const a2 = await login(u2.email);
  await a1.post('/api/auth/email/send');
  assert.ok(await waitFor(() => sent.length === 1));
  const t1 = tokenIn(sent[0]);
  const anon = app.agent();
  assert.equal((await anon.post('/api/auth/email/confirm', { t: 'khong.hop.le' })).body.code, 'invalid');
  assert.equal((await anon.post('/api/auth/email/confirm', {})).body.code, 'invalid');
  assert.equal((await anon.post('/api/auth/email/confirm', { t: `${t1.split('.')[0]}.AAAA` })).body.code, 'invalid');
  // người đang đăng nhập khác mở link của tài khoản 1: chỉ tài khoản 1 được xác nhận, tài khoản 2 không
  assert.equal((await a2.post('/api/auth/email/confirm', { t: t1 })).status, 200);
  assert.equal((await a2.get('/api/auth/email')).body.verified, false);
  assert.equal((await a1.get('/api/auth/email')).body.verified, true);
  // đổi mật khẩu bí mật ký: token ký bằng khóa khác không dùng được
  const foreign = createMailService({ config: { ...svc.config, secret: 'z'.repeat(40) }, transport, now: () => clockMs });
  foreign.sendVerify({ userId: u2.id, email: u2.email, ip: '1.1.1.1' });
  assert.ok(await waitFor(() => sent.length === 2));
  assert.equal((await anon.post('/api/auth/email/confirm', { t: tokenIn(sent[1]) })).body.code, 'invalid');
  // hết hạn
  await a2.post('/api/auth/email/send');
  assert.ok(await waitFor(() => sent.length === 3));
  clockMs += 25 * 3600 * 1000;
  const late = await anon.post('/api/auth/email/confirm', { t: tokenIn(sent[2]) });
  assert.equal(late.status, 400);
  assert.equal(late.body.code, 'expired');
  assert.equal((await a2.get('/api/auth/email')).body.verified, false);
});

test('giới hạn gửi tới người dùng bằng rate_limited kèm retryAfter; SMTP hỏng thì yêu cầu vẫn nhận (thư xếp hàng nền)', async () => {
  const u = await newUser(); const a = await login(u.email);
  for (let i = 0; i < 3; i += 1) assert.equal((await a.post('/api/auth/email/send')).status, 200);
  const r = await a.post('/api/auth/email/send'); // giới hạn 3 thư/giờ cho một hộp thư
  assert.equal(r.status, 429);
  assert.equal(r.body.code, 'rate_limited');
  assert.ok(r.body.retryAfter > 0);
  failing = true;
  const u2 = await newUser(); const a2 = await login(u2.email);
  assert.equal((await a2.post('/api/auth/email/send')).status, 200);
  assert.ok(await waitFor(() => svc.stats().failed === 1));
});

test('tài khoản demo dùng chung không đổi được email hay gửi mail xác nhận; tài khoản thường thì được', async () => {
  await h.loadDemo();
  const demo = await login('khach1@datsan.local');
  for (const [m, p, b] of [['put', '/api/auth/email', { email: 'ke.la@test.local' }], ['post', '/api/auth/email/send', {}]]) {
    const r = await demo[m](p, b);
    assert.equal(r.status, 403, r.text);
    assert.equal(r.body.code, 'shared_account');
    assert.match(r.body.error, /tài khoản riêng/);
  }
  assert.equal((await demo.get('/api/auth/me')).body.user.email, 'khach1@datsan.local');
  assert.equal((await demo.get('/api/auth/email')).body.shared, true, 'trang Tài khoản cần biết đây là tài khoản dùng chung');
  assert.equal(sent.length, 0);
  const own = await app.agent();
  assert.equal((await own.post('/api/auth/register', { fullName: 'Người Thật', email: 'that@test.local', phone: '0912000003', password: 'matkhau123' })).status, 201);
  assert.equal((await own.put('/api/auth/email', { email: 'that2@test.local' })).status, 200);
  assert.equal((await own.get('/api/auth/email')).body.shared, false);
  const meta = (await app.agent().get('/api/meta')).body.demoAccounts;
  assert.deepEqual(meta.accounts.map((x) => x.role), ['customer', 'owner']);
  assert.ok(!JSON.stringify(meta).includes('admin'));
  await h.emptyData();
  owner = await newUser('owner');
  venue = await h.makeVenueWithCourt({ ownerId: owner.id, courts: 1 });
  manual = await h.makeVenueWithCourt({ ownerId: owner.id, requiresApproval: 1, courts: 1 });
});

async function verified() {
  const u = await newUser(); const a = await login(u.email);
  await a.post('/api/auth/email/send');
  assert.ok(await waitFor(() => sent.length >= 1));
  await app.agent().post('/api/auth/email/confirm', { t: tokenIn(sent[sent.length - 1]) });
  sent = [];
  return { ...u, a };
}

test('thư thông báo: giữ chỗ, đã nhận tiền, hủy chỉ tới email đã xác nhận, nội dung có mã đơn, giờ, tiền, hạn, hoàn, link và tên sân từ DB, không có tên khách', async () => {
  const unverified = await newUser(); const ua = await login(unverified.email);
  assert.equal((await book(ua, venue, '09:00')).status, 201);
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(sent.length, 0, 'email chưa xác nhận thì không có thư');

  const c = await verified();
  const r = await book(c.a, venue, '10:00');
  assert.equal(r.status, 201, r.text);
  assert.ok(await waitFor(() => sent.length === 1));
  assert.equal(sent[0].to, c.email);
  assert.match(sent[0].subject, new RegExp(r.body.code));
  assert.match(sent[0].text, /\/booking\.html\?id=\d+/);
  assert.ok(sent[0].text.includes('Sân thử'), 'tên sân lấy từ DB phía server có trong thư');
  const ow = await login(owner.email);
  assert.equal((await ow.post(`/api/owner/bookings/${r.body.id}/paid`, {})).status, 200);
  assert.ok(await waitFor(() => sent.length === 2));
  assert.match(sent[1].subject, /Đã thanh toán/);
  assert.equal((await c.a.post(`/api/bookings/${r.body.id}/cancel`, { reason: 'bận', refundBank: REFUND })).status, 200);
  assert.ok(await waitFor(() => sent.length === 3));
  assert.match(sent[2].subject, /Đã hủy/);
  // Mọi loại thư đặt sân mang đủ mã đơn, giờ đá, số tiền và link tới trang đơn (tên sân từ DB, không có tên khách).
  for (const m of sent.slice(0, 3)) {
    assert.match(m.text, new RegExp(`Mã đặt sân: ${r.body.code}`), m.subject);
    assert.match(m.text, /Giờ đá: \d\d:\d\d ngày \d\d\/\d\d\/\d{4}/, m.subject);
    assert.match(m.text, /(Số tiền|Đã thanh toán): [\d.]+đ/, m.subject);
    assert.match(m.text, new RegExp(`/booking\\.html\\?id=${r.body.id}`), m.subject);
    assert.ok(m.text.includes('Sân thử') && !m.text.includes(c.email) && !/Nguyễn|Khách/.test(m.text), 'thư không có tên: ' + m.subject);
  }
  assert.match(sent[2].text, /Hoàn lại: [\d.]+đ/);
});

test('đơn chờ chủ sân đồng ý: không có thư lúc đặt, thư giữ chỗ khi chủ sân duyệt; từ chối gửi thư hủy', async () => {
  const c = await verified();
  const r = await book(c.a, manual, '10:00');
  assert.equal(r.body.status, 'pending');
  await new Promise((x) => setTimeout(x, 300));
  assert.equal(sent.length, 0);
  const ow = await login(owner.email);
  assert.equal((await ow.post(`/api/owner/bookings/${r.body.id}/approve`)).status, 200);
  assert.ok(await waitFor(() => sent.length === 1));
  assert.match(sent[0].subject, /giữ chỗ/);
  const r2 = await book(c.a, manual, '11:00');
  assert.equal((await ow.post(`/api/owner/bookings/${r2.body.id}/reject`, { reason: 'bảo trì' })).status, 200);
  assert.ok(await waitFor(() => sent.length === 2));
  assert.match(sent[1].subject, /Đã hủy/);
  assert.match(sent[1].text, new RegExp(`Mã đặt sân: ${r2.body.code}`));
  assert.match(sent[1].text, /Giờ đá: .* ngày /);
  assert.match(sent[1].text, /Số tiền: [\d.]+đ/);
  assert.match(sent[1].text, new RegExp(`/booking\\.html\\?id=${r2.body.id}`));
  assert.match(sent[0].text, /Thanh toán trước|Số tiền: [\d.]+đ/);
});

test('SMTP hỏng hoặc hàng đợi lỗi: đặt, duyệt, trả tiền, hủy vẫn thành công', async () => {
  const c = await verified();
  failing = true;
  const r = await book(c.a, venue, '12:00');
  assert.equal(r.status, 201, r.text);
  const ow = await login(owner.email);
  assert.equal((await ow.post(`/api/owner/bookings/${r.body.id}/paid`, {})).status, 200);
  assert.equal((await c.a.post(`/api/bookings/${r.body.id}/cancel`, { reason: 'bận', refundBank: REFUND })).status, 200);
  assert.ok(await waitFor(() => svc.stats().failed === 3));
  assert.equal((await c.a.get(`/api/bookings/${r.body.id}`)).body.status, 'cancelled');
  mail.configure({ ...svc, notice: () => { throw new Error('hỏng'); } });
  assert.equal((await book(c.a, venue, '13:00')).status, 201);
});

test('thông báo trong web vẫn có khi mail tắt', async () => {
  mail.configure(null);
  const u = await newUser(); const a = await login(u.email);
  assert.equal((await book(a, venue, '14:00')).status, 201);
  assert.ok((await a.get('/api/notifications')).body);
});
