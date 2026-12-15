// Thư thông báo đặt sân (giữ chỗ, đã nhận tiền, hủy/từ chối), gửi tới email đã xác nhận của khách. Đăng ký bên trong transaction của thao tác
// nhưng chỉ chạy sau khi commit (tx.afterCommit), nên không bao giờ giữ transaction, không bao giờ gửi cho thao tác bị rollback,
// và lỗi mail không đổi kết quả thao tác. Thông báo trong web vẫn là nguồn chính; thư là bản sao.
const { db } = require('../db');
const mail = require('../mail/embedded');

/** b: { id, code, startAt 'YYYY-MM-DD HH:MM:SS', price, userId }. extra: { deadline: 'HH:MM' } | { refund: số tiền }. cause: ai hủy ('customer'|'owner'|'admin'|'rejected'), chỉ cho thư hủy. */
function mailNotice(tx, b, type, extra = {}, cause) {
  if (b.userId == null) return; // lịch chủ sân thêm tay: không có tài khoản
  tx.afterCommit(async () => {
    const svc = mail.current();
    if (!svc) return;
    const u = await db.one('SELECT email, email_verified_at FROM users WHERE id = ?', [b.userId]);
    if (!u?.email || !u.emailVerifiedAt) return;
    // Chi tiết sân lấy từ DB tại đây (không từ client); chữ của chủ sân/khách chỉ vào thư qua đường trong tiến trình này.
    const d = await db.one('SELECT v.name AS venueName, v.address, c.name AS courtName, b.pay_method AS payMethod FROM bookings b JOIN venues v ON v.id = b.venue_id JOIN courts c ON c.id = b.court_id WHERE b.id = ?', [b.id]);
    svc.notice(type, u.email, {
      bookingCode: b.code,
      startAt: String(b.startAt).slice(0, 16).replace(' ', 'T'),
      amount: Math.max(0, Math.min(100000000, Math.round(Number(b.price)))),
      link: `/booking.html?id=${b.id}`,
      ...extra,
    }, d ? { ...d, ...(cause ? { cause } : {}) } : undefined);
  });
}

module.exports = { mailNotice };
