// Chuông thông báo của tài khoản mẫu. Mỗi tài khoản chỉ để chưa đọc vài thông báo mới nhất; còn lại là đã đọc.
// Bản mock (js/api-mock.js) dùng cùng con số KEEP.

const SAMPLE_UNREAD_KEEP = 5;

const RANKED = `SELECT id, user_id, booking_id, created_at, ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY created_at DESC, id DESC) AS rn FROM notifications WHERE is_read = 0`;

/** Sau khi nạp mẫu từ đầu (chưa có người thật): mỗi tài khoản giữ chưa đọc `keep` thông báo mới nhất. */
async function settleAfterInit(tx, keep = SAMPLE_UNREAD_KEEP) {
  await tx.query(`UPDATE notifications SET is_read = 1 WHERE id IN (SELECT id FROM (${RANKED}) ranked WHERE rn > ?)`, [keep]);
}

/**
 * Lượt làm mới hằng giờ: tài khoản mẫu có mật khẩu công khai (ai cũng đăng nhập được, trạng thái đã đọc vốn dùng chung) được đưa về tối đa `keep` chưa đọc,
 * giữ `keep` thông báo mới nhất, không xét tuổi hay đơn gắn kèm. Người dùng tự đăng ký không nằm trong `publicIds` nên không bao giờ bị đụng tới thông báo.
 * Giữa hai lượt chuông vẫn có thể leo lên khi nhiều người cùng dùng một tài khoản.
 */
async function settleStale(tx, publicIds, keep = SAMPLE_UNREAD_KEEP) {
  if (!publicIds.size) return 0;
  const r = await tx.query(
    `UPDATE notifications SET is_read = 1 WHERE id IN (SELECT id FROM (SELECT k.id FROM (${RANKED}) k WHERE k.rn > ? AND k.user_id IN (?)) x)`,
    [keep, [...publicIds]],
  );
  return r.affectedRows;
}

module.exports = { SAMPLE_UNREAD_KEEP, settleAfterInit, settleStale };
