// Chuông thông báo của tài khoản mẫu. Mỗi tài khoản chỉ để chưa đọc vài thông báo mới nhất; còn lại là đã đọc.
// Bản mock (js/api-mock.js) dùng cùng con số KEEP.
const { vnToMs, msToVn } = require('../lib/time');

const SAMPLE_UNREAD_KEEP = 5;
const STALE_HOURS = 6; // lượt làm mới chỉ đánh dấu đã đọc thông báo cũ hơn mốc này

const RANKED = `SELECT id, user_id, booking_id, created_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn FROM notifications WHERE is_read = 0`;

/** Sau khi nạp mẫu từ đầu (chưa có người thật): mỗi tài khoản giữ chưa đọc `keep` thông báo mới nhất. */
async function settleAfterInit(tx, keep = SAMPLE_UNREAD_KEEP) {
  await tx.query(`UPDATE notifications SET is_read = 1 WHERE id IN (SELECT id FROM (${RANKED}) ranked WHERE rn > ?)`, [keep]);
}

/**
 * Lượt làm mới hằng giờ trên DB có người thật: tài khoản mẫu chỉ giữ chưa đọc `keep` thông báo mới nhất, phần cũ hơn STALE_HOURS giờ vượt số đó thì đã đọc,
 * để thông báo do bộ quét sinh ra trên dữ liệu mẫu (kèo/báo giá/pass quá hạn...) không dồn theo ngày. KHÔNG bao giờ đụng thông báo gắn với đơn của người
 * KHÔNG phải tài khoản mẫu (khách thật đặt sân của chủ sân mẫu, chủ sân demo chưa xem). Thông báo không gắn đơn (báo giá, kèo, danh sách chờ) cũ hơn mốc và vượt số
 * giữ lại bị coi là của dữ liệu mẫu: đây là giới hạn đã biết, thông báo không gắn đơn của người thật cũng bị đánh dấu nếu quá cũ và chủ sân mẫu chưa mở chuông.
 */
async function settleStale(tx, sampleIds, now, keep = SAMPLE_UNREAD_KEEP) {
  const staleBefore = msToVn(vnToMs(now) - STALE_HOURS * 3600000);
  const r = await tx.query(
    `UPDATE notifications SET is_read = 1 WHERE id IN (SELECT id FROM (
       SELECT k.id FROM (${RANKED}) k LEFT JOIN bookings b ON b.id = k.booking_id
        WHERE k.rn > ? AND k.user_id IN (?) AND k.created_at < ? AND (k.booking_id IS NULL OR b.user_id IN (?))) x)`,
    [keep, [...sampleIds], staleBefore, [...sampleIds]],
  );
  return r.affectedRows;
}

module.exports = { SAMPLE_UNREAD_KEEP, settleAfterInit, settleStale };
