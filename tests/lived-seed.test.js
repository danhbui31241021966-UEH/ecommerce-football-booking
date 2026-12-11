// Dữ liệu mẫu của khởi tạo production ("web đã chạy vài tuần") và của tác vụ làm mới theo thời gian: những bất biến mà người xem demo nhìn thấy.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { addDays, vnToMs, msToVn } = require('../src/lib/time');
const { resetDemo } = require('../src/seed');
const { refreshSamples } = require('../src/services/sampleRefresh');
const { sweep } = require('../src/services/bookingOps');
const { reliabilityOf } = require('../src/services/reliability');
const { SAMPLE_UNREAD_KEEP } = require('../src/seed/unread');
const { db } = h;

const SAMPLE_USERS = [2, 3, 4, 5, 6];
const advance = async (hours) => {
  h.setNow(msToVn(vnToMs(h.clock.now()) + hours * 3600000));
  await refreshSamples();
  for (let i = 0; i < 3; i += 1) await sweep();
};
const pastWaiting = async () => Number((await db.one(
  "SELECT COUNT(*) AS n FROM bookings WHERE end_at <= ? AND ((status = 'confirmed' AND payment_status = 'unpaid') OR status = 'pending')", [h.clock.now()],
)).n);
const liveDesk = async (now) => {
  const per = await Promise.all([1, 2].map(async (v) => Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE venue_id = ? AND status = 'pending' AND expires_at > ?", [v, now])).n)));
  return Math.min(...per);
};
const unreadOf = async (id) => Number((await db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = 0', [id])).n);

test.after(async () => {
  h.clock.setOffsetMinutes(0);
  await h.closeAll();
});

for (const clockTime of ['02:30:00', '15:30:00']) {
  test(`khởi tạo production lúc ${clockTime}: lịch sử vài tuần nhất quán, ít đơn giữ chỗ, chuông gọn, màn Hôm nay có việc`, { timeout: 120000 }, async () => {
    h.clock.setOffsetMinutes(0);
    h.setNow(`${h.clock.today()} ${clockTime}`);
    await resetDemo({ lived: true });
    const now = h.clock.now();

    // Không đơn nào đã qua giờ mà còn chờ (chưa trả tiền / chờ duyệt).
    assert.equal(await pastWaiting(), 0);
    // Đơn đang giữ chỗ chỉ vài đơn (có hạn), không phải cả loạt đơn nền sẽ hết hạn sau 15 phút.
    const holds = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE expires_at > ? AND status IN ('pending', 'confirmed')", [now])).n);
    assert.ok(holds >= 4 && holds <= 14, `đơn đang giữ chỗ: ${holds}`);
    const future = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE start_at > ? AND status = 'confirmed' AND payment_status = 'paid'", [now])).n);
    assert.ok(future > 500, `đơn tương lai đã có sân và đã trả: ${future}`);

    // Lịch sử vài tuần: đã đá chiếm đa số, có hủy, hết hạn và vài lượt bùng; mọi đơn đã đá đều đã trả và có dấu thời gian trả tiền.
    const by = Object.fromEntries((await db.query('SELECT status, COUNT(*) AS n FROM bookings GROUP BY status')).map((r) => [r.status, Number(r.n)]));
    assert.ok(by.completed > 1000 && by.cancelled > 20 && by.expired > 5 && by.no_show > 2, JSON.stringify(by));
    assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'completed' AND (payment_status <> 'paid' OR paid_at IS NULL OR paid_at > end_at)")).n), 0);
    // Đơn hủy có tiền hoàn đúng bậc chính sách; đơn hủy chưa trả thì không có tiền hoàn.
    const refunds = await db.query("SELECT price, refund_percent, refund_amount, refund_status FROM bookings WHERE status = 'cancelled' AND payment_status = 'paid' AND refund_status <> 'none' AND source = 'web' LIMIT 200");
    assert.ok(refunds.length > 5);
    for (const r of refunds) assert.equal(r.refundAmount, Math.round((r.price * r.refundPercent) / 100));
    assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'cancelled' AND payment_status = 'unpaid' AND refund_amount > 0")).n), 0);
    // Đơn đã qua giờ đều có nhật ký trạng thái như đơn thật.
    assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM bookings b WHERE b.start_at < ? AND b.source = 'web' AND NOT EXISTS (SELECT 1 FROM booking_history x WHERE x.booking_id = b.id)", [now])).n), 0);
    // Mã đơn đọc được theo id, không còn mã tạm của lúc dựng.
    assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE code LIKE 'H%' OR code NOT REGEXP '^(SN[0-9]{5}|T[0-9a-f]{16})$'")).n), 0);

    // Uy tín: khách nền tối đa 1 vi phạm trong cửa sổ 60 ngày, khách mẫu có tên có vài đơn đã đá và không bao giờ bị hạn chế.
    for (let id = 7; id <= 18; id += 1) assert.ok((await reliabilityOf(db, id)).violations <= 1, `khách nền ${id}`);
    for (const id of [4, 5, 6]) {
      const r = await reliabilityOf(db, id);
      assert.ok(r.completed >= 5, `khách ${id} đã đá ${r.completed}`);
      assert.equal(r.restricted, false);
    }

    // Số trận mỗi khách tự nhiên: không khách nền nào gánh hàng trăm trận, đa số chỉ vài chục.
    const per = (await db.query("SELECT user_id, COUNT(*) AS n FROM bookings WHERE status = 'completed' AND source = 'web' AND user_id NOT IN (4, 5, 6) GROUP BY user_id")).map((r) => Number(r.n)).sort((x, y) => x - y);
    assert.ok(per.length > 150, `số khách đã đá: ${per.length}`);
    assert.ok(per[per.length - 1] <= 60, `khách đá nhiều nhất: ${per[per.length - 1]}`);
    assert.ok(per[Math.floor(per.length / 2)] <= 20, `trung vị: ${per[Math.floor(per.length / 2)]}`);

    // Có khách nền hay bùng bị hạn chế theo luật thường (đơn của họ ở sân không bắt buộc duyệt vẫn chờ chủ sân).
    const restricted = (await db.query("SELECT user_id FROM bookings WHERE status IN ('no_show', 'cancelled') AND (status = 'no_show' OR late_cancel = 1) AND user_id > 18 GROUP BY user_id HAVING COUNT(*) >= 2")).length;
    assert.ok(restricted >= 4, `khách nền bị hạn chế: ${restricted}`);

    // Chuông: mỗi tài khoản mẫu chỉ chưa đọc vài thông báo mới nhất.
    for (const id of SAMPLE_USERS) assert.ok((await unreadOf(id)) <= SAMPLE_UNREAD_KEEP, `chưa đọc của tài khoản ${id}: ${await unreadOf(id)}`);

    // Màn Hôm nay của chủ sân demo thứ hai (sân mặc định id 2): có đơn chờ đồng ý còn hạn và đơn đá hôm nay.
    const today = h.clock.today();
    const live = await liveDesk(now); // đơn chờ đồng ý còn hạn ở sân mặc định của chusan1 (sân 1) và chusan2 (sân 2): lấy số nhỏ hơn
    const playing = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE venue_id = 2 AND DATE(start_at) = ? AND status IN ('confirmed', 'completed')", [today])).n);
    assert.ok(live >= 2 && playing >= 3, `chờ đồng ý ${live}, đá hôm nay ${playing}`);
  });

  test(`sau 1 và 3 ngày chạy job như thật (từ ${clockTime}): không dồn thông báo, không hết hạn hàng loạt, không đơn quá giờ còn chờ, màn Hôm nay vẫn có việc`, { timeout: 180000 }, async () => {
    h.clock.setOffsetMinutes(0);
    h.setNow(`${h.clock.today()} ${clockTime}`);
    await resetDemo({ lived: true });
    const unread = {};
    const expiredBefore = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'expired'")).n);
    await sweep();
    const swept = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'expired'")).n);
    for (const hours of [24, 24, 24]) {
      await advance(hours);
      assert.equal(await pastWaiting(), 0, `lúc ${h.clock.now()}`);
      const now = h.clock.now();
      const today = h.clock.today();
      const live = await liveDesk(now);
      const playing = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE venue_id = 2 AND DATE(start_at) = ? AND status IN ('confirmed', 'completed')", [today])).n);
      assert.ok(live >= 2 && playing >= 3, `${now}: chờ đồng ý ${live}, đá hôm nay ${playing}`);
      for (const id of SAMPLE_USERS) { unread[id] = Math.max(unread[id] || 0, await unreadOf(id)); }
      // Mỗi ngày chỉ vài đơn hết hạn (đơn chờ duyệt bổ sung theo giờ), không hàng trăm.
      const expired = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'expired'")).n);
      assert.ok(expired - swept < 40 * 3 && expired >= expiredBefore, `đã hết hạn ${expired - swept} sau các lượt làm mới`);
    }
    for (const id of SAMPLE_USERS) assert.ok(unread[id] <= SAMPLE_UNREAD_KEEP + 8, `chuông ${id} dồn tới ${unread[id]}`);
    // Doanh thu của chủ sân có số và tăng theo ngày (ngày đã qua thành lịch sử).
    const rev = Number((await db.one("SELECT COALESCE(SUM(b.price), 0) AS s FROM bookings b JOIN venues v ON v.id = b.venue_id WHERE v.owner_id = 3 AND b.status = 'completed' AND b.payment_status = 'paid'")).s);
    assert.ok(rev > 0);
  });
}

test('chuông: mỗi lượt làm mới đưa tài khoản mẫu công khai về tối đa 5 chưa đọc (kể cả thông báo mới); thông báo của người dùng tự đăng ký không bao giờ bị đụng', async () => {
  h.clock.setOffsetMinutes(0);
  h.setNow(`${h.clock.today()} 03:00:00`);
  await resetDemo({ lived: true });
  const real = await h.makeUser({ role: 'customer', email: `that${Math.random().toString(36).slice(2, 7)}@test.local` });
  const mk = (userId, message, at) => db.query("INSERT INTO notifications (user_id, booking_id, message, link, is_read, created_at) VALUES (?, NULL, ?, '/notifications.html', 0, ?)", [userId, message, at]);
  const old = msToVn(vnToMs(h.clock.now()) - 20 * 3600000);
  for (let i = 0; i < 8; i += 1) {
    await mk(real.id, `của người thật ${i}`, h.clock.now()); // người thật: 8 chưa đọc mới tinh
    await mk(3, `gửi chusan2 ${i}`, h.clock.now()); // tài khoản mẫu công khai: 8 chưa đọc mới tinh
    await mk(4, `gửi khach1 ${i}`, old);
  }
  assert.ok((await unreadOf(3)) > SAMPLE_UNREAD_KEEP);
  await advance(1);
  await refreshSamples(); // bộ quét sinh thông báo sau lượt làm mới; lượt kế (một giờ sau) đưa về mức giữ lại
  for (const id of [2, 3, 4, 5, 6]) assert.ok((await unreadOf(id)) <= SAMPLE_UNREAD_KEEP, `chưa đọc của tài khoản mẫu ${id}: ${await unreadOf(id)}`);
  assert.equal(await unreadOf(real.id), 8, 'thông báo của người dùng thật vẫn chưa đọc');
  // Giữ đúng 5 cái mới nhất.
  const keptMsgs = (await db.query("SELECT message FROM notifications WHERE user_id = 3 AND is_read = 0 AND message LIKE 'gửi chusan2%'")).length;
  assert.ok(keptMsgs <= SAMPLE_UNREAD_KEEP);
});

test('uy tín: tài khoản demo dùng chung không bao giờ bị hạn chế, người dùng thường vẫn chịu luật 2 lượt vi phạm', async () => {
  h.clock.setOffsetMinutes(0);
  await h.loadDemo();
  const demo = await reliabilityOf(db, 6); // khách mẫu có 2 lượt bùng trong dữ liệu mẫu
  assert.equal(demo.violations, 2);
  assert.equal(demo.restricted, false);
  const u = await h.makeUser({ role: 'customer', email: `uytin${Math.random().toString(36).slice(2, 7)}@test.local` });
  const court = await db.one('SELECT id FROM courts WHERE venue_id = 2 ORDER BY id LIMIT 1');
  for (const d of [-3, -4]) {
    const day = addDays(h.clock.today(), d);
    await db.query(
      `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, price, base_price, rules_snapshot, policy_snapshot, created_at, updated_at)
       VALUES (?, ?, 2, ?, ?, ?, 'no_show', 'web', 300000, 300000, '', '', ?, ?)`, [`SN9${Math.abs(d)}${u.id}`.slice(0, 20), u.id, court.id, `${day} 20:00:00`, `${day} 21:00:00`, `${day} 10:00:00`, `${day} 10:00:00`],
    );
  }
  const r = await reliabilityOf(db, u.id);
  assert.equal(r.violations, 2);
  assert.equal(r.restricted, true);
});

test('khởi tạo mặc định (test, dev, e2e) không dựng lịch sử vài tuần: hình dạng seed cũ giữ nguyên', async () => {
  h.clock.setOffsetMinutes(0);
  await h.loadDemo();
  const done = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'completed'")).n);
  assert.ok(done < 20, `đã đá: ${done}`);
});

test('khách nền thêm lúc khởi tạo: không đăng nhập được, là dữ liệu mẫu của tác vụ làm mới; người đăng ký thật trùng email dạng đó thì không', async () => {
  h.clock.setOffsetMinutes(0);
  await resetDemo({ lived: true });
  const { sampleUsers } = require('../src/services/sampleAccounts');
  const extra = await db.one("SELECT id, email, phone FROM users WHERE email LIKE 'nen%@datsan.local' ORDER BY id LIMIT 1");
  assert.ok(extra, 'có khách nền thêm');
  assert.ok((await sampleUsers(db)).has(extra.id));
  const app = await h.startApp();
  const a = app.agent();
  try {
    for (const password of ['Matkhau@123', '!', '']) {
      const r = await a.post('/api/auth/login', { identifier: extra.email, password });
      assert.ok([400, 401, 403].includes(r.status), `đăng nhập khách nền: ${r.status}`);
    }
  } finally { await app.close(); }
  // Người thật đăng ký email trùng dạng: mật khẩu băm thật nên không bị coi là tài khoản mẫu.
  const real = await h.makeUser({ email: 'nen999@datsan.local' });
  assert.ok(!(await sampleUsers(db)).has(real.id));
});

test('khách demo trên trang đăng nhập luôn có đơn sắp tới đã có sân và đã trả: lúc khởi tạo và sau từng giờ làm mới; không thêm khi người thử đã tự đặt một đơn như vậy', { timeout: 180000 }, async () => {
  h.clock.setOffsetMinutes(0);
  h.setNow(`${h.clock.today()} 10:00:00`);
  await resetDemo({ lived: true });
  const upcoming = async () => Number((await db.one(
    "SELECT COUNT(*) AS n FROM bookings WHERE user_id = 4 AND status = 'confirmed' AND payment_status = 'paid' AND match_id IS NULL AND start_at > ? AND start_at <= ?",
    [msToVn(vnToMs(h.clock.now()) + 3 * 3600000), `${addDays(h.clock.today(), 2)} 23:59:59`],
  )).n);
  assert.ok((await upcoming()) >= 1, 'ngay sau khởi tạo');
  for (let i = 0; i < 30; i += 1) {
    await advance(1);
    assert.ok((await upcoming()) >= 1, `lúc ${h.clock.now()}`);
  }
  // Không giành ô: mọi ô đang giữ vẫn đúng một đơn.
  assert.deepEqual(await h.findClaimDrift(db), { missing: [], stale: [] });
  // Idempotent: chạy lại ngay không thêm đơn nào cho khách demo.
  const n = Number((await db.one('SELECT COUNT(*) AS n FROM bookings WHERE user_id = 4')).n);
  await refreshSamples();
  assert.equal(Number((await db.one('SELECT COUNT(*) AS n FROM bookings WHERE user_id = 4')).n), n);
});

// Thông báo gắn đơn phải tới đúng người liên quan (khách của đơn, chủ sân có đơn, hai đội của kèo gắn với đơn); không nhắc việc cho đơn đã xong.
const misaddressed = () => db.query(
  `SELECT n.id, n.user_id, n.booking_id FROM notifications n JOIN bookings b ON b.id = n.booking_id JOIN venues v ON v.id = b.venue_id
    LEFT JOIN matches m ON m.booking_id = b.id
    WHERE n.user_id <> b.user_id AND n.user_id <> v.owner_id AND (m.id IS NULL OR (n.user_id <> m.host_id AND (m.guest_id IS NULL OR n.user_id <> m.guest_id)))
      AND NOT EXISTS (SELECT 1 FROM transfers t WHERE (t.booking_id = b.id OR t.new_booking_id = b.id) AND (t.from_user_id = n.user_id OR t.to_user_id = n.user_id))`,
);
const staleReminders = () => db.query(
  "SELECT n.id, n.booking_id FROM notifications n JOIN bookings b ON b.id = n.booking_id WHERE n.message LIKE '%hãy đánh dấu%' AND b.status IN ('completed', 'no_show', 'cancelled', 'expired')",
);
const pastConfirmed = () => db.query(
  `SELECT b.id FROM bookings b JOIN venues v ON v.id = b.venue_id LEFT JOIN matches m ON m.id = b.match_id
    WHERE b.status = 'confirmed' AND b.end_at <= ? AND v.owner_id IN (2, 3) AND (b.match_id IS NULL OR m.result_status = 'settled')`,
  [msToVn(vnToMs(h.clock.now()) - 12 * 3600000)],
);

test('thông báo gắn đơn tới đúng người, không nhắc việc cho đơn đã xong, không đơn mẫu confirmed nào quá ân hạn: ngay sau khởi tạo production và sau các lượt làm mới', { timeout: 180000 }, async () => {
  h.clock.setOffsetMinutes(0);
  h.setNow(`${h.clock.today()} 13:00:00`);
  await resetDemo({ lived: true });
  const check = async (label) => {
    assert.deepEqual(await misaddressed(), [], `${label}: thông báo sai người nhận`);
    assert.deepEqual(await staleReminders(), [], `${label}: nhắc việc cho đơn đã xong`);
  };
  await check('ngay sau init');
  await refreshSamples(); // lượt đầu ngay sau khi api lên: đơn mẫu đã qua ân hạn được ghi đã đá
  await check('sau lượt đầu');
  assert.deepEqual(await pastConfirmed(), [], 'sau lượt đầu: đơn confirmed quá ân hạn');
  for (const day of [1, 2, 3]) {
    await advance(24);
    await refreshSamples(); // kèo được bộ quét chốt sau lượt làm mới thì đơn của nó được ghi đã đá ở lượt kế
    await check(`+${day} ngày`);
    const left = await pastConfirmed();
    assert.deepEqual(left, [], `+${day} ngày: đơn confirmed quá ân hạn`);
  }
});

test('khởi tạo production thành công vào mọi ngày trong tuần: đám đông không chiếm ô chặn giờ mẫu', { timeout: 240000 }, async () => {
  for (let k = 0; k < 7; k += 1) {
    h.clock.setOffsetMinutes(0);
    h.setNow(`${addDays(h.clock.today(), k)} 15:30:00`);
    await assert.doesNotReject(() => resetDemo({ lived: true }), `ngày +${k}`);
    const blocks = Number((await db.one('SELECT COUNT(*) AS n FROM blocks')).n);
    assert.ok(blocks >= 2, `ngày +${k}: có ${blocks} chặn giờ mẫu`);
  }
});
