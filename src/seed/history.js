// Lịch sử vài tuần cho khởi tạo production ("web đã chạy một thời gian"): đơn đã đá, một ít hủy/hết hạn, vài lượt bùng ở các sân thật,
// cùng nguồn khách, giờ cao điểm và độ hút khách với đám đông nền (mock/bookings.json → crowd), tất định theo ngày.
// Chỉ khởi tạo gọi (resetDemo({ lived: true })); test/dev/e2e không có phần này nên số liệu của chúng không đổi.
// Mỗi đơn có đủ những gì đơn thật có: bản ghi lịch sử trạng thái, thời điểm trả tiền, và nếu hủy thì tiền hoàn theo đúng bậc của refundTier.
// Đơn lịch sử đã qua giờ đá nên không giữ ô (slot_lock NULL), không đụng đơn tương lai. Đơn thanh toán đều ghi "chủ sân đã nhận" (paid_via = 'owner'),
// như đám đông nền: không có dòng bank_transactions vì không có khoản ngân hàng nào báo về.
const crypto = require('crypto');
const clock = require('../clock');
const { CANCEL_POLICY_TEXT } = require('../rules');
const { vnToMs, msToVn, addDays, hmToMin } = require('../lib/time');
const { loadVenues } = require('../services/venueStore');
const { slotGrid, slotEndAt, basePriceOf } = require('../services/slotGrid');
const { refundTier } = require('../services/bookingOps');
const { readMock } = require('./core');
const { crowdCustomers, restrictedIds, RESTRICTED_VIOLATIONS } = require('./pool');
const { defaultVenueIds } = require('./bookings');

const HISTORY_DAYS = 21;
const DEMO_CUSTOMERS = [4, 5, 6]; // khách mẫu có tên: mỗi người có vài đơn đã đá, không có lượt vi phạm nào
const MAX_VIOLATIONS_PER_CROWD = 1; // luật R10: tới reliabilityMaxViolations (2) lượt trong 60 ngày là bị chặn; khách nền chỉ được tối đa 1
const CHUNK = 400;
const DENSITY = 0.6; // lịch sử thưa hơn ngày sắp tới một chút; số trận mỗi khách do nhóm khách nền (pool.js) quyết định

const hash32 = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const rand01 = (key) => hash32(key) / 4294967296;
const weekdayOf = (date) => new Date(vnToMs(date) + 7 * 3600000).getUTCDay();

async function insertChunks(tx, sql, rows) {
  for (let i = 0; i < rows.length; i += CHUNK) await tx.query(sql, [rows.slice(i, i + CHUNK)]);
}

