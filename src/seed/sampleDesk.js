// Sân mặc định của từng chủ sân mẫu (sân màn "Hôm nay" mở vào) luôn có vài đơn chờ chủ sân đồng ý còn hạn, để bấm thử được.
// Đơn chờ duyệt có hạn (R3). Hạn mẫu dài hơn hạn giữ chỗ của khách thật (DESK_HOLD_MIN thay vì RULES.holdMinutes) và được bổ sung theo giờ khi còn
// ít hơn DESK_PENDING đơn còn từ 30 phút trở lên, nên luôn có đơn mà mỗi giờ chỉ có vài đơn hết hạn, không hết hạn hàng loạt. Khách của các đơn này là khách nền
// (không phải tài khoản demo có người dùng), nên đơn hết hạn không làm chuông của tài khoản nào nhảy.
const clock = require('../clock');
const { CANCEL_POLICY_TEXT } = require('../rules');
const { vnToMs, msToVn, addDays } = require('../lib/time');
const { loadVenues } = require('../services/venueStore');
const { slotGrid, slotEndAt, basePriceOf } = require('../services/slotGrid');
const { bookingCode } = require('../services/bookingCore');
const { crowdCustomers, restrictedIds } = require('./pool');
const { readMock } = require('./core');
const { defaultVenueIds } = require('./bookings');
const { setStatus } = require('../services/bookingState');
const { notify, addHistory } = require('../services/notify');

const DESK_PENDING = 2;
const DESK_HOLD_MIN = 480; // dài hơn hạn giữ chỗ của khách thật: đơn mẫu được chủ sân mẫu "xử lý" (resolveAged) trước khi hết hạn nên không dồn đơn hết hạn
const MIN_LEFT_MIN = 60;
const RESOLVE_AFTER_MIN = 300; // đơn chờ duyệt của khách nền đã nằm quá lâu: chủ sân mẫu đã trả lời
const APPROVE_SHARE = 0.6; // phần còn lại bị từ chối (trả lại ô, nên chân trời ngày tới không cạn ô)

const hash32 = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};


/** Đơn chờ duyệt của khách nền ở sân mặc định đã quá RESOLVE_AFTER_MIN: chủ sân mẫu đã trả lời (đồng ý và đã nhận tiền, hoặc từ chối), không để hết hạn. */
async function resolveAged(tx, venue, customers) {
  const cutoff = msToVn(clock.nowMs() - RESOLVE_AFTER_MIN * 60000);
  const rows = await tx.query(
    "SELECT id, code, user_id, price FROM bookings WHERE venue_id = ? AND status = 'pending' AND source = 'web' AND created_at <= ? AND user_id IN (?) ORDER BY id",
    [venue.id, cutoff, customers],
  );
  const now = clock.now();
  const actor = { id: venue.ownerId, role: 'owner' };
  for (const r of rows) {
    const link = `/booking.html?id=${r.id}`;
    if (hash32(`deskans|${r.id}`) / 4294967296 < APPROVE_SHARE) {
      await setStatus(tx, r.id, 'confirmed', { expires_at: null, payment_status: 'paid', paid_at: now, paid_via: 'owner' });
      await addHistory(tx, r.id, 'approve', { from: 'pending', to: 'confirmed', actor });
      await addHistory(tx, r.id, 'paid', { actor, note: 'Đã nhận tiền', at: now });
      await notify(tx, r.userId, `Chủ sân đã đồng ý lịch đặt ${r.code} và đã nhận tiền.`, { bookingId: r.id, link, read: true });
    } else {
      await setStatus(tx, r.id, 'rejected', { expires_at: null, cancel_reason: 'Sân đã có lịch khác' });
      await addHistory(tx, r.id, 'reject', { from: 'pending', to: 'rejected', actor, note: 'Sân đã có lịch khác' });
      await notify(tx, r.userId, `Chủ sân từ chối lịch đặt ${r.code}: Sân đã có lịch khác`, { bookingId: r.id, link, read: true });
    }
  }
  return rows.length;
}

