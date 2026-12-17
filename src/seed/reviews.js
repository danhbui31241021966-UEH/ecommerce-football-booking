// Đánh giá mẫu của sân (bảng xếp hạng ở trang chủ có nội dung). Mỗi đánh giá gắn với một đơn ĐÃ ĐÁ của khách nền thuộc dữ liệu mẫu
// (không phải khách thật, không phải khách demo đăng nhập nên khach1 vẫn tự đánh giá được); mỗi đơn một đánh giá.
// Dùng đơn đã đá có sẵn của khách nền ở sân đó; thiếu thì dựng thêm đơn quá khứ đã đá (như seed/history.js) vì DB demo
// chưa có lịch sử không có đơn đã đá ở hầu hết sân. Tất định theo sân, nên chạy ở khởi tạo và ở làm mới mẫu đều cho cùng kết quả.
// Idempotent: mỗi sân chỉ được làm một lần nhờ dấu ở sample_runs, nên làm mới mỗi giờ không thêm gì và đánh giá khách xóa/đổi không bị dựng lại.
const clock = require('../clock');
const { CANCEL_POLICY_TEXT } = require('../rules');
const { vnToMs, msToVn, addDays } = require('../lib/time');
const { loadVenues } = require('../services/venueStore');
const { slotGrid, slotEndAt, basePriceOf } = require('../services/slotGrid');
const { readMock } = require('./core');
const { sampleUsers } = require('../services/sampleAccounts');

const MARK_DATE = '2000-01-01';
const MAX_PER_VENUE = 10;

const hash32 = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const rand01 = (key) => hash32(key) / 4294967296;

// Trộn bit thêm một lượt: khóa gần giống nhau (cùng sân, lượt liền nhau) vẫn ra số khác hẳn nhau, để điểm các sân không dồn về số tròn.
const mix01 = (key) => {
  let h = hash32(key);
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
/** Kế hoạch đánh giá của một sân: số lượt (0 với một phần sân) và số sao + nhận xét từng lượt. Thuần túy, bản mock dùng cùng công thức. */
function reviewPlan(venueId, spec) {
  const r = rand01(`rv|${venueId}`);
  const count = r < 0.15 ? 0 : 1 + Math.floor(rand01(`rvn|${venueId}`) ** 1.6 * MAX_PER_VENUE);
  const quality = 3.3 + mix01(`rvq|${venueId}`) * 1.7; // chất lượng nền của sân: 3.3 đến 5.0
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const stars = Math.max(1, Math.min(5, Math.round(quality + (mix01(`rvs|${venueId}|${i}`) - 0.5) * 2.6)));
    const pool = spec.comments[String(stars)];
    const comment = rand01(`rvc|${venueId}|${i}`) < spec.commentShare ? pool[(hash32(`rvt|${venueId}`) + i) % pool.length] : '';
    out.push({ stars, comment, ageHours: 6 + hash32(`rva|${venueId}|${i}`) % 480 });
  }
  return out;
}

