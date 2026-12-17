// Giữ dữ liệu mẫu "sống" trên DB đang có người thật. Không nạp lại, không xóa gì: chỉ bổ sung và ghi nhận phần còn thiếu,
// toàn bộ trong MỘT transaction, và chỉ chạm dòng thuộc tài khoản mẫu (id + email khớp mock/users.json) hoặc cụm sân của chủ sân mẫu.
//   - đơn mẫu đã đá xong (quá giờ kết thúc một khoảng ân hạn) chưa điểm danh thì ghi "đã đá"; không bao giờ ghi "vắng" (uy tín của tài khoản demo công khai không được tụt);
//   - trận giải mẫu đã qua giờ mà chưa có tỉ số thì nhận tỉ số lấy vòng quanh từ bảng kết quả của giải mẫu trong seed;
//   - các ngày mới trong chân trời đặt sân có đám đông nền (cùng hàm sinh của seed, không sinh đơn giữ chỗ chưa trả);
//   - kèo, nhu cầu báo giá và đơn pass mẫu được tạo lại theo ngày đích bằng đúng seeder; ô đã có người thì bỏ qua.
// Mỗi (loại, mẫu, ngày đích) chỉ được ghi một lần nhờ bảng sample_runs, nên chạy lại bao nhiêu lần cũng cùng kết quả.
const clock = require('../clock');
const { db, withTransaction } = require('../db');
const { vnToMs, msToVn, addDays } = require('../lib/time');
const { RULES } = require('../rules');
const { setStatus } = require('./bookingState');
const { addHistory } = require('./notify');
const { readMock } = require('../seed/core');
/** Tài khoản mẫu mà người ngoài đăng nhập được (mọi mẫu trừ quản trị; nhóm khách nền không đăng nhập được thì không ai thấy chuông của chúng). */
const publicSampleIds = (ids) => { const admins = new Set(readMock('users').users.filter((u) => u.role === 'admin').map((u) => u.id)); return new Set([...ids].filter((id) => !admins.has(id))); };
const { sampleUsers } = require('./sampleAccounts');
const { keepDemoCustomerBooking } = require('../seed/demoCustomer');
const { seedBookings } = require('../seed/bookings');
const { seedMatches } = require('../seed/matches');
const { seedTransfers } = require('../seed/transfers');
const { seedRequests } = require('../seed/requests');
const { topUpPending } = require('../seed/sampleDesk');
const { seedReviews } = require('../seed/reviews');
const { settleStale } = require('../seed/unread');

// Giống DDL trong db/schema.sql; tạo ở đây để DB đang chạy có sẵn dữ liệu thật không cần dựng lại schema (dựng lại là xóa sạch).
const ENSURE_TABLE = `CREATE TABLE IF NOT EXISTS sample_runs (
  kind        VARCHAR(20) NOT NULL,
  seed_key    VARCHAR(40) NOT NULL,
  target_date DATE NOT NULL,
  created_at  DATETIME NOT NULL,
  PRIMARY KEY (kind, seed_key, target_date)
)`;

/** Ân hạn sau giờ kết thúc trước khi ghi "đã đá": đơn của hôm qua vẫn để chủ sân tự thử nút điểm danh. */
const ATTENDANCE_GRACE_HOURS = 12;