async function seedHistory(tx, _job = null, { days = HISTORY_DAYS } = {}) {
  const cfg = readMock('bookings').crowd;
  const who = await crowdCustomers(tx);
  const nowMs = clock.nowMs();
  const today = clock.today();
  const venues = await loadVenues({ activeOnly: false, conn: tx });
  const weight = (table, h) => table.reduce((w, [from, v]) => (h >= from ? v : w), 0);
  const defaults = await defaultVenueIds(tx); // sân mặc định của chủ sân mẫu cũng có lịch sử
  const restricted = new Set(restrictedIds(who.ids)); // vài khách nền hay bùng: bị hạn chế theo luật thường, đơn của họ ở sân không bắt buộc duyệt vẫn chờ chủ sân đồng ý
  const violations = new Map();
  const taken = new Set();
  const rows = [];

  for (const venue of venues) {
    if ((venue.id < cfg.firstVenueId && !defaults.has(venue.id)) || !venue.isActive) continue;
    const grid = slotGrid(venue);
    const pop = cfg.popularity[0] + rand01(`hpop|${venue.id}`) * (cfg.popularity[1] - cfg.popularity[0]);
    for (const court of venue.courts) {
      if (!court.isActive) continue;
      for (let d = days; d >= 0; d -= 1) {
        const date = addDays(today, -d);
        const table = [0, 6].includes(weekdayOf(date)) ? cfg.hourWeights.weekend : cfg.hourWeights.weekday;
        let filled = 0;
        for (const start of grid) {
          if (filled >= Math.floor(grid.length * cfg.maxFill)) break;
          const key = `${court.id}|${date}|${start}`;
          if (rand01(`hfill|${key}`) >= Math.min(weight(table, hmToMin(start) / 60) * pop * DENSITY, 0.92)) continue;
          const startAt = `${date} ${start}:00`;
          if (vnToMs(slotEndAt(venue, date, start)) > nowMs) continue; // hôm nay chỉ các ô đã đá xong; ô sắp tới do đám đông nền
          const demo = rand01(`hwho|${key}`) < 0.006;
          let userId;
          if (demo) userId = DEMO_CUSTOMERS[hash32(`hdemo|${key}`) % DEMO_CUSTOMERS.length];
          else {
            let ci = who.pick(`hcust|${key}`);
            while (taken.has(`${venue.id}|${ci}|${startAt}`)) ci = (ci + 1) % who.ids.length;
            taken.add(`${venue.id}|${ci}|${startAt}`);
            userId = who.ids[ci];
          }
          const price = basePriceOf(venue, court, start);
          const startMs = vnToMs(startAt);
          const createdAt = msToVn(Math.min(startMs - 2 * 3600000, startMs - (1 + hash32(`hnew|${key}`) % 5) * 86400000 - hash32(`hmin|${key}`) % 600 * 60000));
          const roll = demo ? 1 : rand01(`hout|${key}`);
          let outcome = 'completed';
          if (roll < 0.03) outcome = 'cancel_unpaid';
          else if (roll < 0.06) outcome = startMs - vnToMs(createdAt) >= 46 * 3600000 ? 'cancel_paid' : 'cancel_unpaid';
          else if (roll < 0.075 || (restricted.has(userId) && roll < 0.4)) outcome = (violations.get(userId) || 0) < (restricted.has(userId) ? RESTRICTED_VIOLATIONS : MAX_VIOLATIONS_PER_CROWD) ? 'no_show' : 'completed';
          else if (roll < 0.09) outcome = 'expired';
          if (outcome === 'no_show') violations.set(userId, (violations.get(userId) || 0) + 1);
          rows.push({ venue, court, userId, startAt, endAt: slotEndAt(venue, date, start), price, createdAt, outcome, key });
          filled += 1;
        }
      }
    }
  }

  // Dựng cột bookings + dòng booking_history cho từng đơn.
  const counter = { n: 0 };
  const bookingRows = [];
  const meta = [];
  for (const r of rows) {
    const code = `H${String(counter.n++).padStart(8, '0')}`;
    const at = (min, base = r.createdAt) => msToVn(vnToMs(base) + min * 60000);
    const paid = ['completed', 'no_show', 'cancel_paid'].includes(r.outcome);
    const paidAt = paid ? at(30) : null;
    let status = 'completed';
    let cancelledBy = null; let cancelledAt = null; let cancelReason = null;
    let refundStatus = 'none'; let refundPercent = 0; let refundAmount = 0; let refundedAt = null;
    let expiresAt = null; let updatedAt = r.endAt;
    const log = [{ action: 'create', to: 'confirmed', actor: 'customer', note: '', at: r.createdAt }];
    if (paid) log.push({ action: 'paid', actor: 'owner', note: 'Đã nhận chuyển khoản', at: paidAt });
    if (r.outcome === 'no_show') { status = 'no_show'; log.push({ action: 'attendance', from: 'confirmed', to: 'no_show', actor: 'owner', note: 'Không đến sân', at: r.startAt }); }
    else if (r.outcome === 'completed') log.push({ action: 'attendance', from: 'confirmed', to: 'completed', actor: 'owner', note: '', at: r.startAt });
    else if (r.outcome === 'expired') {
      status = 'expired'; expiresAt = at(15); updatedAt = expiresAt;
      log.push({ action: 'expire', from: 'confirmed', to: 'expired', actor: 'system', note: 'Quá hạn giữ chỗ chưa chuyển khoản', at: expiresAt });
    } else {
      status = 'cancelled'; cancelledBy = 'customer'; cancelReason = hash32(`hwhy|${r.key}`) % 2 ? 'Đội thiếu người' : 'Trùng lịch giải';
      cancelledAt = r.outcome === 'cancel_paid' ? msToVn(vnToMs(r.startAt) - (25 + (hash32(`hcan|${r.key}`) % 20)) * 3600000) : at(20 + (hash32(`hcan|${r.key}`) % 90));
      updatedAt = cancelledAt;
      log.push({ action: 'cancel', from: 'confirmed', to: 'cancelled', actor: 'customer', note: cancelReason, at: cancelledAt });
      if (r.outcome === 'cancel_paid') {
        refundPercent = refundTier(r.startAt, cancelledAt, 'customer').percent; // đúng bậc chính sách: >= 24 giờ thì 100%, ít hơn thì thấp hơn
        refundAmount = Math.round((r.price * refundPercent) / 100);
        if (refundAmount > 0) {
          refundStatus = 'done'; refundedAt = at(24 * 60, cancelledAt) < msToVn(nowMs) ? at(24 * 60, cancelledAt) : msToVn(nowMs);
          log.push({ action: 'refund', actor: 'owner', note: '', at: refundedAt });
        }
      }
    }
    meta.push({ code, log, venueOwner: r.venue.ownerId, userId: r.userId });
    bookingRows.push([
      code, r.userId, r.venue.id, r.court.id, r.startAt, r.endAt, status, 'web', expiresAt, r.price, r.price, 0,
      paid ? 'paid' : 'unpaid', paidAt, paid ? 'owner' : null, refundStatus, refundPercent, refundAmount, refundedAt,
      cancelledBy, cancelledAt, cancelReason, 0, '', r.venue.rules, CANCEL_POLICY_TEXT, r.createdAt, updatedAt,
    ]);
  }
  await insertChunks(tx, `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, source, expires_at, price, base_price, discount_percent,
      payment_status, paid_at, paid_via, refund_status, refund_percent, refund_amount, refunded_at, cancelled_by, cancelled_at, cancel_reason, late_cancel,
      customer_note, rules_snapshot, policy_snapshot, created_at, updated_at) VALUES ?`, bookingRows);

  // Mã đọc được theo id (như đơn thật) và bản ghi lịch sử trạng thái.
  const ids = new Map((await tx.query("SELECT id, code FROM bookings WHERE code LIKE 'H%'")).map((b) => [b.code, b.id]));
  await tx.query("UPDATE bookings SET code = CONCAT('SN', LPAD(id, 5, '0')) WHERE code LIKE 'H%'");
  const historyRows = [];
  for (const m of meta) {
    const id = ids.get(m.code);
    for (const h of m.log) {
      const actorId = h.actor === 'customer' ? m.userId : h.actor === 'owner' ? m.venueOwner : null;
      historyRows.push([id, h.action, h.from || null, h.to || null, actorId, h.actor === 'system' ? 'system' : h.actor, h.note || '', h.at]);
    }
  }
  await insertChunks(tx, 'INSERT INTO booking_history (booking_id, action, from_status, to_status, actor_id, actor_role, note, created_at) VALUES ?', historyRows);
  return { history: rows.length, noShow: rows.filter((r) => r.outcome === 'no_show').length, cancelled: rows.filter((r) => r.outcome.startsWith('cancel')).length };
}

module.exports = { seedHistory, HISTORY_DAYS };
