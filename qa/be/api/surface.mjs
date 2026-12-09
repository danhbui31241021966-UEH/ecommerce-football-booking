// Mục 6: tài khoản demo và bề mặt thừa. Không gọi bất cứ thứ gì có thể gửi thư.
import { login, Sess, BASE, DEMO_PW } from './lib.mjs';
const S = await login(['khach1', 'chusan2']);
const out = (...a) => console.log(...a);
const sn = (t) => String(t).replace(/\s+/g, ' ').slice(0, 130);
// (a) đổi email: thân email không hợp lệ => 403 nếu khóa tài khoản demo chạy trước, 400 nếu chưa có khóa (không ghi gì, không gửi thư)
for (const k of ['khach1', 'chusan2']) { const r = await S[k].put('/api/auth/email', { email: 'x', role: 'admin', fullName: 'QA test' }); out('PUT /auth/email', k, r.status, sn(r.text)); }
// (b) đường dẫn đổi mật khẩu / hồ sơ có tồn tại?
for (const [m, u] of [['PUT', '/api/auth/password'], ['POST', '/api/auth/password'], ['PUT', '/api/auth/me'], ['PATCH', '/api/auth/me'], ['PUT', '/api/me'], ['PUT', '/api/users/4'], ['PATCH', '/api/users/4'], ['PUT', '/api/account'], ['POST', '/api/auth/change-password'], ['POST', '/api/auth/reset-password'], ['POST', '/api/auth/forgot']]) { const r = await S.khach1.req(m, u, { role: 'admin', password: 'x', fullName: 'QA test' }); out(m, u, r.status, sn(r.text)); }
// (c) khóa nơi nhận tiền: ghi lại đúng giá trị hiện tại (không đổi giá trị); 403 = khóa, 200 = chưa khóa (không có thay đổi nội dung, chỉ updated_at)
const v = (await S.chusan2.get('/api/owner/venues')).json.find((x) => x.id === 2);
out('venue2 bank hiện tại có tk:', !!v.bankAccount, 'bin', v.bankBin);
const r1 = await S.chusan2.put('/api/owner/venues/2', { bankAccount: v.bankAccount }); out('PUT venues/2 bankAccount (giá trị cũ) ->', r1.status, sn(r1.text));
const r2 = await S.chusan2.put('/api/owner/venues/2', { bankAccountName: v.bankAccountName }); out('PUT venues/2 bankAccountName (giá trị cũ) ->', r2.status, sn(r2.text));
const r3 = await S.chusan2.put('/api/owner/venues/2', { bankBin: v.bankBin }); out('PUT venues/2 bankBin (giá trị cũ) ->', r3.status, sn(r3.text));
// (d) admin bằng mật khẩu mẫu: đúng MỘT lần
const a = new Sess('anon-admin'); a.file = '/dev/null'; a.save = () => {}; await a.fetchCsrf();
const al = await a.post('/api/auth/login', { identifier: 'admin@datsan.local', password: DEMO_PW }); out('admin login bằng mật khẩu mẫu ->', al.status, sn(al.text));
// (e) bề mặt tĩnh/dev
const pub = new Sess('p'); pub.file = '/dev/null'; pub.save = () => {};
for (const u of ['/mock/users.json', '/mock/venues.json', '/mock/', '/api/dev/state', '/api/dev/mails', '/api/dev/reset-demo', '/api/dev/clock', '/styleguide', '/styleguide.html', '/src/app.js', '/src/config.js', '/.env', '/package.json', '/package-lock.json', '/.git/config', '/node_modules/express/package.json', '/db/', '/tests/', '/deploy/', '/scripts/', '/docs/PRD.md', '/AGENTS.md', '/README.md', '/e2e/', '/qa/', '/api/webhooks/sepay', '/js/api-mock.js', '/js/mode.js', '/data/', '/%2e%2e/package.json', '/..%2fpackage.json', '/js/..%2f..%2fpackage.json']) {
  const m = u === '/api/dev/reset-demo' || u === '/api/dev/clock' || u === '/api/webhooks/sepay' ? 'GET' : 'GET'; // chỉ GET: không gọi ghi
  const r = await pub.req(m, u, undefined, { csrf: false }); out(m, u, r.status, r.headers.get('content-type'), sn(r.text).slice(0, 60));
}
// (f) header & cờ cookie
const h = await pub.get('/api/auth/csrf');
out('Set-Cookie:', h.headers.getSetCookie().map((c) => c.replace(/fb\.sid=[^;]+/, 'fb.sid=<ẩn>')).join(' || '));
for (const k of ['strict-transport-security', 'x-frame-options', 'x-content-type-options', 'content-security-policy', 'referrer-policy', 'x-powered-by', 'server', 'cache-control']) out('hdr', k, '=', h.headers.get(k));
const h2 = await pub.get('/'); out('GET / ', h2.status, 'cache-control=', h2.headers.get('cache-control'), 'x-powered-by=', h2.headers.get('x-powered-by'));
const h3 = await pub.req('POST', '/api/auth/login', '{bad json', { raw: true, headers: { 'content-type': 'application/json' }, csrf: false }); out('JSON hỏng ->', h3.status, sn(h3.text));
const h4 = await pub.get('/api/khong-co'); out('API lạ ->', h4.status, sn(h4.text));
