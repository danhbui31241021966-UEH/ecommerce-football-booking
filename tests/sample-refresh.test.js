// Làm mới dữ liệu mẫu trên DB có người thật: idempotent, chỉ chạm tài khoản mẫu, bắt kịp sau nhiều ngày nghỉ, không hạ uy tín tài khoản demo.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { addDays } = require('../src/lib/time');
const { reliabilityOf } = require('../src/services/reliability');
const { refreshSamples } = require('../src/services/sampleRefresh');
const { resetDemo } = require('../src/seed');
const { db } = h;

const TABLES = ['bookings', 'matches', 'requests', 'offers', 'transfers', 'notifications', 'league_events', 'sample_runs', 'booking_history', 'slot_claims'];
const counts = async () => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, Number((await db.one(`SELECT COUNT(*) AS n FROM ${t}`)).n)])));
const rewindTo = (days, time = '08:00:00') => h.setNow(`${addDays(h.clock.today(), days)} ${time}`);

test.beforeEach(async () => {
  await h.loadDemo();
});
test.after(async () => {
  h.clock.setOffsetMinutes(0);
  await h.closeAll();
});

test('ngay sau khi nạp mẫu, lượt làm mới đầu tiên không dựng trùng gì (trừ dấu đã làm), chạy lại vẫn vậy', async () => {
  // Đơn mẫu hôm qua đã qua ân hạn điểm danh 12 giờ vào lúc 08:00 sáng: nạp mẫu sau mốc đó thì lượt làm mới đầu tiên ghi "đã đá" cho nó (đúng hành vi của job).
  // Bài này kiểm tính idempotent, nên đặt giờ trước mốc đó để kết quả không phụ thuộc giờ chạy bài.
  h.setNow(`${h.clock.today()} 03:00:00`);
  await resetDemo();
  const before = await counts();
  const first = await refreshSamples();
  assert.equal(first.crowd + first.templates + first.matches + first.requests + first.transfers + first.leagueScores, 0, JSON.stringify(first));
  // Chỉ có hai việc mới của tác vụ: giữ vài đơn chờ duyệt ở sân mặc định của chủ sân mẫu, và ghi đã trả cho đơn mẫu đã qua giờ mà chưa trả (thu tại sân).
  const after = await counts();
  assert.equal(after.bookings - before.bookings, first.desk + first.demoBooking);
  assert.equal(after.slot_claims - before.slot_claims, first.desk + first.demoBooking);
  assert.equal(after.booking_history - before.booking_history, first.desk + first.paidAtVenue + 3 * first.demoBooking);
  assert.ok(first.desk <= 4 && first.paidAtVenue <= 2 && first.demoBooking <= 1, JSON.stringify(first));
  for (const t of Object.keys(before)) if (!['bookings', 'slot_claims', 'booking_history'].includes(t)) assert.equal(after[t], before[t], t);
  const second = await refreshSamples();
  assert.deepEqual(await counts(), after);
  assert.equal(second.crowd + second.matches + second.requests + second.desk + second.demoBooking + second.paidAtVenue, 0);
});

test('chạy thử (dry-run) cho số liệu nhưng không ghi gì, kể cả bảng dấu đã làm', async () => {
  h.setNow(`${addDays(h.clock.today(), 2)} 09:00:00`);
  const before = await counts();
  const plan = await refreshSamples({ dryRun: true });
  assert.equal(plan.dryRun, true);
  assert.ok(plan.crowd > 0 && plan.requests > 0, JSON.stringify(plan));
  assert.deepEqual(await counts(), before);
  const real = await refreshSamples();
  assert.equal(real.crowd, plan.crowd, 'kế hoạch chạy thử khớp lượt ghi thật');
  assert.equal(real.requests, plan.requests);
});