/** ownerOk: chỉ chạm sân của chủ sân mẫu (chế độ làm mới); mặc định mọi chủ sân (khởi tạo). Trả số đơn đã thêm. */
async function topUpPending(tx, { ownerOk = () => true } = {}) {
  const nowMs = clock.nowMs();
  const today = clock.today();
  const allCustomers = (await crowdCustomers(tx)).ids;
  const defaults = await defaultVenueIds(tx);
  const venues = (await loadVenues({ activeOnly: false, conn: tx })).filter((v) => defaults.has(v.id) && v.isActive && ownerOk(v.ownerId));
  let added = 0;
  for (const venue of venues) {
    // Sân bắt buộc duyệt: mọi khách nền. Sân không bắt buộc duyệt: chỉ khách đã bị hạn chế vì bùng sân (luật thường: lịch của họ phải chờ chủ sân đồng ý).
    const pool = venue.requiresApproval ? allCustomers : restrictedIds(allCustomers);
    if (!pool.length) continue;
    await resolveAged(tx, venue, pool);
    const live = Number((await tx.one(
      "SELECT COUNT(*) AS n FROM bookings WHERE venue_id = ? AND status = 'pending' AND expires_at > ?", [venue.id, msToVn(nowMs + MIN_LEFT_MIN * 60000)],
    )).n);
    const need = DESK_PENDING - live;
    if (need <= 0) continue;
    const claimed = new Set((await tx.query('SELECT court_id, start_at FROM slot_claims WHERE start_at >= ?', [`${today} 00:00:00`])).map((c) => `${c.courtId} ${c.startAt}`));
    const hourKey = msToVn(nowMs).slice(0, 13);
    const options = [];
    for (const court of venue.courts) {
      if (!court.isActive) continue;
      for (let d = 0; d <= 1; d += 1) {
        const date = addDays(today, d);
        for (const start of slotGrid(venue)) {
          if (vnToMs(`${date} ${start}:00`) - nowMs < 3 * 3600000 || claimed.has(`${court.id} ${date} ${start}:00`)) continue;
          options.push({ court, date, start, order: hash32(`desk|${hourKey}|${venue.id}|${court.id}|${date}|${start}`) });
        }
      }
    }
    options.sort((a, b) => a.order - b.order);
    for (const o of options.slice(0, need)) {
      const startAt = `${o.date} ${o.start}:00`;
      const price = basePriceOf(venue, o.court, o.start);
      const userId = pool[hash32(`deskwho|${hourKey}|${venue.id}|${o.court.id}|${startAt}`) % pool.length];
      const createdAt = msToVn(nowMs - (1 + (hash32(`deskage|${startAt}|${o.court.id}`) % 8)) * 60000);
      await tx.query('SAVEPOINT sample_desk');
      try {
        const r = await tx.query(
          `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, expires_at, price, base_price, discount_percent,
             payment_status, refund_status, refund_percent, refund_amount, late_cancel, customer_note, rules_snapshot, policy_snapshot, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'pending', 'web', ?, ?, ?, 0, 'unpaid', 'none', 0, 0, 0, '', ?, ?, ?, ?)`,
          [`H${Math.random().toString(16).slice(2, 18).padEnd(16, '0')}`, userId, venue.id, o.court.id, startAt, slotEndAt(venue, o.date, o.start), msToVn(nowMs + DESK_HOLD_MIN * 60000), price, price, venue.rules, CANCEL_POLICY_TEXT, createdAt, createdAt],
        );
        await tx.query('UPDATE bookings SET code = ? WHERE id = ?', [bookingCode(r.insertId), r.insertId]);
        await tx.query("INSERT INTO slot_claims (court_id, start_at, kind, booking_id) VALUES (?, ?, 'booking', ?)", [o.court.id, startAt, r.insertId]);
        await tx.query('INSERT INTO booking_history (booking_id, action, from_status, to_status, actor_id, actor_role, note, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?, ?)', [r.insertId, 'create', 'pending', userId, 'customer', '', createdAt]);
        added += 1;
      } catch (err) {
        if (err.code !== 'ER_DUP_ENTRY') throw err;
        await tx.query('ROLLBACK TO SAVEPOINT sample_desk'); // người thật vừa giành ô: bỏ riêng đơn này
      }
    }
  }
  return { desk: added };
}

module.exports = { topUpPending, DESK_PENDING, DESK_HOLD_MIN };
