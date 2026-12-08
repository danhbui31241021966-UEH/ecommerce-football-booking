// Production trong container sau Traefik: từ chối khởi động khi cấu hình yếu, không cần bí mật nào ở request, nghe mọi giao diện,
// cookie phiên Secure khi proxy báo https, SePay không khóa thì không có webhook. Phần chạy tiến trình thật dùng NODE_ENV=production trên CSDL test.
const test = require('node:test');
const assert = require('node:assert/strict');
const net = require('net');
const { spawn, spawnSync } = require('child_process');
const path = require('path');
const h = require('./helpers');
const { problems } = require('../src/productionCheck');

const STRONG = { SESSION_SECRET: 's'.repeat(40), SEPAY_API_KEY: 'sepay-real-key', DB_PASSWORD: 'real-db-pass' };
const ROOT = path.join(__dirname, '..');

test.after(() => h.closeAll());

test('kiểm cấu hình production: giá trị mẫu, thiếu, quá ngắn; SEPAY_API_KEY không bắt buộc; HOST và PROXY_SECRET không còn là điều kiện', () => {
  assert.deepEqual(problems(STRONG), []);
  assert.deepEqual(problems({ ...STRONG, SEPAY_API_KEY: '' }), []);
  assert.deepEqual(problems({ ...STRONG, SEPAY_API_KEY: undefined }), []);
  assert.deepEqual(problems({ ...STRONG, HOST: '0.0.0.0', PROXY_SECRET: undefined }), []);
  const one = (over, re) => {
    const p = problems({ ...STRONG, ...over });
    assert.equal(p.length >= 1, true, JSON.stringify(over));
    assert.match(p.join('\n'), re, JSON.stringify(over));
  };
  for (const k of ['SESSION_SECRET', 'SEPAY_API_KEY', 'DB_PASSWORD']) one({ [k]: 'change_me_please' }, new RegExp(`${k} vẫn là giá trị mẫu`));
  one({ SESSION_SECRET: 'x'.repeat(31) }, /SESSION_SECRET quá ngắn/);
  assert.deepEqual(problems({ ...STRONG, SESSION_SECRET: 'x'.repeat(32) }), []);
  one({ SESSION_SECRET: '' }, /Thiếu SESSION_SECRET/);
  // DB_PASSWORD rỗng (MySQL local không mật khẩu) không bị coi là mẫu
  assert.deepEqual(problems({ ...STRONG, DB_PASSWORD: '' }), []);
});

/** Chạy src/server.js thật với NODE_ENV=production. DB_PASSWORD giữ nguyên của môi trường test để server thật vào được CSDL test. */
const env = (over) => ({ ...process.env, NODE_ENV: 'production', HOST: undefined, ...STRONG, DB_PASSWORD: process.env.DB_PASSWORD, ...over });

test('tiến trình production từ chối khởi động (thoát mã 1, nói rõ lý do, không mở cổng) khi cấu hình yếu', () => {
  for (const [over, re] of [
    [{ SESSION_SECRET: 'change_me_to_a_long_random_string' }, /SESSION_SECRET vẫn là giá trị mẫu/],
    [{ SEPAY_API_KEY: 'change_me_sepay_api_key' }, /SEPAY_API_KEY vẫn là giá trị mẫu/],
    [{ DB_PASSWORD: 'change_me' }, /DB_PASSWORD vẫn là giá trị mẫu/],
    [{ SESSION_SECRET: 'ngan' }, /SESSION_SECRET quá ngắn/],
  ]) {
    const r = spawnSync(process.execPath, ['src/server.js'], { cwd: ROOT, env: env({ ...over, PORT: '0' }), encoding: 'utf8', timeout: 20000 });
    assert.equal(r.status, 1, `${JSON.stringify(over)} → ${r.status} ${r.stderr}`);
    assert.match(r.stderr, /Không khởi động production/);
    assert.match(r.stderr, re);
    assert.doesNotMatch(r.stdout, /chạy tại/);
  }
});

test('webhook SePay chỉ có khi dựng app lúc đã có khóa: không khóa thì 404 như đường dẫn lạ, có khóa thì 401 với khóa sai', async () => {
  // Có phiên + CSRF hợp lệ: nếu route không được gắn thì mới tới được 404 chung của API (không có CSRF thì 403 trước cả 404).
  const off = await h.startApp({ sepayWebhook: false });
  const on = await h.startApp({ sepayWebhook: true });
  try {
    const a = await off.agent().post('/api/webhooks/sepay', {});
    assert.deepEqual([a.status, a.body], [404, { error: 'API không tồn tại' }]);
    const b = await on.agent().post('/api/webhooks/sepay', {});
    assert.equal(b.status, 401);
  } finally {
    await off.close();
    await on.close();
  }
});

