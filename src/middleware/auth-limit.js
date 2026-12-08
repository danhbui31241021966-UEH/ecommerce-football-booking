// Giới hạn đăng ký và đăng nhập, ba lớp, đều trong bộ nhớ của tiến trình (mất khi khởi động lại):
//  1. Theo IP: mọi lượt đăng ký + đăng nhập (kể cả thành công) dùng chung một bộ đếm. Mặc định rộng vì cả lớp có thể chung một IP.
//  2. Theo cặp (định danh, IP): chỉ lượt thất bại được tính. Kẻ gõ sai chỉ khóa được chính mạng của mình, không khóa chủ tài khoản ở mạng khác.
//  3. Theo riêng định danh: trần cao hơn nhiều, chặn dò mật khẩu từ nhiều IP.
//  Định danh = SĐT hoặc email đã chuẩn hóa, đếm theo chữ nhập vào chứ không theo việc tài khoản có tồn tại, nên 429 không lộ tài khoản nào đã đăng ký.
//  Tài khoản mẫu có mật khẩu công khai (trừ quản trị) không bị khóa theo lượt sai; giới hạn theo IP vẫn áp.
// Ngưỡng: AUTH_IP_LIMIT (300/15 phút/IP), AUTH_FAILED_LIMIT (10 lượt sai/15 phút/cặp), AUTH_IDENTIFIER_LIMIT (60 lượt sai/15 phút/định danh).
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;
const { db } = require('../db');
const { isPublicSampleAccount } = require('../services/sampleAccounts');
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

const skipFailures = async (req) => {
  const id = identifierKey(req);
  return !id || isPublicSampleAccount(db, id);
};
const failures = { ...common, skipSuccessfulRequests: true, skip: skipFailures, validate: { keyGeneratorIpFallback: false } };

const perPairFailures = rateLimit({
  ...failures,
  limit: config.authLimits.failedMax,
  keyGenerator: (req) => `${identifierKey(req)}|${ipKeyGenerator(req.ip)}`,
  handler: reject((m) => `Số điện thoại hoặc email này đã nhập sai mật khẩu quá nhiều lần từ mạng của bạn. Thử lại sau ${m} phút.`),
});

const perIdentifierFailures = rateLimit({
  ...failures,
  limit: config.authLimits.identifierMax,
  keyGenerator: identifierKey,
  handler: reject((m) => `Số điện thoại hoặc email này đã bị nhập sai mật khẩu quá nhiều lần từ nhiều nơi. Thử lại sau ${m} phút.`),
});

module.exports = { perIp, perPairFailures, perIdentifierFailures, identifierKey };
