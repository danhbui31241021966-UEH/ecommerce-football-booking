// Tài khoản khách demo trên trang đăng nhập (mock users.demoLogins.customer): luôn có ít nhất một đơn sắp tới đã có sân và đã trả tiền trong vài ngày tới,
// để tab "Sắp tới" không trống sau khi các đơn giữ chỗ mẫu hết hạn. Chỉ chạy ở khởi tạo production và ở tác vụ làm mới; idempotent
// (đã có đơn như vậy, kể cả do người thử tự đặt, thì không thêm), chỉ chọn ô trống thật ở sân của chủ sân mẫu, không giành ô đang bị giữ.
const clock = require('../clock');
const { CANCEL_POLICY_TEXT } = require('../rules');
const { vnToMs, msToVn, addDays } = require('../lib/time');
const { loadVenues } = require('../services/venueStore');
const { slotGrid, slotEndAt, basePriceOf } = require('../services/slotGrid');
const { bookingCode } = require('../services/bookingCore');
const { readMock } = require('./core');

const MIN_AHEAD_MIN = 180; // đơn "sắp tới" phải còn ít nhất 3 giờ nữa mới tới giờ đá
const DAYS_AHEAD = 2; // trong cửa sổ đặt sân (hôm nay + 2 ngày)

const hash32 = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

async function keepDemoCustomerBooking(tx, { ownerOk = () => true, isSample = () => true } = {}) {
  const userId = readMock('users').demoLogins.customer;
  if (!isSample(userId)) return { demoBooking: 0 }; // id trùng nhưng không phải tài khoản mẫu: không ghi gì
  const nowMs = clock.nowMs();
  const today = clock.today();
  const horizon = `${addDays(today, DAYS_AHEAD)} 23:59:59`;
  const has = Number((await tx.one(
    "SELECT COUNT(*) AS n FROM bookings WHERE user_id = ? AND status = 'confirmed' AND payment_status = 'paid' AND match_id IS NULL AND start_at > ? AND start_at <= ?",
    [userId, msToVn(nowMs + MIN_AHEAD_MIN * 60000), horizon],
  )).n);
  if (has > 0) return { demoBooking: 0 };
  const exists = await tx.one('SELECT id FROM users WHERE id = ?', [userId]);
  if (!exists) return { demoBooking: 0 };
  const claimed = new Set((await tx.query('SELECT court_id, start_at FROM slot_claims WHERE start_at >= ?', [`${today} 00:00:00`])).map((c) => `${c.courtId} ${c.startAt}`));
  const venues = (await loadVenues({ activeOnly: false, conn: tx })).filter((v) => v.isActive && ownerOk(v.ownerId) && v.ownerId != null && v.id <= 6);
  const options = [];
  for (const venue of venues) {
    for (const court of venue.courts) {
      if (!court.isActive) continue;
      for (let d = 0; d <= DAYS_AHEAD; d += 1) {
        const date = addDays(today, d);
        for (const start of slotGrid(venue)) {
          if (vnToMs(`${date} ${start}:00`) - nowMs < MIN_AHEAD_MIN * 60000 || claimed.has(`${court.id} ${date} ${start}:00`)) continue;
          const hour = Number(start.slice(0, 2));
          const evening = hour >= 17 && hour <= 21 ? 0 : 1; // giờ tối trước, rồi theo băm để cố định theo ngày
          options.push({ venue, court, date, start, order: evening * 1e10 + d * 1e9 + hash32(`demo|${userId}|${today}|${court.id}|${date}|${start}`) });
        }
      }
    }
  }
  options.sort((a, b) => a.order - b.order);
  const now = clock.now();
  for (const o of options.slice(0, 20)) {
    const startAt = `${o.date} ${o.start}:00`;
    const price = basePriceOf(o.venue, o.court, o.start);
    await tx.query('SAVEPOINT demo_customer');
    try {
      const r = await tx.query(
        `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, expires_at, price, base_price, discount_percent,
           payment_status, paid_at, paid_via, refund_status, refund_percent, refund_amount, late_cancel, customer_note, rules_snapshot, policy_snapshot, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'confirmed', 'web', NULL, ?, ?, 0, 'paid', ?, 'owner', 'none', 0, 0, 0, '', ?, ?, ?, ?)`,
        [`H${Math.random().toString(16).slice(2, 18).padEnd(16, '0')}`, userId, o.venue.id, o.court.id, startAt, slotEndAt(o.venue, o.date, o.start), price, price, now, o.venue.rules, CANCEL_POLICY_TEXT, now, now],
      );
      const id = r.insertId;
      await tx.query('UPDATE bookings SET code = ? WHERE id = ?', [bookingCode(id), id]);
      await tx.query("INSERT INTO slot_claims (court_id, start_at, kind, booking_id) VALUES (?, ?, 'booking', ?)", [o.court.id, startAt, id]);
      const hist = [['create', null, 'pending', userId, 'customer', ''], ['approve', 'pending', 'confirmed', o.venue.ownerId, 'owner', ''], ['paid', null, null, o.venue.ownerId, 'owner', 'Đã nhận tiền']];
      for (const [action, from, to, actor, role, note] of hist) {
        await tx.query('INSERT INTO booking_history (booking_id, action, from_status, to_status, actor_id, actor_role, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [id, action, from, to, actor, role, note, now]);
      }
      return { demoBooking: 1 };
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY') throw err;
      await tx.query('ROLLBACK TO SAVEPOINT demo_customer'); // người thật vừa giành ô: thử ô kế
    }
  }
  return { demoBooking: 0 };
}

module.exports = { keepDemoCustomerBooking };
