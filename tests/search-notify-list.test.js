// Tìm không dấu, đọc từng thông báo, và báo danh sách lịch đặt bị cắt. Dùng dữ liệu mẫu thật.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let app;
const asUser = async (email) => {
  const a = app.agent();
  const r = await a.post('/api/auth/login', { identifier: email, password: 'Matkhau@123' });
  assert.equal(r.status, 200, `đăng nhập ${email}`);
  return a;
};

test.before(async () => {
  await h.loadDemo();
  app = await h.startApp();
});
test.after(async () => {
  await app.close();
  await h.closeAll();
});

test('tìm cụm sân không phân biệt dấu và đ/d, kết quả bằng với gõ có dấu', async () => {
  const g = app.agent();
  const ids = async (q) => (await g.get(`/api/venues?q=${encodeURIComponent(q)}`)).body.venues.map((v) => v.id).sort((a, b) => a - b);
  for (const [plain, accented] of [['ty do', 'Tỵ Đô'], ['thanh phat', 'Thành Phát'], ['phu nhuan', 'Phú Nhuận'], ['quan 7', 'Quận 7'], ['DO', 'đô']]) {
    const a = await ids(plain);
    const b = await ids(accented);
    assert.deepEqual(a, b, `"${plain}" và "${accented}" phải cho cùng kết quả`);
  }
  assert.ok((await ids('quan 7')).length > 0, 'dữ liệu mẫu có sân ở Quận 7');
  assert.deepEqual(await ids('khong co san nao ten nhu the'), []);
});

test('tìm lịch đặt của chủ sân không phân biệt dấu và đ/d (tên khách, tên cụm sân, mã)', async () => {
  const owner = await asUser('chusan1@datsan.local');
  const all = (await owner.get('/api/owner/bookings')).body;
  const sample = all.find((b) => /[^\u0000-\u007f]/.test(`${b.customerName ?? ''}${b.venueName ?? ''}`));
  assert.ok(sample, 'dữ liệu mẫu có tên chứa dấu');
  for (const field of ['customerName', 'venueName']) {
    const name = sample[field];
    if (!name) continue;
    const plain = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
    const withDots = (await owner.get(`/api/owner/bookings?q=${encodeURIComponent(name)}`)).body;
    const withoutDots = (await owner.get(`/api/owner/bookings?q=${encodeURIComponent(plain)}`)).body;
    assert.ok(withoutDots.some((b) => b.id === sample.id), `"${plain}" phải thấy lịch của "${name}"`);
    assert.deepEqual(withoutDots.map((b) => b.id), withDots.map((b) => b.id));
  }
  assert.ok((await owner.get(`/api/owner/bookings?q=${encodeURIComponent(sample.code.toLowerCase())}`)).body.some((b) => b.id === sample.id), 'mã đặt không phân biệt hoa thường');
});

test('đánh dấu đã đọc từng thông báo: chỉ của mình, id người khác hay không có đều 404 như nhau, không đụng thông báo khác', async () => {
  const mine = await h.db.query("SELECT n.id, n.user_id FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = 'chusan1@datsan.local' AND n.is_read = 0 ORDER BY n.id LIMIT 2");
  assert.equal(mine.length, 2, 'cần ít nhất hai thông báo chưa đọc');
  const [first, second] = mine.map((r) => r.id ?? r.id);
  const theirs = (await h.db.one("SELECT n.id FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = 'chusan2@datsan.local' AND n.is_read = 0 LIMIT 1")).id;

  const anon = await app.agent().post(`/api/notifications/${first}/read`);
  assert.equal(anon.status, 401);

  const owner = await asUser('chusan1@datsan.local');
  const before = (await owner.get('/api/notifications')).body.unread;
  const ok = await owner.post(`/api/notifications/${first}/read`);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body, { ok: true });
  const after = (await owner.get('/api/notifications')).body;
  assert.equal(after.unread, before - 1);
  assert.equal(after.items.find((n) => n.id === second).isRead, false, 'thông báo khác giữ nguyên');
  assert.equal((await owner.post(`/api/notifications/${first}/read`)).status, 200, 'đọc lại không lỗi');

  const other = await owner.post(`/api/notifications/${theirs}/read`);
  const none = await owner.post('/api/notifications/999999999/read');
  const junk = await owner.post('/api/notifications/abc/read');
  assert.equal(other.status, 404);
  assert.deepEqual(other.body, none.body, 'không lộ id nào có thật');
  assert.equal(none.status, 404);
  assert.equal(junk.status, 404);
  const stillUnread = await h.db.one('SELECT is_read FROM notifications WHERE id = ?', [theirs]);
  assert.equal(Number(stillUnread.isRead), 0, 'thông báo của người khác không bị đổi');
});

test('danh sách lịch đặt chạm trần 200: mặc định vẫn là mảng, withTotal=1 cho biết bị cắt và tổng số', async () => {
  const owner = await asUser('chusan1@datsan.local');
  const plain = await owner.get('/api/owner/bookings');
  assert.ok(Array.isArray(plain.body));
  assert.equal(plain.body.length, 200);
  const page = (await owner.get('/api/owner/bookings?withTotal=1')).body;
  assert.equal(page.items.length, 200);
  assert.equal(page.limit, 200);
  assert.equal(page.truncated, true);
  const real = await h.db.one('SELECT COUNT(*) AS n FROM bookings b JOIN venues v ON v.id = b.venue_id WHERE v.owner_id = (SELECT id FROM users WHERE email = ?)', ['chusan1@datsan.local']);
  assert.equal(page.total, Number(real.n));
  assert.deepEqual(page.items.map((b) => b.id), plain.body.map((b) => b.id));

  const small = (await owner.get(`/api/owner/bookings?withTotal=1&status=cancelled&date=${h.tomorrow()}`)).body;
  assert.equal(small.truncated, false);
  assert.equal(small.total, small.items.length);

  const cust = await asUser('khach1@datsan.local');
  const mineList = await cust.get('/api/bookings/mine');
  assert.ok(Array.isArray(mineList.body));
  const minePage = (await cust.get('/api/bookings/mine?withTotal=1')).body;
  assert.equal(minePage.items.length, mineList.body.length);
  assert.equal(minePage.total >= minePage.items.length, true);
  assert.equal(minePage.truncated, minePage.total > minePage.items.length);
});