async function markPlayed(tx, ids, summary) {
  const now = clock.now();
  // 1) Đơn mẫu đã qua giờ đá mà chưa ghi nhận tiền và không còn hạn nào chờ (lịch gọi điện "chuyển khoản sau", đơn không có QR): chủ sân mẫu đã thu tại sân,
  //    ghi đã trả ngay khi tới giờ, không chờ ân hạn điểm danh. Đơn còn hạn chuyển khoản do bộ quét hết hạn xử lý, không đụng ở đây.
  const unpaid = await tx.query(
    `SELECT b.id, b.end_at, v.owner_id FROM bookings b JOIN venues v ON v.id = b.venue_id
      WHERE b.status = 'confirmed' AND b.match_id IS NULL AND b.payment_status = 'unpaid' AND b.expires_at IS NULL AND v.owner_id IN (?) AND b.end_at <= ?
        AND (b.source = 'phone' OR b.user_id IN (?))
      ORDER BY b.id`,
    [[...ids], now, [...ids]],
  );
  for (const r of unpaid) {
    await tx.query("UPDATE bookings SET payment_status = 'paid', paid_at = ?, paid_via = 'owner', updated_at = ? WHERE id = ? AND payment_status = 'unpaid'", [r.endAt, now, r.id]);
    await addHistory(tx, r.id, 'paid', { actor: { id: r.ownerId, role: 'owner' }, note: 'Đã nhận tại sân', at: r.endAt });
  }
  // 2) Qua ân hạn thì ghi "đã đá" (chưa điểm danh); không bao giờ ghi "vắng" (uy tín của tài khoản demo công khai không được tụt).
  const cutoff = msToVn(clock.nowMs() - ATTENDANCE_GRACE_HOURS * 3600000);
  const rows = await tx.query(
    `SELECT b.id, v.owner_id FROM bookings b JOIN venues v ON v.id = b.venue_id
      WHERE b.status = 'confirmed' AND (b.match_id IS NULL OR EXISTS (SELECT 1 FROM matches m WHERE m.id = b.match_id AND m.result_status = 'settled')) AND (b.source = 'phone' OR b.user_id IN (?)) AND v.owner_id IN (?) AND b.end_at <= ?
      ORDER BY b.id`,
    [[...ids], [...ids], cutoff],
  );
  for (const r of rows) {
    await setStatus(tx, r.id, 'completed');
    await addHistory(tx, r.id, 'attendance', { from: 'confirmed', to: 'completed', actor: { id: r.ownerId, role: 'owner' } });
  }
  summary.played = rows.length;
  summary.paidAtVenue = unpaid.length;
}

async function scoreLeagues(tx, ids, summary) {
  const spec = readMock('bookings');
  const cfgs = [spec.league, ...(spec.moreLeagues || [])].filter(Boolean);
  let scored = 0;
  for (const cfg of cfgs) {
    const leagues = await tx.query(
      'SELECT l.id, v.owner_id, u.full_name FROM leagues l JOIN venues v ON v.id = l.venue_id JOIN users u ON u.id = v.owner_id WHERE l.name = ? AND v.owner_id IN (?)',
      [cfg.name, [...ids]],
    );
    if (!cfg.results?.length) continue;
    for (const lg of leagues) {
      const matches = await tx.query('SELECT id, start_at, home_score FROM league_matches WHERE league_id = ? ORDER BY id', [lg.id]);
      for (const [i, m] of matches.entries()) {
        if (m.homeScore != null || !m.startAt || vnToMs(m.startAt) > clock.nowMs()) continue;
        const res = cfg.results[i % cfg.results.length];
        const [home, away] = res.fix ? [res.fix[0], res.fix[1]] : [res.home, res.away];
        await tx.query('UPDATE league_matches SET home_score = ?, away_score = ? WHERE id = ? AND home_score IS NULL', [home, away, m.id]);
        await tx.query("INSERT INTO league_events (match_id, kind, at, by_name, from_text, to_text, note) VALUES (?, 'score', ?, ?, NULL, ?, '')", [m.id, `${m.startAt.slice(0, 10)} 22:00:00`, lg.fullName, `${home}-${away}`]);
        scored += 1;
      }
    }
  }
  summary.leagueScores = scored;
}

/** Sau khi nạp mẫu từ đầu: ghi dấu đã làm cho những gì seeder vừa dựng, để lượt làm mới đầu tiên không dựng trùng. */
async function recordSeeded(tx) {
  const today = clock.today();
  const mark = (kind, key, date) => tx.query('INSERT IGNORE INTO sample_runs (kind, seed_key, target_date, created_at) VALUES (?, ?, ?, ?)', [kind, key, date, clock.now()]);
  const bookings = readMock('bookings');
  for (let d = 0; d <= RULES.bookingWindowDays; d += 1) await mark('crowd', 'all', addDays(today, d));
  for (const t of bookings.bookings) if (t.transfer) { await mark('booking', t.key, addDays(today, t.day)); await mark('transfer', t.key, addDays(today, t.day)); }
  for (const [i, s] of readMock('matches').matches.entries()) await mark('match', `m${i}`, addDays(today, s.day));
  for (const [i, s] of readMock('requests').requests.entries()) await mark('request', `r${i}`, addDays(today, s.day));
}

class DryRun extends Error {}

