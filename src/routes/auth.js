const express = require('express');
const bcrypt = require('bcryptjs');
const { db, isDuplicate } = require('../db');
const clock = require('../clock');
const v = require('../utils/validate');
const { HttpError, badRequest, conflict, unauthorized, forbidden } = require('../utils/errors');
const { issueToken, ensureToken } = require('../middleware/csrf');
const { perIp, perPairFailures, perIdentifierFailures } = require('../middleware/auth-limit');
const mail = require('../mail/embedded');

const router = express.Router();
router.use('/email', require('./auth-email'));

const publicUser = (u) => u && { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role };

// Đổi session id khi đăng nhập để chống session fixation.
function startSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.userId = userId;
      issueToken(req);
      req.session.save((e) => (e ? reject(e) : resolve()));
    });
  });
}

router.get('/csrf', (req, res) => {
  res.json({ csrfToken: ensureToken(req) });
});

router.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user) });
});

router.post('/register', perIp, async (req, res) => {
  // Gắn tên ô vào lỗi để trang đưa con trỏ tới đúng ô sai (thứ tự kiểm = thứ tự các ô trên form).
  const atField = (field, check) => {
    try {
      return check();
    } catch (err) {
      if (err instanceof HttpError) err.field = field;
      throw err;
    }
  };
  const fullName = atField('fullName', () => v.str(req.body.fullName, 'Họ tên', { min: 2, max: 100 }));
  const rawEmail = String(req.body.email ?? '').trim();
  // Có mail xác nhận thì email bắt buộc (như bản mock); không cấu hình mail thì vẫn tùy chọn.
  if (!rawEmail && mail.current()) throw Object.assign(badRequest('Vui lòng nhập email'), { field: 'email' });
  const email = rawEmail ? atField('email', () => v.email(rawEmail)) : null;
  const phone = atField('phone', () => v.phone(req.body.phone));
  const password = atField('password', () => v.password(req.body.password));
  const hash = await bcrypt.hash(password, 10);
  let id;
  try {
    const r = await db.query(
      "INSERT INTO users (full_name, email, phone, password_hash, role, created_at) VALUES (?, ?, ?, ?, 'customer', ?)",
      [fullName, email, phone, hash, clock.now()],
    );
    id = r.insertId;
  } catch (err) {
    if (isDuplicate(err, 'uq_user_phone')) throw Object.assign(conflict('Số điện thoại này đã được đăng ký'), { field: 'phone' });
    if (isDuplicate(err, 'uq_user_email')) throw Object.assign(conflict('Email này đã được đăng ký'), { field: 'email' });
    if (isDuplicate(err)) throw conflict('Thông tin tài khoản đã được sử dụng');
    throw err;
  }
  await startSession(req, id);
  res.status(201).json({ user: { id, fullName, email, phone, role: 'customer' } });
});

router.post('/login', perIp, perPairFailures, perIdentifierFailures, async (req, res) => {
  const password = String(req.body.password || '');
  const identifier = String(req.body.identifier ?? req.body.email ?? '').trim();
  if (!identifier || !password) throw badRequest('Vui lòng nhập số điện thoại hoặc email và mật khẩu');
  const user = identifier.includes('@')
    ? await db.one('SELECT * FROM users WHERE email = ?', [v.email(identifier)])
    : await db.one('SELECT * FROM users WHERE phone = ?', [v.phone(identifier)]);
  // Cùng một thông báo cho sai thông tin đăng nhập để không lộ tài khoản nào đã đăng ký.
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw unauthorized('Số điện thoại/email hoặc mật khẩu không đúng');
  if (!user.isActive) throw forbidden('Tài khoản đã bị khóa, vui lòng liên hệ quản trị viên');
  await startSession(req, user.id);
  res.json({ user: publicUser(user) });
});

router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('fb.sid');
    res.json({ ok: true });
  });
});

module.exports = { router, publicUser, startSession };