test('nghỉ 5 ngày rồi chạy một lần là bắt kịp: chân trời có đám đông, đơn mẫu đã qua được ghi đã đá, trận giải đã qua có tỉ số; chạy lại không đổi gì', async () => {
  const noShowBefore = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'no_show'")).n);
  const repBefore = await Promise.all([4, 5, 6, 7, 9, 11].map((id) => reliabilityOf(db, id)));
  rewindTo(5);
  const today = h.clock.today();
  const s = await refreshSamples();
  assert.ok(s.crowd > 0 && s.played > 0 && s.leagueScores > 0 && s.matches > 0 && s.requests > 0 && s.transfers > 0, JSON.stringify(s));

  for (let d = 0; d <= 3; d += 1) {
    const day = addDays(today, d);
    const n = Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE source = 'web' AND status = 'confirmed' AND start_at >= ? AND start_at < ?", [`${day} 00:00:00`, `${addDays(day, 1)} 00:00:00`])).n);
    assert.ok(n > 0, `ngày ${day} (hôm nay +${d}) phải có đơn`);
  }
  assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM bookings b JOIN venues v ON v.id = b.venue_id WHERE b.status = 'confirmed' AND b.match_id IS NULL AND b.source = 'web' AND b.end_at <= ?", [`${addDays(today, -1)} 08:00:00`])).n), 0, 'đơn mẫu đã qua đủ ân hạn không còn ở trạng thái chưa điểm danh');
  assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM league_matches m JOIN leagues l ON l.id = m.league_id WHERE m.start_at IS NOT NULL AND m.start_at < ? AND m.home_score IS NULL AND l.name <> 'Giải Gò Vấp Star mùa đông'", [`${today} 08:00:00`])).n), 0, 'trận giải đã qua đều có tỉ số (trừ giải mẫu không có bảng tỉ số trong seed)');
  assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM league_matches m JOIN leagues l ON l.id = m.league_id WHERE l.name = 'Giải Gò Vấp Star mùa đông' AND m.home_score IS NOT NULL")).n), 0, 'không bịa tỉ số cho giải không có bảng tỉ số');
  assert.equal(Number((await db.one("SELECT COUNT(*) AS n FROM bookings WHERE status = 'no_show'")).n), noShowBefore, 'không ghi thêm lượt vắng nào');
  const repAfter = await Promise.all([4, 5, 6, 7, 9, 11].map((id) => reliabilityOf(db, id)));
  repAfter.forEach((r, i) => {
    assert.ok(r.violations <= repBefore[i].violations, 'số lần vi phạm của tài khoản demo không tăng');
    assert.equal(r.restricted, repBefore[i].restricted);
  });

  const snap = await counts();
  const again = await refreshSamples();
  assert.deepEqual(await counts(), snap, 'lượt thứ hai không ghi gì');
  assert.equal(again.crowd + again.matches + again.requests + again.transfers + again.played + again.leagueScores, 0);
});

