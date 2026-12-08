// Giới hạn đăng ký và đăng nhập. Hai lớp, cả hai trong bộ nhớ của tiến trình (mất khi khởi động lại):
//  1. Theo IP: mọi lượt đăng ký + đăng nhập (kể cả thành công) dùng chung một bộ đếm. Mặc định rộng vì cả lớp có thể chung một IP.
//  2. Theo định danh đăng nhập (SĐT hoặc email đã chuẩn hóa): chỉ lượt thất bại được tính, lượt đúng không tính. Đếm theo định danh nhập vào,
//     không theo việc tài khoản có tồn tại hay không, nên 429 không lộ tài khoản nào đã đăng ký.
// Ngưỡng đặt bằng AUTH_IP_LIMIT (mặc định 300 lượt/15 phút/IP) và AUTH_FAILED_LIMIT (mặc định 10 lượt sai/15 phút/định danh).
const rateLimit = require('express-rate-limit');
const config = require('../config');
const v = require('../utils/validate');

const minutesLeft = (req) => {
  const reset = req.rateLimit?.resetTime;
  return reset ? Math.max(1, Math.ceil((reset.getTime() - Date.now()) / 60000)) : Math.ceil(config.authLimits.windowMs / 60000);
};

const reject = (text) => (req, res) => {
  const m = minutesLeft(req);
  res.set('Retry-After', String(m * 60));
  res.status(429).json({ error: text(m) });
};

/** Cùng một SĐT/email viết khác chữ hoa, khoảng trắng, +84 thì vào cùng một bộ đếm; nhập sai định dạng thì dùng nguyên văn chữ thường. */
function identifierKey(req) {
  const raw = String(req.body?.identifier ?? req.body?.email ?? '').trim();
  if (!raw) return '';
  try {
    return raw.includes('@') ? v.email(raw) : v.phone(raw);
  } catch {
    return raw.toLowerCase().slice(0, 200);
  }
}

const common = { windowMs: config.authLimits.windowMs, standardHeaders: 'draft-8', legacyHeaders: false };

const perIp = rateLimit({
  ...common,
  limit: config.authLimits.ipMax,
  handler: reject((m) => `Có quá nhiều lượt đăng ký hoặc đăng nhập từ cùng một mạng. Thử lại sau ${m} phút.`),
});

const perIdentifierFailures = rateLimit({
  ...common,
  limit: config.authLimits.failedMax,
  skipSuccessfulRequests: true,
  keyGenerator: identifierKey,
  skip: (req) => !identifierKey(req),
  handler: reject((m) => `Số điện thoại hoặc email này đã nhập sai mật khẩu quá nhiều lần. Thử lại sau ${m} phút.`),
});

module.exports = { perIp, perIdentifierFailures, identifierKey };