/**
 * Chạy một lượt, chia thành các phần, mỗi phần MỘT transaction riêng (khóa ngắn, người thật đặt sân không phải chờ cả lượt; một phần hỏng thì
 * các phần khác vẫn ghi và lượt chạy kế tiếp làm lại đúng phần đó vì dấu đã làm nằm cùng transaction). dryRun: làm hết trong MỘT transaction
 * rồi hoàn tác, chỉ trả số liệu. Trả số dòng đã ghi, số mục bỏ qua vì đã làm, số va chạm ô với người thật và danh sách phần lỗi.
 */
async function refreshSamples({ dryRun = false } = {}) {
  await db.query(ENSURE_TABLE);
  const summary = { settledNotices: 0, desk: 0, demoBooking: 0, paidAtVenue: 0, played: 0, leagueScores: 0, crowd: 0, templates: 0, matches: 0, requests: 0, transfers: 0, reviews: 0, skippedAlreadyDone: 0, collisions: 0, errors: [], dryRun };
  const parts = [
    ['điểm danh', (tx, ids) => markPlayed(tx, ids, summary)],
    ['tỉ số giải', (tx, ids) => scoreLeagues(tx, ids, summary)],
    ['đám đông và đơn mẫu', async (tx, ids, job) => { const b = await seedBookings(tx, job); summary.crowd += b.crowd; summary.templates += b.templates; summary.collisions += b.collisions; }],
    ['đơn chờ duyệt ở sân mặc định', async (tx, ids, job) => { summary.desk += (await topUpPending(tx, job)).desk; }],
    ['đơn sắp tới của khách demo', async (tx, ids, job) => { summary.demoBooking += (await keepDemoCustomerBooking(tx, { ownerOk: job.ownerOk, isSample: (id) => ids.has(id) })).demoBooking; }],
    ['kèo', async (tx, ids, job) => { summary.matches += (await seedMatches(tx, job)).matches; }],
    ['nhu cầu', async (tx, ids, job) => { summary.requests += (await seedRequests(tx, job)).requests; }],
    ['pass', async (tx, ids, job) => { summary.transfers += (await seedTransfers(tx, job)).transfers; }],
    ['đánh giá sân', async (tx, ids, job) => { summary.reviews += (await seedReviews(tx, job)).reviews; }],
    ['thông báo cũ', async (tx, ids) => { summary.settledNotices += await settleStale(tx, publicSampleIds(ids)); }],
  ];
  const run = async (tx, part) => {
    const ids = await sampleUsers(tx);
    if (!ids.size) return;
    const gate = async (kind, key, date) => {
      const r = await tx.query('INSERT IGNORE INTO sample_runs (kind, seed_key, target_date, created_at) VALUES (?, ?, ?, ?)', [kind, key, date, clock.now()]);
      if (r.affectedRows !== 1) summary.skippedAlreadyDone += 1;
      return r.affectedRows === 1;
    };
    await part(tx, ids, { gate, ownerOk: (ownerId) => ids.has(ownerId) });
  };
  if (dryRun) {
    try {
      await withTransaction(async (tx) => {
        for (const [, part] of parts) await run(tx, part);
        throw new DryRun();
      });
    } catch (err) {
      if (!(err instanceof DryRun)) throw err;
    }
    return summary;
  }
  for (const [name, part] of parts) {
    // Mỗi phần tự tính lại số liệu của mình: chỉ cộng khi transaction của phần đó đã commit.
    const before = JSON.stringify(summary);
    try {
      await withTransaction((tx) => run(tx, part));
    } catch (err) {
      Object.assign(summary, JSON.parse(before));
      summary.errors.push(`${name}: ${err.code || err.message}`);
    }
  }
  return summary;
}

const describe = (s) => `${s.dryRun ? '[chạy thử, không ghi] ' : ''}Làm mới dữ liệu mẫu: đánh dấu đã đá ${s.played}, tỉ số giải ${s.leagueScores}, đám đông ${s.crowd}, đơn mẫu ${s.templates}, kèo ${s.matches}, nhu cầu ${s.requests}, pass ${s.transfers}; bỏ qua vì đã làm ${s.skippedAlreadyDone}, va chạm ô với người thật ${s.collisions}${s.errors.length ? `; LỖI: ${s.errors.join(', ')}` : ''}.`;

module.exports = { recordSeeded, refreshSamples, describe, ENSURE_TABLE, ATTENDANCE_GRACE_HOURS };
