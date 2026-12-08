import assert from 'node:assert/strict';
import { start, step, save, api, U, W, logs, dayPlus, skip } from './lib.mjs';
const { b, p } = await start();
const phone = `091${String(W).padStart(7, '0')}`;
// Bản live dùng URL không đuôi .html (Cloudflare đổi /owner.html thành /owner), bản máy giữ nguyên: so đường dẫn sau khi bỏ đuôi.
const pathOf = (u) => u.pathname.replace(/\.html$/, '');
await p.goto(U + '/login');
await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.proto.resetDemo(); });
// Ngày mai theo đồng hồ của app: luôn nằm trong cửa sổ đặt và chưa qua giờ, chạy ngày nào cũng được.
const day = dayPlus((await api(p, 'a=>a.meta()')).now.slice(0, 10), 1);
const dayVn = `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
// Ô còn trống đầu tiên của Sân 1 ngày mai (dữ liệu mẫu có giải chặn một số giờ, nên không cố định 19:00).
const sc = await api(p, `a=>a.schedule(1,'${day}')`);
const court1 = sc.courts.find((c) => c.name === 'Sân 1');
const slotStart = court1.slots.find((s) => s.status === 'available').start;
const next = `/product-detail?id=1&date=${day}&slot=${encodeURIComponent(slotStart)}&court=${court1.id}&book=1`;
const nextQuery = `?next=${encodeURIComponent(next)}`;

await step(p, 'auth-intent', 'demo-role-shortcuts', async () => {
  const accounts = [
    { identifier: 'khach1@datsan.local', role: 'customer', path: '/' },
    { identifier: 'chusan2@datsan.local', role: 'owner', path: '/owner', recommendedVenue: 'Sân cỏ nhân tạo Hoàng Gia' },
    { identifier: 'admin@datsan.local', role: 'admin', path: '/admin' },
  ];
  // Bản thật (server dựng khối từ /api/meta): chỉ khách và chủ sân, quản trị không lộ ra web dù công cụ dev bật hay tắt.
  const real = await p.evaluate(async () => (await import('/js/api.js')).MODE === 'real');
  if (real) accounts.pop();
  for (const account of accounts) {
    await p.goto(U + '/login'); await p.waitForSelector('#demo-accounts:not([hidden])');
    assert.equal(await p.locator('#demo-accounts').isVisible(), true);
    assert.equal(await p.locator('#demo-accounts button').count(), accounts.length);
    if (real) assert.equal(await p.locator('#demo-accounts button[data-identifier*="admin"]').count(), 0);
    await Promise.all([
      p.waitForURL((url) => pathOf(url) === account.path),
      p.locator(`#demo-accounts button[data-identifier="${account.identifier}"]`).click(),
    ]);
    const me = await api(p, 'a=>a.me()');
    assert.equal(me.user.role, account.role);
    if (account.recommendedVenue) {
      const venues = await api(p, 'a=>a.owner.venues()');
      assert.ok(venues.some((v) => v.name === account.recommendedVenue), `tài khoản demo không sở hữu sân gợi ý ${account.recommendedVenue}`);
    }
    await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.logout(); });
  }
  return 'prototype quick login: customer, owner, admin';
});