test('người thật không bị đụng: đơn của họ giữ nguyên, ô họ đang giữ không bị lấp, cụm sân của chủ sân thật không nhận đám đông hay tin nhờ báo giá', async () => {
  const realCustomer = await h.makeUser({ email: 'khach.that@example.com' });
  const realOwner = await h.makeUser({ role: 'owner', email: 'chu.that@example.com' });
  const mine = await h.makeVenueWithCourt({ ownerId: realOwner.id });
  rewindTo(2);
  const day = addDays(h.clock.today(), 1);
  // Một ô của cụm sân mẫu mà người thật đã đặt.
  const slot = await db.one("SELECT c.id AS court_id, c.venue_id FROM courts c JOIN venues v ON v.id = c.venue_id WHERE v.owner_id IN (2, 3) AND v.id >= 7 ORDER BY c.id LIMIT 1");
  const startAt = `${day} 20:00:00`;
  await db.query("DELETE FROM slot_claims WHERE court_id = ? AND start_at = ?", [slot.courtId, startAt]);
  const ins = await db.query(
    `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, price, base_price, discount_percent, payment_status, rules_snapshot, policy_snapshot, created_at, updated_at)
     VALUES ('TREAL0000000001', ?, ?, ?, ?, ?, 'confirmed', 'web', 300000, 300000, 0, 'paid', '', '', ?, ?)`,
    [realCustomer.id, slot.venueId, slot.courtId, startAt, `${day} 21:00:00`, h.clock.now(), h.clock.now()],
  );
  await db.query("INSERT INTO slot_claims (court_id, start_at, kind, booking_id) VALUES (?, ?, 'booking', ?)", [slot.courtId, startAt, ins.insertId]);

  const realRows = () => db.query('SELECT * FROM bookings WHERE user_id = ? OR venue_id = ? ORDER BY id', [realCustomer.id, mine.venueId ?? mine.venue?.id ?? 0]);
  const before = JSON.stringify(await realRows());
  const notesBefore = Number((await db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id IN (?, ?)', [realOwner.id, realCustomer.id])).n);
  await refreshSamples();
  assert.equal(JSON.stringify(await realRows()), before, 'đơn của người thật và cụm sân của họ không đổi');
  assert.equal(Number((await db.one('SELECT COUNT(*) AS n FROM notifications WHERE user_id IN (?, ?)', [realOwner.id, realCustomer.id])).n), notesBefore);
  const claims = await db.query('SELECT booking_id FROM slot_claims WHERE court_id = ? AND start_at = ?', [slot.courtId, startAt]);
  assert.deepEqual(claims.map((c) => c.bookingId), [ins.insertId], 'ô người thật giữ vẫn là của họ');
});

test('DB không có tài khoản mẫu (id trùng nhưng email khác): lượt làm mới không ghi gì', async () => {
  await db.query("UPDATE users SET email = CONCAT('thay.', id, '@example.com')");
  rewindTo(3);
  const before = await counts();
  const s = await refreshSamples();
  assert.equal(s.crowd + s.matches + s.requests + s.transfers + s.played, 0);
  assert.deepEqual(await counts(), before);
});

test('người thật giành ô giữa lúc job đang dựng: job không hỏng cả lượt, chỉ bỏ riêng đơn va chạm, ô vẫn của người thật', async () => {
  const { pool } = require('../src/db');
  const { slotGrid } = require('../src/services/slotGrid');
  const { loadVenue } = require('../src/services/venueStore');
  const realCustomer = await h.makeUser({ email: 'khach.dua@example.com' });
  rewindTo(2);
  const date = addDays(h.clock.today(), 3);
  const row = await db.one('SELECT c.id AS court_id, c.venue_id FROM courts c JOIN venues v ON v.id = c.venue_id WHERE v.owner_id IN (2, 3) AND v.id >= 7 ORDER BY c.id LIMIT 1');
  const venue = await loadVenue(row.venueId, { activeOnly: false });
  const starts = slotGrid(venue);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const start of starts) {
      const at = `${date} ${start}:00`;
      const [r] = await conn.query(
        `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, price, base_price, discount_percent, payment_status, rules_snapshot, policy_snapshot, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'confirmed', 'web', 300000, 300000, 0, 'paid', '', '', ?, ?)`,
        [`TRACE${start.replace(':', '')}0000000`, realCustomer.id, row.venueId, row.courtId, at, `${date} 23:59:00`, h.clock.now(), h.clock.now()],
      );
      await conn.query("INSERT INTO slot_claims (court_id, start_at, kind, booking_id) VALUES (?, ?, 'booking', ?)", [row.courtId, at, r.insertId]);
    }
    const job = refreshSamples();
    // Commit chỉ khi job đã đọc ảnh chụp ô và đang chờ khóa ô của giao dịch chưa commit (theo hàng đợi khóa của MySQL, không theo thời gian chờ cố định).
    let waiting = 0;
    for (let i = 0; i < 400 && !waiting; i += 1) {
      waiting = Number((await db.one("SELECT COUNT(*) AS n FROM performance_schema.data_lock_waits")).n);
      if (!waiting) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.ok(waiting > 0, 'job chưa chạm tới ô đang bị giữ');
    await conn.commit();
    const s = await job;
    assert.deepEqual(s.errors, [], JSON.stringify(s));
    assert.ok(s.crowd > 0, 'phần còn lại của đám đông vẫn được dựng');
    assert.ok(s.collisions > 0, 'có va chạm với ô người thật vừa giành');
  } finally {
    conn.release();
  }
  const claims = await db.query('SELECT b.user_id FROM slot_claims c JOIN bookings b ON b.id = c.booking_id WHERE c.court_id = ? AND c.start_at >= ? AND c.start_at < ?', [row.courtId, `${date} 00:00:00`, `${addDays(date, 1)} 00:00:00`]);
  assert.equal(claims.length, starts.length);
  assert.ok(claims.every((c) => c.userId === realCustomer.id), 'mọi ô của sân đó vẫn thuộc người thật');
  const again = await refreshSamples();
  assert.equal(again.crowd + again.matches + again.requests + again.transfers + again.collisions, 0, 'lượt sau không làm lại phần đã xong');
});

test('đơn Trả tại sân của khách mẫu ở sân mẫu: qua giờ đá không nằm mãi "đã có sân chưa nhận tiền", được ghi đã nhận tại sân rồi đã đá', async () => {
  h.setNow(`${h.clock.today()} 03:00:00`);
  await resetDemo();
  const app = await h.startApp();
  try {
    const day = addDays(h.clock.today(), 1);
    const login = async (identifier) => { const a = app.agent(); assert.equal((await a.post('/api/auth/login', { identifier, password: 'Matkhau@123' })).status, 200); return a; };
    const customer = await login('khach1@datsan.local');
    const sched = (await customer.get(`/api/venues/1/schedule?date=${day}`)).body;
    const free = sched.courts.flatMap((c) => c.slots.filter((s) => s.status === 'available').map((s) => ({ courtId: c.id, start: s.start }))).find((s) => s.start >= '19:00' && s.start <= '21:00');
    assert.ok(free, 'sân 1 còn giờ trống ngày mai');
    const made = await customer.post('/api/bookings', { courtId: free.courtId, date: day, start: free.start, payMethod: 'venue' });
    assert.equal(made.status, 201, made.text);
    assert.equal((await (await login('chusan1@datsan.local')).post(`/api/owner/bookings/${made.body.id}/approve`)).status, 200);
    assert.equal((await db.one('SELECT status, payment_status, expires_at FROM bookings WHERE id = ?', [made.body.id])).paymentStatus, 'unpaid');
    // Sau giờ kết thúc: tác vụ ghi đã nhận tại sân, đơn vẫn "đã có sân" trong ân hạn điểm danh.
    h.setNow(`${day} 23:30:00`);
    await refreshSamples();
    let row = await db.one('SELECT status, payment_status, paid_via FROM bookings WHERE id = ?', [made.body.id]);
    assert.deepEqual([row.status, row.paymentStatus, row.paidVia], ['confirmed', 'paid', 'owner']);
    assert.equal((await db.one("SELECT note FROM booking_history WHERE booking_id = ? AND action = 'paid'", [made.body.id])).note, 'Đã nhận tại sân');
    // Qua ân hạn: ghi đã đá, không bao giờ "bùng sân".
    h.setNow(`${addDays(day, 1)} 14:00:00`);
    await refreshSamples();
    row = await db.one('SELECT status FROM bookings WHERE id = ?', [made.body.id]);
    assert.equal(row.status, 'completed');
  } finally {
    await app.close();
  }
});