async function freePort() {
  return new Promise((resolve) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function runServer(over) {
  const port = await freePort();
  const child = spawn(process.execPath, ['src/server.js'], { cwd: ROOT, env: env({ PORT: String(port), ...over }), stdio: ['ignore', 'pipe', 'pipe'] });
  const log = { out: '' };
  child.stdout.on('data', (d) => (log.out += d));
  child.stderr.on('data', (d) => (log.out += d));
  for (let i = 0; i < 100 && !/chạy tại/.test(log.out); i += 1) await new Promise((r) => setTimeout(r, 100));
  assert.match(log.out, /chạy tại/, log.out);
  const stop = async () => { child.kill('SIGTERM'); await new Promise((r) => child.on('exit', r)); };
  return { base: `http://127.0.0.1:${port}`, log, stop };
}

test('server production thật, không có PROXY_SECRET, HOST=0.0.0.0, không có SEPAY_API_KEY: request thường vào được, dev và webhook 404, log SePay đúng một dòng', async () => {
  await h.loadDemo();
  const s = await runServer({ HOST: '0.0.0.0', SEPAY_API_KEY: undefined });
  try {
    const meta = await fetch(`${s.base}/api/meta`);
    assert.equal(meta.status, 200);
    assert.ok((await fetch(`${s.base}/api/venues`).then((r) => r.json())).venues.length > 0);
    assert.equal((await fetch(`${s.base}/api/dev/state`)).status, 404);
    const first = await fetch(`${s.base}/api/auth/csrf`, { headers: { 'X-Forwarded-Proto': 'https' } });
    const cookie = first.headers.getSetCookie().find((c) => c.startsWith('fb.sid=')).split(';')[0];
    const hook = await fetch(`${s.base}/api/webhooks/sepay`, { method: 'POST', headers: { 'X-Forwarded-Proto': 'https', 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': (await first.json()).csrfToken }, body: '{}' });
    assert.equal(hook.status, 404);
    const mode = await (await fetch(`${s.base}/js/mode.js`)).text();
    assert.match(mode, /SERVED_BY_API = true/);
    assert.match(mode, /DEV_TOOLS = false/);
    assert.equal((s.log.out.match(/SEPAY_API_KEY chưa đặt/g) || []).length, 1, s.log.out);
    assert.equal((meta.headers.get('x-powered-by')), null);
  } finally {
    await s.stop();
  }
});

test('server production thật có SEPAY_API_KEY: webhook được gắn (khóa sai 401) và không có dòng log tắt webhook', async () => {
  await h.loadDemo();
  const s = await runServer({ SEPAY_API_KEY: 'a-real-key-for-test' });
  try {
    const r = await fetch(`${s.base}/api/webhooks/sepay`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Apikey sai' }, body: '{}' });
    assert.equal(r.status, 401);
    assert.doesNotMatch(s.log.out, /SEPAY_API_KEY chưa đặt/);
  } finally {
    await s.stop();
  }
});

test('production sau một proxy: cookie phiên Secure khi proxy báo https; đăng nhập đúng qua proxy cũng Secure', async () => {
  await h.loadDemo();
  const s = await runServer({});
  try {
    const behindProxy = { 'X-Forwarded-Proto': 'https' };
    const first = await fetch(`${s.base}/api/auth/csrf`, { headers: behindProxy });
    const setCookie = first.headers.getSetCookie().find((c) => c.startsWith('fb.sid='));
    assert.ok(setCookie, 'cookie phiên phải được đặt');
    assert.match(setCookie, /Secure/i);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Lax/i);
    assert.doesNotMatch(setCookie, /Domain=/i, 'cookie host-only');
    const cookie = setCookie.split(';')[0];
    const { csrfToken } = await first.json();
    const email = `prod-${Date.now()}@test.local`;
    await h.makeUser({ email });
    const ok = await fetch(`${s.base}/api/auth/login`, {
      method: 'POST',
      headers: { ...behindProxy, 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken },
      body: JSON.stringify({ identifier: email, password: 'Matkhau@123' }),
    });
    assert.equal(ok.status, 200, s.log.out + (await ok.clone().text()));
    assert.match(ok.headers.getSetCookie().find((c) => c.startsWith('fb.sid=')) || '', /Secure/i);
  } finally {
    await s.stop();
  }
});

test('giới hạn đăng nhập theo IP dùng địa chỉ khách do proxy báo: một IP bị chặn không kéo theo IP khác', async () => {
  await h.loadDemo();
  const s = await runServer({ AUTH_IP_LIMIT: '3' });
  try {
    const tryLogin = async (ip) => {
      const first = await fetch(`${s.base}/api/auth/csrf`, { headers: { 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': ip } });
      const cookie = first.headers.getSetCookie().find((c) => c.startsWith('fb.sid=')).split(';')[0];
      const { csrfToken } = await first.json();
      return fetch(`${s.base}/api/auth/login`, { method: 'POST', headers: { 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': ip, 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken }, body: JSON.stringify({ identifier: `${ip}@x.local`, password: 'sai-mat-khau-1' }) });
    };
    for (let i = 0; i < 3; i += 1) assert.equal((await tryLogin('203.0.113.1')).status, 401);
    assert.equal((await tryLogin('203.0.113.1')).status, 429);
    assert.equal((await tryLogin('203.0.113.2')).status, 401);
  } finally {
    await s.stop();
  }
});

test('làm mới dữ liệu mẫu theo hẹn giờ chỉ chạy khi bật SAMPLE_REFRESH ở production và ghi đúng một dòng tóm tắt', async () => {
  await h.loadDemo();
  const off = await runServer({});
  const on = await runServer({ SAMPLE_REFRESH: 'true' });
  try {
    for (let i = 0; i < 300 && !/Làm mới dữ liệu mẫu/.test(on.log.out); i += 1) await new Promise((r) => setTimeout(r, 100));
    assert.equal((on.log.out.match(/Làm mới dữ liệu mẫu:/g) || []).length, 1, on.log.out);
    assert.doesNotMatch(off.log.out, /Làm mới dữ liệu mẫu/);
  } finally {
    await on.stop();
    await off.stop();
  }
});

test('khóa lượt sai theo cặp (định danh, IP): một IP gõ sai không khóa chủ tài khoản ở IP khác; nhiều IP cùng dò thì chạm trần theo riêng định danh', async () => {
  await h.loadDemo();
  const victim = await h.makeUser({ email: 'nan.nhan@example.com' });
  const s = await runServer({ AUTH_FAILED_LIMIT: '3', AUTH_IDENTIFIER_LIMIT: '5' });
  try {
    const login = async (ip, password) => {
      const first = await fetch(`${s.base}/api/auth/csrf`, { headers: { 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': ip } });
      const cookie = first.headers.getSetCookie().find((c) => c.startsWith('fb.sid=')).split(';')[0];
      const { csrfToken } = await first.json();
      const r = await fetch(`${s.base}/api/auth/login`, { method: 'POST', headers: { 'X-Forwarded-Proto': 'https', 'X-Forwarded-For': ip, 'Content-Type': 'application/json', Cookie: cookie, 'X-CSRF-Token': csrfToken }, body: JSON.stringify({ identifier: 'nan.nhan@example.com', password }) });
      return { status: r.status, body: await r.json().catch(() => ({})) };
    };
    for (let i = 0; i < 3; i += 1) assert.equal((await login('203.0.113.1', 'sai-mat-khau-1')).status, 401);
    const blocked = await login('203.0.113.1', 'sai-mat-khau-1');
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.error, /từ mạng của bạn/);
    assert.equal((await login('203.0.113.2', 'Matkhau@123')).status, 200, 'chủ tài khoản ở IP khác vẫn vào được');
    assert.equal((await login('203.0.113.3', 'sai-mat-khau-1')).status, 401);
    assert.equal((await login('203.0.113.4', 'sai-mat-khau-1')).status, 401);
    const ceiling = await login('203.0.113.5', 'Matkhau@123');
    assert.equal(ceiling.status, 429, 'đã đủ 5 lượt sai từ nhiều nơi: trần theo định danh');
    assert.match(ceiling.body.error, /nhiều nơi/);
    void victim;
  } finally {
    await s.stop();
  }
});

test('production từ chối khởi động khi schema DB thiếu bước nâng cấp và nói rõ cách xử lý; có đủ thì lên bình thường', async () => {
  await h.loadDemo();
  await h.db.query('DELETE FROM schema_migrations');
  const r = spawnSync(process.execPath, ['src/server.js'], { cwd: ROOT, env: env({ PORT: '0' }), encoding: 'utf8', timeout: 20000 });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /schema DB chưa tới bản mã cần/);
  assert.match(r.stderr, /db-migrate/);
  assert.doesNotMatch(r.stdout, /chạy tại/);
  const conn = await require('mysql2/promise').createConnection({ ...require('../src/config').db });
  try {
    await require('../src/migrations').recordAll(conn);
  } finally {
    await conn.end();
  }
  const s = await runServer({});
  try {
    assert.equal((await fetch(`${s.base}/api/meta`)).status, 200);
  } finally {
    await s.stop();
  }
});
