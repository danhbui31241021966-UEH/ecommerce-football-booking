// Mail gửi trong tiến trình Express (src/mail/service.js): không cần CSDL.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createMailService, MailError } = require('../src/mail/service');
const tokens = require('../src/mail/token');
const { loadEmbeddedConfig } = require('../src/mail/config');

const SECRET = 's'.repeat(40);
const cfg = (over = {}) => ({ secret: SECRET, publicOrigin: 'https://ggo.example', from: 'GGO <x@y.z>', limits: { dailyCap: 400, dailyVerifyCap: 250 }, ipVerifyPerHour: 120, workers: 5, ...over });
const sink = (delay = 0, fail = false) => {
  const sent = [];
  return { sent, send: async (m) => { if (delay) await new Promise((r) => setTimeout(r, delay)); if (fail) throw Object.assign(new Error('x'), { code: 'ECONNECTION' }); sent.push(m); } };
};
const GOOD = { bookingCode: 'BK12345', startAt: '2026-12-01T18:30', amount: 300000, link: '/booking.html?id=12' };
const codeOf = (fn) => { try { fn(); } catch (e) { return e instanceof MailError ? e.code : `other:${e.message}`; } return null; };

test('xác nhận: token gắn uid và email, đọc lại đúng; sai chữ ký, hết hạn, sai mục đích đều bị từ chối', async () => {
  let t = 1_800_000_000_000;
  const tr = sink(); const s = createMailService({ config: cfg(), transport: tr, now: () => t });
  s.sendVerify({ userId: 7, email: 'An@Test.vn', ip: '1.1.1.1' });
  await s.idle();
  assert.equal(tr.sent.length, 1);
  assert.equal(tr.sent[0].to, 'an@test.vn');
  const tok = /verify-email\.html\?t=([A-Za-z0-9_.-]+)/.exec(tr.sent[0].text)[1];
  assert.deepEqual(s.readToken(tok), { userId: 7, email: 'an@test.vn' });
  assert.equal(codeOf(() => s.readToken(`${tok.split('.')[0]}.AAAA`)), 'invalid');
  assert.equal(codeOf(() => s.readToken(tokens.issueProof(SECRET, 'an@test.vn', () => t))), 'invalid'); // proof của service mail cũ không dùng được
  assert.equal(codeOf(() => s.readToken(tokens.issueVerify(SECRET, 'an@test.vn', 'rid', () => t))), 'invalid');
  t += 25 * 3600 * 1000;
  assert.equal(codeOf(() => s.readToken(tok)), 'expired');
  const other = createMailService({ config: cfg({ secret: 'z'.repeat(40) }), transport: tr, now: () => t - 25 * 3600 * 1000 });
  assert.equal(codeOf(() => other.readToken(tok)), 'invalid');
  assert.ok(!/test%|token=/.test(JSON.stringify(s.stats())));
});

test('lớp học: 60 tài khoản chung một IP gửi gần như cùng lúc, transport chậm 1 giây: không ai bị lỗi và cả 60 thư đều ra', { timeout: 60000 }, async () => {
  const tr = sink(1000); const s = createMailService({ config: cfg(), transport: tr });
  const t0 = Date.now();
  for (let i = 0; i < 60; i += 1) s.sendVerify({ userId: 100 + i, email: `hs${i}@lop.edu.vn`, ip: '10.0.0.1' }); // không ném
  assert.ok(Date.now() - t0 < 500, 'yêu cầu phải trả lời ngay, không chờ SMTP');
  await s.idle();
  assert.equal(tr.sent.length, 60);
  assert.equal(new Set(tr.sent.map((m) => m.to)).size, 60);
  assert.equal(s.stats().failed, 0);
});

