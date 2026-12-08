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
const { seedBookings } = require('../seed/bookings');
const { seedMatches } = require('../seed/matches');
const { seedTransfers } = require('../seed/transfers');
const { seedRequests } = require('../seed/requests');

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

/** Tài khoản mẫu = id VÀ email khớp seed; DB chưa từng nạp mẫu thì id trùng nhưng email khác nên không ai bị tính nhầm. */
async function sampleUsers(conn) {
  const spec = readMock('users').users;
  const rows = await conn.query('SELECT id, email FROM users WHERE id IN (?)', [spec.map((u) => u.id)]);
  const emailOf = new Map(spec.map((u) => [u.id, String(u.email).toLowerCase()]));
  return new Set(rows.filter((r) => String(r.email).toLowerCase() === emailOf.get(r.id)).map((r) => r.id));
}

async function markPlayed(tx, ids, summary) {
  const cutoff = msToVn(clock.nowMs() - ATTENDANCE_GRACE_HOURS * 3600000);
  const rows = await tx.query(
    `SELECT b.id, v.owner_id FROM bookings b JOIN venues v ON v.id = b.venue_id
      WHERE b.status = 'confirmed' AND b.match_id IS NULL AND b.source = 'web' AND b.user_id IN (?) AND v.owner_id IN (?) AND b.end_at <= ?
      ORDER BY b.id`,
    [[...ids], [...ids], cutoff],
  );
  for (const r of rows) {
    await setStatus(tx, r.id, 'completed');
    await addHistory(tx, r.id, 'attendance', { from: 'confirmed', to: 'completed', actor: { id: r.ownerId, role: 'owner' } });
  }
  summary.played = rows.length;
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

/** Chạy một lượt. dryRun: làm hết rồi hoàn tác, chỉ trả số liệu. Trả số dòng đã ghi và số mục bỏ qua vì đã làm rồi. */
async function refreshSamples({ dryRun = false } = {}) {
  await db.query(ENSURE_TABLE);
  const summary = { played: 0, leagueScores: 0, crowd: 0, templates: 0, matches: 0, requests: 0, transfers: 0, skippedAlreadyDone: 0, dryRun };
  try {
    await withTransaction(async (tx) => {
      const ids = await sampleUsers(tx);
      if (!ids.size) return;
      const gate = async (kind, key, date) => {
        const r = await tx.query('INSERT IGNORE INTO sample_runs (kind, seed_key, target_date, created_at) VALUES (?, ?, ?, ?)', [kind, key, date, clock.now()]);
        if (r.affectedRows !== 1) summary.skippedAlreadyDone += 1;
        return r.affectedRows === 1;
      };
      const job = { gate, ownerOk: (ownerId) => ids.has(ownerId) };
      await markPlayed(tx, ids, summary);
      await scoreLeagues(tx, ids, summary);
      const b = await seedBookings(tx, job);
      summary.crowd = b.crowd;
      summary.templates = b.templates;
      summary.matches = (await seedMatches(tx, job)).matches;
      const r = await seedRequests(tx, job);
      summary.requests = r.requests;
      summary.transfers = (await seedTransfers(tx, job)).transfers;
      if (dryRun) throw new DryRun();
    });
  } catch (err) {
    if (!(err instanceof DryRun)) throw err;
  }
  return summary;
}

const describe = (s) => `${s.dryRun ? '[chạy thử, không ghi] ' : ''}Làm mới dữ liệu mẫu: đánh dấu đã đá ${s.played}, tỉ số giải ${s.leagueScores}, đám đông ${s.crowd}, đơn mẫu ${s.templates}, kèo ${s.matches}, nhu cầu ${s.requests}, pass ${s.transfers}; bỏ qua vì đã làm ${s.skippedAlreadyDone}.`;

module.exports = { recordSeeded, refreshSamples, describe, ENSURE_TABLE, ATTENDANCE_GRACE_HOURS };
