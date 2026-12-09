// Xác minh email của chính người đang đăng nhập. Trạng thái nằm trong users.email_verified_at (đổi email thì về NULL).
// Link trong thư là token ký gắn uid + email, mở được ở máy khác khi chưa đăng nhập; chỉ xác minh nếu email của tài khoản vẫn đúng email trong token.
const express = require('express');
const { db, isDuplicate } = require('../db');
const clock = require('../clock');
const v = require('../utils/validate');
const { HttpError, conflict } = require('../utils/errors');
const mail = require('../mail/embedded');
const { MailError } = require('../mail/service');
const { assertNotShared, isShared } = require('../services/sharedAccounts');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

const STATUS = { invalid: 400, expired: 400, changed: 400, rate_limited: 429, daily_cap: 503, unavailable: 503 };
const MESSAGE = {
  invalid: 'Liên kết xác nhận không hợp lệ',
  expired: 'Liên kết xác nhận đã hết hạn',
  changed: 'Email của tài khoản đã được đổi sau khi gửi liên kết này',
  rate_limited: 'Gửi mail quá nhanh, vui lòng thử lại sau',
  daily_cap: 'Hôm nay hệ thống đã gửi đủ số mail cho phép',
  unavailable: 'Tạm thời chưa gửi được mail',
};
const toHttp = (code, retryAfter) => Object.assign(new HttpError(STATUS[code] || 503, MESSAGE[code] || MESSAGE.unavailable), { code, retryAfter });

const service = () => {
  const s = mail.current();
  if (!s) throw toHttp('unavailable');
  return s;
};
async function guarded(fn) {
  try { return await fn(); } catch (e) { throw e instanceof MailError ? toHttp(e.code, e.retryAfter) : e; }
}

const stateOf = (u) => ({ email: u.email ?? null, fullName: u.fullName, verified: !!(u.email && u.emailVerifiedAt), requestId: null });
const fresh = (id) => db.one('SELECT id, full_name, email, email_verified_at FROM users WHERE id = ?', [id]);

router.get('/', async (req, res) => {
  if (!req.user) return res.json({ email: null, fullName: '', verified: false, requestId: null });
  // `shared`: tài khoản demo dùng chung, để trang Tài khoản không mời đổi email / gửi mail xác nhận (server từ chối các thao tác đó).
  res.json({ ...stateOf(await fresh(req.user.id)), shared: await isShared(req.user) });
});

router.put('/', requireRole(), async (req, res) => {
  await assertNotShared(req.user);
  const svc = service();
  const email = v.email(req.body?.email);
  const cur = await fresh(req.user.id);
  if (String(cur.email || '').toLowerCase() !== email) {
    try {
      await db.query('UPDATE users SET email = ?, email_verified_at = NULL WHERE id = ?', [email, req.user.id]);
    } catch (err) {
      if (isDuplicate(err, 'uq_user_email')) throw Object.assign(conflict('Email này đã được đăng ký'), { field: 'email' });
      throw err;
    }
  }
  const u = await fresh(req.user.id);
  if (!u.emailVerifiedAt) await guarded(async () => svc.sendVerify({ userId: u.id, email: u.email, ip: req.ip }));
  res.json(stateOf(u));
});

router.post('/send', requireRole(), async (req, res) => {
  await assertNotShared(req.user);
  const svc = service();
  const u = await fresh(req.user.id);
  if (!u.email) throw Object.assign(new HttpError(400, 'Chưa có email'), { field: 'email' });
  if (!u.emailVerifiedAt) await guarded(async () => svc.sendVerify({ userId: u.id, email: u.email, ip: req.ip }));
  res.json(stateOf(u));
});

// Công khai: token là chứng cứ. Bấm lại (hoặc bộ quét link) vẫn 200.
router.post('/confirm', async (req, res) => {
  const svc = service();
  const { userId, email } = await guarded(async () => svc.readToken(req.body?.t));
  const u = await fresh(userId);
  if (!u || String(u.email || '').toLowerCase() !== email) throw toHttp('changed');
  if (!u.emailVerifiedAt) await db.query('UPDATE users SET email_verified_at = ? WHERE id = ? AND email = ? AND email_verified_at IS NULL', [clock.now(), u.id, u.email]);
  res.json({ email });
});

module.exports = router;
