// Danh sách thông báo người dùng thấy (chuông, trang thông báo): mới nhất trước theo giờ tạo, không theo id (dữ liệu mẫu có id và giờ tạo ngược nhau).
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { db } = h;

test.after(async () => { await h.closeAll(); });

test('thông báo trả về theo giờ tạo giảm dần; cùng giờ thì id lớn trước', async () => {
  await h.loadDemo();
  const email = 'chuong.thu@example.com';
  const user = await h.makeUser({ email });
  const ins = (message, at) => db.query("INSERT INTO notifications (user_id, booking_id, message, link, is_read, created_at) VALUES (?, NULL, ?, '/notifications.html', 0, ?)", [user.id, message, at]);
  await ins('cũ nhất nhưng id nhỏ', '2026-01-01 08:00:00');
  await ins('mới nhất nhưng id vừa', '2026-01-01 12:00:00');
  await ins('cũ hơn nhưng id lớn nhất', '2026-01-01 09:00:00');
  await ins('cùng giờ với dòng trên, id lớn hơn', '2026-01-01 09:00:00');
  const app = await h.startApp();
  try {
    const a = app.agent();
    assert.equal((await a.post('/api/auth/login', { email, password: 'Matkhau@123' })).status, 200);
    const r = await a.get('/api/notifications');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.items.map((n) => n.message), [
      'mới nhất nhưng id vừa', 'cùng giờ với dòng trên, id lớn hơn', 'cũ hơn nhưng id lớn nhất', 'cũ nhất nhưng id nhỏ',
    ]);
    assert.equal(r.body.unread, 4);
  } finally { await app.close(); }
});