await step(p, 'auth-intent', 'login-context', async () => {
  await p.goto(U + '/login' + nextQuery);
  await p.waitForSelector('#booking-context:not([hidden])');
  const text = await p.locator('#booking-context').innerText();
  assert.match(text, /Sân bóng Thành Phát/);
  assert.match(text, /Sân 1/);
  assert.ok(text.includes(slotStart), `thiếu giờ ${slotStart}: ${text}`);
  assert.ok(text.includes(dayVn), `thiếu ngày ${dayVn}: ${text}`);
  return text;
});
await step(p, 'auth-intent', 'register-3-fields-context', async () => {
  await p.locator('#alt-link').click();
  await p.waitForURL(/register/);
  // Bản mock có xác minh email nên email bắt buộc (4 ô); backend thật giữ email tùy chọn (3 ô bắt buộc).
  const verifying = await p.evaluate(async () => !!(await import('/js/api.js')).api.email);
  assert.equal(await p.locator('#auth-form input[required]').count(), verifying ? 4 : 3);
  assert.equal(await p.locator('#auth-form input[name=email]').count(), 1);
  await p.waitForSelector('#booking-context:not([hidden])');
  return `required fields=${await p.locator('#auth-form input[required]').count()}; ${await p.locator('#booking-context').innerText()}`;
});
await step(p, 'auth-intent', 'register-and-return-next', async () => {
  await p.fill('input[name=fullName]', 'Khách Đặt Sân Mới');
  await p.fill('input[name=phone]', phone);
  await p.fill('input[name=email]', `khach.${phone}@example.test`);
  await p.fill('input[name=password]', 'Matkhau@123');
  await Promise.all([p.waitForURL((u) => pathOf(u) === '/product-detail'), p.locator('button[type=submit]').click()]);
  assert.equal(pathOf(new URL(p.url())), '/product-detail');
  assert.equal(new URL(p.url()).searchParams.get('book'), '1');
  const me = await api(p, 'a=>a.me()');
  assert.equal(me.user.email, `khach.${phone}@example.test`);
  assert.equal(me.user.phone, phone);
  return `${p.url().replace(U, '')}; email=${me.user.email}; phone=${me.user.phone}`;
});
await step(p, 'auth-intent', 'null-email-account-menu', async () => {
  // Sau đăng ký quay lại sân, hộp xác nhận đặt sân phải tự mở và phủ tiêu đề; kiểm nó mở rồi đóng rồi mới mở menu tài khoản.
  await p.locator('#confirm-dialog[open]').waitFor({ timeout: 15000 });
  await p.locator('#confirm-dialog [data-close]').first().click();
  await p.locator('.user-menu summary').click();
  const text = await p.locator('.user-menu-panel').innerText();
  assert.ok(text.includes(phone) || text.includes('@example.test'), text); // menu hiện email nếu có, không thì số điện thoại
  assert.doesNotMatch(text, /null|undefined/);
  return text;
});
await step(p, 'auth-intent', 'duplicate-phone-and-login-phone', async () => {
  const duplicate = await p.evaluate(async (phoneValue) => {
    const { api } = await import('/js/api.js');
    try { await api.register({ fullName: 'Trùng số', phone: `+84 ${phoneValue.slice(1)}`, password: 'Matkhau@123', email: 'trung.so@example.test' }); return 'accepted'; }
    catch (e) { return `${e.status}:${e.message}`; }
  }, phone);
  assert.match(duplicate, /^409:/);
  await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.logout(); });
  await p.goto(U + '/login' + nextQuery);
  await p.fill('input[name=identifier]', `+84 ${phone.slice(1)}`);
  await p.fill('input[name=password]', 'Matkhau@123');
  await Promise.all([p.waitForURL((u) => pathOf(u) === '/product-detail'), p.locator('button[type=submit]').click()]);
  const logged = await api(p, 'a=>a.me()');
  assert.equal(logged.user.phone, phone);
  assert.equal(logged.user.email, `khach.${phone}@example.test`);
  return `${duplicate}; UI login normalized to ${logged.user.phone}`;
});
if (await p.evaluate(async () => (await import('/js/api.js')).MODE === 'real')) skip('auth-intent', 'admin-renders-null-email', 'chỉ chạy ở mock: bước dựng tài khoản không email bằng cách sửa kho localStorage; backend bắt buộc email khi đăng ký và không có đường API/dev tạo tài khoản không email');
else await step(p, 'auth-intent', 'admin-renders-null-email', async () => {
  // Tài khoản cũ chưa có email: bản mock giờ bắt buộc email khi đăng ký, nên bỏ email của tài khoản vừa tạo trong kho mock.
  await p.evaluate((ph) => { for (const k of Object.keys(localStorage)) if (k.startsWith('sannhanh.mock')) { const st = JSON.parse(localStorage.getItem(k)); for (const u of st.users) if (u.phone === ph) u.email = null; localStorage.setItem(k, JSON.stringify(st)); } }, phone);
  await p.goto(U + '/about.html'); await p.waitForLoadState('networkidle'); // nạp lại để module mock đọc kho đã sửa, không ghi đè bằng bản trong bộ nhớ
  await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.proto.quickLogin('admin'); });
  await p.goto(U + '/admin');
  await p.waitForSelector('#user-list .admin-record');
  await p.fill('#user-search', phone);
  const text = await p.locator('#user-list .admin-record').innerText();
  assert.match(text, /Không có email/, text.replace(/\n/g, ' · '));
  assert.match(text, new RegExp(phone));
  return text.replace(/\n/g, ' · ');
});
await step(p, 'auth-intent', 'missing-or-bad-context-hidden', async () => {
  await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.logout(); });
  await p.goto(U + '/login?next=' + encodeURIComponent(`/product-detail?id=999999&date=${day}&slot=19%3A00&court=1&book=1`));
  await p.waitForTimeout(150);
  assert.equal(await p.locator('#booking-context').isHidden(), true);
  await p.goto(U + '/register?next=' + encodeURIComponent(`/product-detail?id=1&date=${day}&slot=19%3A00&book=1`));
  await p.waitForTimeout(150);
  assert.equal(await p.locator('#booking-context').isHidden(), true);
  return 'API 404 and missing court both keep context hidden';
});
await step(p, 'auth-intent', 'explicit-null-email-registration', async () => {
  const extraPhone = phone.slice(0, 9) + String((Number(phone.slice(9)) + 1) % 10);
  const user = await p.evaluate(async (phoneValue) => {
    const { api } = await import('/js/api.js');
    try {
      const registered = await api.register({ fullName: 'Email null', phone: phoneValue, password: 'Matkhau@123', email: null });
      await api.logout();
      return registered.user;
    } catch (e) { return { rejected: `${e.status}:${e.field}` }; }
  }, extraPhone);
  if (user.rejected) { assert.equal(user.rejected, '400:email'); return 'mock: thiếu email bị từ chối ở ô email'; } // bản mock bắt buộc email
  assert.equal(user.email, null);
  assert.equal(user.phone, extraPhone);
  return `email=${user.email}; phone=${user.phone}`;
});
await step(p, 'auth-intent', 'next-to-other-site-stays-here', async () => {
  // "/\host" trình duyệt hiểu là "//host": sau đăng nhập (và khi đã đăng nhập sẵn) phải ở lại trang mình.
  const here = new URL(U).origin; const seen = [];
  await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.logout(); });
  await p.goto(U + '/login?next=' + encodeURIComponent('/\\example.com'));
  await p.fill('#identifier', 'khach1@datsan.local'); await p.fill('#password', 'Matkhau@123'); await p.click('form button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login')); seen.push(p.url());
  for (const next of ['//example.com', '/\\example.com', 'https://example.com', 'javascript:alert(1)']) {
    await p.goto(U + '/login?next=' + encodeURIComponent(next));
    await p.waitForURL((u) => !u.pathname.startsWith('/login')); seen.push(p.url());
  }
  for (const u of seen) assert.equal(new URL(u).origin, here, u);
  await p.goto(U + '/login?next=' + encodeURIComponent('/cart.html?x=1#y')); await p.waitForURL(/\/cart(\.html)?\?x=1#y$/); // Pages/nginx chuyển /cart.html -> /cart (308), Express giữ nguyên
  return seen.map((u) => u.replace(here, '')).join(' ');
}, { shot: false });
save(); console.log('LOGS', logs.join('\n')); await b.close();
