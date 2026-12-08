// Giao diện xử thế nào khi API trả 401 (hết phiên), 409 (tranh ô), 429, 5xx, trang HTML của proxy (502), và mất mạng, ở hộp đặt sân.
// Chỉ chạy được trên backend (U=http://127.0.0.1:3008); lỗi được chèn bằng page.route nên đo cách giao diện xử lý, không đo backend.
import { start, step, save, loginAs, api, anchor, U, W, logs } from './lib.mjs';
const { b, p, c } = await start();
try {
  await step(p, 'perr', 'reset-login', async () => { await anchor(p, '08:00'); await loginAs(p, 'khach1@datsan.local'); }, { shot: false });
  const date = await api(p, 'a=>a.meta()').then((m) => { const d = new Date(Date.parse(m.now.slice(0, 10) + 'T00:00:00Z') + 2 * 864e5); return d.toISOString().slice(0, 10); });
  const pick = async (skip = 0) => p.evaluate(async ([dt, skip]) => { const { api } = await import('/js/api.js'); const sc = await api.schedule(1, dt); let n = 0;
    for (const co of sc.courts) for (const s of co.slots) if (s.status === 'available' && s.start >= '08:00') { if (n++ === skip) return { court: co.id, start: s.start }; } return null; }, [date, skip]);
  let k = 0;
  const open = async () => { const s = await pick(k++); await p.goto(`${U}/product-detail.html?id=1&date=${date}&slot=${s.start}&court=${s.court}&book=1`); await p.waitForSelector('#confirm-dialog[open]'); return s; };
  const observe = async () => {
    await p.waitForTimeout(1200);
    return p.evaluate(() => ({ url: location.pathname + location.search.slice(0, 30), dialogOpen: !!document.querySelector('#confirm-dialog[open]'), dlgError: document.querySelector('#dlg-error')?.hidden === false ? document.querySelector('#dlg-error').textContent : null,
      toast: document.querySelector('.toast')?.textContent || null, gridMsg: [...document.querySelectorAll('[role=alert],[role=status],.note,.notice')].map((e) => e.textContent.trim()).filter(Boolean).slice(0, 2), doBookDisabled: document.querySelector('#do-book')?.disabled }));
  };
  const fault = async (name, handler) => {
    await step(p, 'perr', name, async () => {
      await open();
      await p.route('**/api/bookings', async (r) => { if (r.request().method() === 'POST') return handler(r); return r.continue(); });
      await p.click('#do-book');
      const o = await observe();
      await p.unroute('**/api/bookings');
      return JSON.stringify(o);
    }, { shot: true });
  };
  await fault('http-500', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Lỗi máy chủ' }) }));
  await fault('http-500-empty-body', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));
  await fault('http-502-html', (r) => r.fulfill({ status: 502, contentType: 'text/html', body: '<html><body>Bad Gateway</body></html>' }));
  await fault('http-429', (r) => r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'Thử quá nhiều lần, vui lòng đợi 15 phút' }) }));
  await fault('http-503-down', (r) => r.fulfill({ status: 503, headers: { 'x-sn-down': '1' }, contentType: 'application/json', body: '{}' }));
  await fault('network-abort', (r) => r.abort('connectionreset'));
  await fault('http-401', (r) => r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Vui lòng đăng nhập' }) }));
  // 401 thật: xóa cookie phiên rồi bấm đặt
  await step(p, 'perr', 'session-expired-real', async () => {
    await open(); await c.clearCookies(); await p.click('#do-book'); const o = await observe(); return JSON.stringify(o);
  });
  // Trang tải dữ liệu riêng khi đã hết phiên
  await step(p, 'perr', 'my-bookings-after-expiry', async () => {
    await loginAs(p, 'khach1@datsan.local'); await c.clearCookies(); await p.goto(U + '/my-bookings.html'); await p.waitForTimeout(1500);
    return JSON.stringify({ url: p.url().replace(U, ''), text: (await p.locator('main').innerText()).slice(0, 120) });
  });
  // Mất mạng toàn bộ khi mở trang đã đăng nhập
  await step(p, 'perr', 'offline-load-my-bookings', async () => {
    await loginAs(p, 'khach1@datsan.local'); await p.goto(U + '/my-bookings.html'); await c.setOffline(true);
    await p.reload().catch(() => {}); await p.waitForTimeout(500); await c.setOffline(false);
    return 'offline reload (trang tĩnh nên lỗi của trình duyệt)';
  }, { shot: false });
  // Hai khách tranh ô: khách 2 (ngữ cảnh trình duyệt riêng) lấy ô trước khi khách 1 bấm "Đặt sân"
  await step(p, 'perr', 'race-loser-ui', async () => {
    await loginAs(p, 'khach1@datsan.local');
    const s = await open();
    const c2 = await b.newContext(); const q = await c2.newPage();
    await q.goto(U + '/login'); await q.fill('input[name=identifier]', 'khach2@datsan.local'); await q.fill('input[name=password]', 'Matkhau@123');
    await Promise.all([q.waitForURL((u) => !u.pathname.includes('login')), q.click('button[type=submit]')]); await q.waitForLoadState('networkidle');
    await q.evaluate(async ([cc, st, dt]) => { const { api } = await import('/js/api.js'); await api.createBooking({ courtId: cc, date: dt, start: st, note: '' }); }, [s.court, s.start, date]);
    await c2.close();
    await p.click('#do-book'); const o = await observe(); return JSON.stringify(o);
  });
} finally { save(); await b.close(); }
