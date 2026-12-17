// Đánh giá sân bằng sao (1-5). Chỉ khách có đơn ĐÃ ĐÁ của chính mình mới đánh giá, mỗi đơn một lần (UNIQUE booking_id ở DB).
// Điểm trung bình và số lượt không lưu sẵn: tính lúc đọc từ venue_reviews theo venue_id để không bao giờ lệch.
const { db, isDuplicate } = require('../db');
const clock = require('../clock');
const { badRequest, conflict, notFound } = require('../utils/errors');

const COMMENT_MAX = 500;

/** Tên hiển thị công khai: giữ họ, rút gọn phần còn lại thành chữ cái đầu ("Lê Minh Khách" -> "Lê M. K."). Không lộ họ tên đầy đủ. */
function shortName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Khách';
  if (parts.length === 1) return parts[0];
  return [parts[0], ...parts.slice(1).map((p) => `${[...p][0].toUpperCase()}.`)].join(' ');
}

/** Trung bình một chữ số thập phân, làm tròn lên ở .05 bằng số nguyên (bản mock dùng đúng công thức này). */
const averageOf = (sum, count) => (count ? Math.floor((20 * sum + count) / (2 * count)) / 10 : null);

/** Map venueId -> { ratingAverage, ratingCount } bằng MỘT truy vấn GROUP BY; sân chưa có lượt nào không có trong map. */
async function ratingsFor(conn = db, venueId = null) {
  const rows = await conn.query(`SELECT venue_id, COUNT(*) AS n, SUM(stars) AS total FROM venue_reviews ${venueId ? 'WHERE venue_id = ?' : ''} GROUP BY venue_id`, venueId ? [venueId] : []);
  return new Map(rows.map((r) => [r.venueId, { ratingAverage: averageOf(Number(r.total), Number(r.n)), ratingCount: Number(r.n) }]));
}
const ratingOf = (map, venueId) => map.get(venueId) || { ratingAverage: null, ratingCount: 0 };

function parseReview(body) {
  const stars = Number(body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw badRequest('Số sao phải là số nguyên từ 1 đến 5');
  const raw = body?.comment;
  if (raw != null && typeof raw !== 'string') throw badRequest('Nhận xét không hợp lệ');
  const comment = (raw || '').trim();
  if (comment.length > COMMENT_MAX) throw badRequest(`Nhận xét tối đa ${COMMENT_MAX} ký tự`);
  return { stars, comment };
}

/** Khách đánh giá đơn của mình. Đơn người khác coi như không tồn tại; đơn chưa đá xong bị từ chối. */
async function createReview(user, bookingId, body) {
  const { stars, comment } = parseReview(body);
  const b = await db.one('SELECT id, user_id, venue_id, status FROM bookings WHERE id = ?', [bookingId]);
  if (!b || b.userId !== user.id) throw notFound('Không tìm thấy lịch đặt');
  if (b.status !== 'completed') throw conflict('Chỉ đánh giá được lịch đặt đã đá xong');
  const now = clock.now();
  try {
    const r = await db.query('INSERT INTO venue_reviews (booking_id, venue_id, user_id, stars, comment, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [b.id, b.venueId, user.id, stars, comment, now, now]);
    return { id: r.insertId, bookingId: b.id, venueId: b.venueId, stars, comment, createdAt: now };
  } catch (err) {
    if (isDuplicate(err)) throw conflict('Lịch đặt này đã được đánh giá rồi');
    throw err;
  }
}

/** Đánh giá của đơn (cho khách xem đơn của mình), hoặc null. */
const reviewOfBooking = (bookingId) => db.one('SELECT id, stars, comment, created_at FROM venue_reviews WHERE booking_id = ?', [bookingId]);

/** Nhận xét mới nhất của một sân, tên người đánh giá đã rút gọn. */
async function listReviews(venueId, { limit = 20, offset = 0 } = {}) {
  const rows = await db.query(
    `SELECT r.id, r.stars, r.comment, r.created_at, u.full_name FROM venue_reviews r JOIN users u ON u.id = r.user_id
      WHERE r.venue_id = ? ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`,
    [venueId, limit, offset],
  );
  const stat = ratingOf(await ratingsFor(db, venueId), venueId);
  return { ...stat, items: rows.map((r) => ({ id: r.id, stars: r.stars, comment: r.comment, authorName: shortName(r.fullName), createdAt: r.createdAt })) };
}

module.exports = { shortName, averageOf, ratingsFor, ratingOf, createReview, reviewOfBooking, listReviews, COMMENT_MAX };
