// Mail gửi ngay trong tiến trình Express: thư xác nhận email (đồng bộ, người dùng cần biết gửi được hay không) và thư thông báo đặt sân
// (nối đuôi hàng đợi, chạy sau khi transaction đã commit). Dùng lại token, mẫu thư, kiểm dạng dữ liệu, giới hạn của service mail;
// trạng thái xác minh nằm trong bảng users, không giữ gì trong bộ nhớ ngoài các bộ đếm giới hạn.
const tokens = require('./token');
const { SlidingLimiter, consume } = require('./limiter');
const { email: parseEmail, rcptKey, notifyData } = require('./validate');
const templates = require('./templates');

const H = 3600 * 1000;
const DAY = 24 * H;
const QUEUE_MAX = 200;
const PURPOSE = 'email-confirm';

class MailError extends Error {
  constructor(code, retryAfter) {
    super(code);
    this.code = code; // rate_limited | daily_cap | unavailable | invalid | expired | changed
    this.retryAfter = retryAfter;
  }
}

function createMailService({ config, transport, now = Date.now, log = () => {} }) {
  const lim = (max, windowMs, extra = {}) => new SlidingLimiter({ max, windowMs, now, ...extra });
  const ipVerify = lim(config.ipVerifyPerHour, H, { evictOldest: true });
  // Theo tài khoản yêu cầu: một tài khoản đổi email liên tục không rải được mỗi địa chỉ một thư tới trần ngày.
  const acctVerifyHour = lim(4, H); const acctVerifyDay = lim(10, DAY);
  const rcptVerifyHour = lim(3, H); const rcptVerifyDay = lim(8, DAY);
  const rcptNotifyHour = lim(10, H); const rcptNotifyDay = lim(30, DAY);
  const daily = lim(config.limits.dailyCap, DAY, { maxKeys: 1 });
  const dailyVerify = lim(config.limits.dailyVerifyCap, DAY, { maxKeys: 1 });
  const dailyNotify = lim(config.limits.dailyCap - config.limits.dailyVerifyCap, DAY, { maxKeys: 1 });

  // Hạn mức tổng trước, rồi giới hạn từng bên; qua hết mới ghi cả hai. Ném MailError nếu bị chặn.
  function reserve(checks, part) {
    const dw = Math.max(daily.wait('all'), part.wait('all'));
    if (dw) throw new MailError('daily_cap', dw);
    const w = consume(checks);
    if (w) throw new MailError('rate_limited', w);
    daily.record('all');
    part.record('all');
  }

  // Hàng đợi gửi dùng chung cho thư xác nhận và thông báo: vài kết nối SMTP song song, có trần độ dài. Việc kiểm hợp lệ và giới hạn
  // làm ngay trong request (lỗi tới tay người dùng); việc gửi thật chạy nền, nên một lớp 60 người đăng ký cùng lúc không phải ngồi chờ SMTP.
  const stats = { sent: 0, failed: 0, dropped: 0, lastError: null };
  const queue = []; let running = 0; let idleWaiters = [];
  const WORKERS = config.workers || 5;
  const settle = () => { if (!queue.length && !running) { const w = idleWaiters; idleWaiters = []; w.forEach((f) => f()); } };
  function pump() {
    while (running < WORKERS && queue.length) {
      const msg = queue.shift(); running += 1;
      Promise.resolve().then(() => transport.send({ from: config.from, ...msg })).then(() => { stats.sent += 1; }, (e) => {
        stats.failed += 1; stats.lastError = e && e.code ? String(e.code) : 'unknown'; log(`send_failed code=${stats.lastError}`);
      }).finally(() => { running -= 1; pump(); settle(); });
    }
  }
  function enqueue(msg) {
    if (queue.length >= QUEUE_MAX) { stats.dropped += 1; log('send_dropped queue_full'); return false; }
    queue.push(msg); pump(); return true;
  }

  /** Nhận yêu cầu gửi thư xác nhận: kiểm dạng và giới hạn ngay (ném MailError), rồi xếp hàng gửi nền. */
  function sendVerify({ userId, email, ip }) {
    const to = parseEmail(email);
    if (!to) throw new MailError('invalid');
    if (queue.length >= QUEUE_MAX) throw new MailError('unavailable');
    reserve([
      { limiter: acctVerifyHour, key: String(userId) }, { limiter: acctVerifyDay, key: String(userId) },
      { limiter: ipVerify, key: String(ip || 'unknown') }, { limiter: rcptVerifyHour, key: rcptKey(to) }, { limiter: rcptVerifyDay, key: rcptKey(to) },
    ], dailyVerify);
    const t = tokens.issue(config.secret, { purpose: PURPOSE, uid: userId, email: to, exp: Math.floor(now() / 1000) + tokens.VERIFY_TTL });
    enqueue({ to, ...templates.verifyEmail({ url: `${config.publicOrigin}/verify-email.html?t=${t}` }) });
  }

  /** Đọc token xác nhận: { userId, email } hoặc ném MailError('invalid' | 'expired'). Việc đối chiếu với email hiện tại của tài khoản do nơi gọi làm. */
  function readToken(t) {
    const r = tokens.verifyToken(config.secret, t, PURPOSE, now);
    if (!r.ok) throw new MailError(r.reason);
    if (!Number.isSafeInteger(r.payload.uid)) throw new MailError('invalid');
    return { userId: r.payload.uid, email: r.payload.email };
  }

  // Thông báo: không chờ, không ném. Đầy hàng đợi hoặc hết giới hạn thì bỏ thư (thông báo trong web vẫn có).
  // detail: chỉ nơi gọi trong tiến trình (đọc từ DB) được truyền; đường HTTP của ggo-mail không có tham số này.
  function notice(type, to, rawData, detail) {
    try {
      const d = notifyData(type, rawData);
      const addr = parseEmail(to);
      if (!d.ok || !addr) { log('notice_skipped invalid_data'); return; }
      reserve([{ limiter: rcptNotifyHour, key: rcptKey(addr) }, { limiter: rcptNotifyDay, key: rcptKey(addr) }], dailyNotify);
      enqueue({ to: addr, ...templates.booking(type, d.data, `${config.publicOrigin}${d.data.link}`, detail) });
    } catch (e) { if (!(e instanceof MailError)) log('notice_failed'); }
  }

  /** Chờ hàng đợi trống (test, tắt server). */
  const idle = () => new Promise((resolve) => { if (!queue.length && !running) resolve(); else idleWaiters.push(resolve); });

  return { sendVerify, readToken, notice, idle, stats: () => ({ ...stats, queued: queue.length + running }), config };
}

module.exports = { createMailService, MailError, PURPOSE };
