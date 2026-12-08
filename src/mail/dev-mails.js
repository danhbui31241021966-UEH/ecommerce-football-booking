// Chỉ gắn vào router dev (không có ở production): đọc thư đã "gửi" bằng transport capture, để bài kiểm đầu-cuối lấy link xác nhận
// mà không cần hộp thư thật. Có thể lọc theo người nhận (?to=) và theo loại (?subject= chứa chuỗi).
const fs = require('fs');
const path = require('path');
const express = require('express');
const mail = require('./embedded');
const { badRequest } = require('../utils/errors');

const router = express.Router();

router.get('/', (req, res) => {
  const svc = mail.current();
  if (!svc || svc.config.transport !== 'capture') throw badRequest('Mail không chạy ở chế độ capture');
  const dir = svc.config.captureDir;
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  const to = String(req.query.to || '').toLowerCase();
  const sub = String(req.query.subject || '');
  const out = files.map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))
    .filter((m) => (!to || String(m.to).toLowerCase() === to) && (!sub || String(m.subject).includes(sub)))
    .map(({ to: t, subject, text, html, at }) => ({ to: t, subject, text, html, at }));
  res.json({ mails: out });
});

module.exports = router;