async function seedReviews(tx, job = null) {
  const spec = readMock('reviews');
  const demoCustomer = readMock('users').demoLogins.customer;
  const gate = job?.gate || (async (kind, key, date) => (await tx.query('INSERT IGNORE INTO sample_runs (kind, seed_key, target_date, created_at) VALUES (?, ?, ?, ?)', [kind, key, date, clock.now()])).affectedRows === 1);
  // Người đánh giá: khách nền của dữ liệu mẫu (id và email khớp mock/users.json hoặc nhóm khách nền), trừ khách demo đăng nhập.
  const sample = [...(await sampleUsers(tx))].filter((id) => id !== demoCustomer && id > 6);
  const reviewers = sample.length ? (await tx.query("SELECT id FROM users WHERE id IN (?) AND role = 'customer' AND is_active = 1 ORDER BY id", [sample])).map((u) => u.id) : [];
  if (!reviewers.length) return { reviews: 0, bookings: 0 };

  const ownerOk = job?.ownerOk || (() => true);
  const now = clock.now();
  const nowMs = clock.nowMs();
  const today = clock.today();
  let reviews = 0; let created = 0;
  for (const venue of await loadVenues({ activeOnly: true, conn: tx })) {
    if (!ownerOk(venue.ownerId)) continue; // chỉ cụm sân của chủ sân mẫu
    const plan = reviewPlan(venue.id, spec);
    if (!plan.length) continue;
    // Chỉ chạm sân khi đủ người để đánh giá; thiếu thì lượt làm mới sau thử lại (không ghi dấu).
    const courts = venue.courts.filter((c) => c.isActive);
    const grid = slotGrid(venue);
    if (!courts.length || !grid.length) continue;
    if (!(await gate('review', `v${venue.id}`, MARK_DATE))) continue;

    const free = await tx.query(
      `SELECT b.id, b.user_id, b.end_at FROM bookings b LEFT JOIN venue_reviews r ON r.booking_id = b.id
        WHERE b.venue_id = ? AND b.status = 'completed' AND b.user_id IN (?) AND r.id IS NULL ORDER BY b.id`,
      [venue.id, reviewers],
    );
    const byUser = new Map();
    for (const b of free) if (!byUser.has(b.userId)) byUser.set(b.userId, b);
    const order = [...reviewers].sort((a, z) => hash32(`rvu|${venue.id}|${a}`) - hash32(`rvu|${venue.id}|${z}`));
    // Người đã có đơn đã đá ở sân này đứng trước, dùng đúng đơn đó; còn lại dựng đơn quá khứ.
    const picked = [...order.filter((u) => byUser.has(u)), ...order.filter((u) => !byUser.has(u))].slice(0, plan.length);
    for (const [i, userId] of picked.entries()) {
      let booking = byUser.get(userId);
      if (!booking) {
        const court = courts[hash32(`rvc|${venue.id}|${i}`) % courts.length];
        const start = grid[hash32(`rvh|${venue.id}|${i}`) % grid.length];
        let date = addDays(today, -(2 + (hash32(`rvd|${venue.id}|${i}`) % 40)));
        let startAt = `${date} ${start}:00`;
        for (let tries = 0; tries < 20 && (await tx.one('SELECT 1 AS x FROM bookings WHERE court_id = ? AND start_at = ?', [court.id, startAt])); tries += 1) {
          date = addDays(date, -1); startAt = `${date} ${start}:00`;
        }
        const endAt = slotEndAt(venue, date, start);
        if (vnToMs(endAt) > nowMs) continue;
        const price = basePriceOf(venue, court, start);
        const createdAt = msToVn(vnToMs(startAt) - (2 + (hash32(`rvm|${venue.id}|${i}`) % 5)) * 86400000);
        const paidAt = msToVn(vnToMs(createdAt) + 30 * 60000);
        const ins = await tx.query(
          `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, price, base_price, discount_percent, payment_status, paid_at, paid_via,
              refund_status, refund_percent, refund_amount, late_cancel, customer_note, rules_snapshot, policy_snapshot, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'completed', 'web', ?, ?, 0, 'paid', ?, 'owner', 'none', 0, 0, 0, '', ?, ?, ?, ?)`,
          [`RV${venue.id}-${i}`, userId, venue.id, court.id, startAt, endAt, price, price, paidAt, venue.rules, CANCEL_POLICY_TEXT, createdAt, endAt],
        );
        await tx.query("UPDATE bookings SET code = CONCAT('SN', LPAD(id, 5, '0')) WHERE id = ?", [ins.insertId]);
        const log = [['create', null, 'confirmed', userId, 'customer', '', createdAt], ['paid', null, null, venue.ownerId, 'owner', 'Đã nhận chuyển khoản', paidAt], ['attendance', 'confirmed', 'completed', venue.ownerId, 'owner', '', startAt]];
        await tx.query('INSERT INTO booking_history (booking_id, action, from_status, to_status, actor_id, actor_role, note, created_at) VALUES ?', [log.map((l) => [ins.insertId, ...l])]);
        booking = { id: ins.insertId, userId, endAt };
        created += 1;
      }
      const at = msToVn(Math.min(nowMs, Math.max(vnToMs(booking.endAt) + 3600000, nowMs - plan[i].ageHours * 3600000)));
      const r = await tx.query('INSERT IGNORE INTO venue_reviews (booking_id, venue_id, user_id, stars, comment, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [booking.id, venue.id, userId, plan[i].stars, plan[i].comment, at < booking.endAt ? now : at, at < booking.endAt ? now : at]);
      reviews += r.affectedRows;
    }
  }
  return { reviews, bookings: created };
}

module.exports = { seedReviews, reviewPlan };