test('giới hạn: theo tài khoản, theo người nhận (gmail bỏ chấm và +tag), theo IP, trần ngày xác nhận', async () => {
  const s = createMailService({ config: cfg(), transport: sink() });
  for (let i = 0; i < 4; i += 1) s.sendVerify({ userId: 1, email: `a${i}@x.vn`, ip: '2.2.2.2' });
  assert.equal(codeOf(() => s.sendVerify({ userId: 1, email: 'a9@x.vn', ip: '2.2.2.2' })), 'rate_limited'); // 4/giờ/tài khoản
  s.sendVerify({ userId: 10, email: 'b.c+1@gmail.com', ip: '3.3.3.3' });
  s.sendVerify({ userId: 11, email: 'bc+2@gmail.com', ip: '3.3.3.4' });
  s.sendVerify({ userId: 12, email: 'b.c@googlemail.com', ip: '3.3.3.5' });
  assert.equal(codeOf(() => s.sendVerify({ userId: 13, email: 'bc@gmail.com', ip: '3.3.3.6' })), 'rate_limited'); // 3/giờ/người nhận
  const ip = createMailService({ config: cfg({ ipVerifyPerHour: 5 }), transport: sink() });
  for (let i = 0; i < 5; i += 1) ip.sendVerify({ userId: 200 + i, email: `c${i}@x.vn`, ip: '4.4.4.4' });
  assert.equal(codeOf(() => ip.sendVerify({ userId: 300, email: 'c9@x.vn', ip: '4.4.4.4' })), 'rate_limited');
  ip.sendVerify({ userId: 301, email: 'c9@x.vn', ip: '4.4.4.5' }); // IP khác vẫn được
  const cap = createMailService({ config: cfg({ limits: { dailyCap: 6, dailyVerifyCap: 3 }, ipVerifyPerHour: 100 }), transport: sink() });
  for (let i = 0; i < 3; i += 1) cap.sendVerify({ userId: 400 + i, email: `d${i}@x.vn`, ip: '5.5.5.5' });
  assert.equal(codeOf(() => cap.sendVerify({ userId: 410, email: 'd9@x.vn', ip: '5.5.5.5' })), 'daily_cap');
  assert.equal(codeOf(() => s.sendVerify({ userId: 500, email: 'không-phải-email', ip: '1.1.1.1' })), 'invalid');
});

test('SMTP lỗi: yêu cầu vẫn được nhận, lỗi được đếm và ghi mã (không ghi nội dung thư hay token)', async () => {
  const logs = [];
  const s = createMailService({ config: cfg(), transport: sink(0, true), log: (m) => logs.push(m) });
  s.sendVerify({ userId: 1, email: 'a@x.vn', ip: '1.1.1.1' });
  s.notice('booking_held', 'a@x.vn', GOOD);
  await s.idle();
  assert.equal(s.stats().failed, 2);
  assert.equal(s.stats().lastError, 'ECONNECTION');
  assert.ok(logs.every((l) => /^send_failed code=ECONNECTION$/.test(l)), logs.join('|'));
});

test('thông báo: dữ liệu sai bị bỏ, đúng thì gửi một thư không có chữ tự do; hàng đợi đầy thì bỏ thông báo và báo lỗi cho thư xác nhận', async () => {
  const tr = sink(); const s = createMailService({ config: cfg(), transport: tr });
  s.notice('booking_held', 'a@x.vn', { ...GOOD, tenSan: 'chữ lạ' }); // trường lạ
  s.notice('booking_paid', 'a@x.vn', GOOD);
  await s.idle();
  assert.equal(tr.sent.length, 1);
  assert.match(tr.sent[0].subject, /BK12345/);
  const slow = sink(30); const q = createMailService({ config: cfg({ workers: 1 }), transport: slow });
  let accepted = 0;
  for (let i = 0; i < 260; i += 1) { try { q.sendVerify({ userId: 1000 + i, email: `q${i}@x.vn`, ip: `9.9.${i >> 8}.${i & 255}` }); accepted += 1; } catch (e) { assert.equal(e.code, 'unavailable'); } }
  assert.ok(accepted < 260 && accepted >= 200, `nhận ${accepted}`);
  q.notice('booking_paid', 'zz@x.vn', GOOD);
  assert.ok(q.stats().dropped >= 1);
});

test('cấu hình: không đặt MAIL_TRANSPORT thì mail tắt; thiếu bí mật hay origin sai thì không khởi động', () => {
  assert.equal(loadEmbeddedConfig({}), null);
  const base = { MAIL_TRANSPORT: 'capture', MAIL_TOKEN_SECRET: SECRET, MAIL_PUBLIC_ORIGIN: 'https://ggo.example', MAIL_CAPTURE_DIR: 'out' };
  assert.equal(loadEmbeddedConfig(base).ipVerifyPerHour, 120);
  assert.throws(() => loadEmbeddedConfig({ ...base, MAIL_TOKEN_SECRET: 'ngan' }), /MAIL_TOKEN_SECRET/);
  assert.throws(() => loadEmbeddedConfig({ ...base, MAIL_PUBLIC_ORIGIN: '' }), /MAIL_PUBLIC_ORIGIN/);
  assert.throws(() => loadEmbeddedConfig({ ...base, MAIL_PUBLIC_ORIGIN: 'https://ggo.example/x' }), /MAIL_PUBLIC_ORIGIN/);
  assert.throws(() => loadEmbeddedConfig({ ...base, NODE_ENV: 'production' }), /capture/);
  assert.throws(() => loadEmbeddedConfig({ ...base, MAIL_TRANSPORT: 'smtp', NODE_ENV: 'production', MAIL_PUBLIC_ORIGIN: 'http://ggo.example' }), /https/);
});
