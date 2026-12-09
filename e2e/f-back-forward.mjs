// Bấm Back về trang đã rời đi: dữ liệu và hộp thoại phải đúng trạng thái hiện tại, không phải bản cũ giữ trong bộ nhớ đệm
// quay lui (bfcache). Playwright mặc định tắt bfcache, nên bài này tự mở trình duyệt với bfcache bật, và ghi lại bfcache có
// thật sự được dùng hay không (dấu `window.__alive` còn sống sau Back = trang được khôi phục nguyên trạng, không nạp lại).
import { chromium } from 'playwright';
import fs from 'node:fs';
import { U, W } from './lib.mjs';
const b = await chromium.launch({ ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), ignoreDefaultArgs: ['--disable-back-forward-cache'], args: ['--enable-features=BackForwardCache'] });
process.on('exit', () => { try { b.process()?.kill(); } catch {} });
fs.mkdirSync('e2e/out', { recursive: true });
let fails = 0;
const must = (c, m) => { if (!c) throw new Error(m); };
const run = async (name, fn) => { try { const note = await fn(); console.log('OK  ', name, note || ''); } catch (e) { fails++; console.log('FAIL', name, e.message.split('\n')[0]); } };
const c = await b.newContext({ viewport: { width: W, height: W > 600 ? 860 : 844 }, isMobile: W < 600, hasTouch: W < 600 });
const p = await c.newPage();
const api = (expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');return await (${expr})(api)})()`);
const login = async (who) => {
  await p.goto(U + '/'); await api('a=>a.logout().catch(()=>{})');
  await p.goto(U + '/login'); await p.fill('input[name=identifier]', who); await p.fill('input[name=password]', 'Matkhau@123');
  await Promise.all([p.waitForURL((u) => !u.pathname.includes('login')), p.click('button[type=submit]')]); await p.waitForLoadState('networkidle');
};
const alive = () => p.evaluate(() => window.__alive === 1);
try {
  await p.goto(U + '/'); await api('a=>a.proto.resetDemo()');
  const now = (await api('a=>a.meta()')).now;
  const day = new Date(Date.parse(now.slice(0, 10) + 'T00:00:00Z') + 2 * 86400000).toISOString().slice(0, 10);

  const persisted = () => p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  const pickFree = (start) => p.evaluate(async ([d, st]) => { const { api } = await import('/js/api.js'); const sc = await api.schedule(1, d); return sc.courts.find((x) => x.slots.find((s) => s.start === st)?.status === 'available')?.id; }, [day, start]);

  // Trình duyệt thật có thể khôi phục trang từ bộ nhớ đệm quay lui; ở Chromium headless đó không chắc xảy ra, nên bài này dựng đúng
  // tình trạng đó (trang cũ còn nguyên trong bộ nhớ + sự kiện pageshow persisted=true) và kiểm trang tự lấy lại dữ liệu hiện tại.
  await run('restored-booking-page-reloads-state', async () => {
    await login('khach1@datsan.local');
    const court = await pickFree('19:00'); must(court, 'không có sân trống 19:00 ngày ' + day);
    await p.goto(`${U}/product-detail.html?id=1&date=${day}&slot=19:00&court=${court}`);
    await p.locator('[data-pick][aria-pressed="true"]:visible').first().waitFor();
    await p.click('#bar-book'); await p.waitForSelector('#confirm-dialog[open]');
    await p.evaluate(() => { document.querySelector('#do-book').disabled = true; window.__alive = 1; }); // như lúc vừa bấm Đặt sân rồi rời trang
    await persisted(); await p.waitForTimeout(1500);
    await p.locator('[data-pick]:visible').first().waitFor();
    const open = await p.locator('#confirm-dialog[open]').count();
    const stale = await alive();
    must(!stale && open === 0, `trang được khôi phục mà vẫn giữ trạng thái cũ (hộp xác nhận ${open ? 'còn mở' : 'đã đóng'}, trang ${stale ? 'không nạp lại' : 'đã nạp lại'})`);
    return 'trang nạp lại, hộp xác nhận đóng';
  });

  await run('restored-list-page-shows-current-data', async () => {
    await login('khach1@datsan.local');
    const court = await pickFree('20:00'); must(court, 'không có sân trống 20:00');
    const bk = await api(`a=>a.createBooking({ courtId: ${court}, date: '${day}', start: '20:00', note: '' })`);
    await p.goto(U + '/my-bookings.html');
    const card = () => p.locator(`.booking-item:has(a[href="/booking.html?id=${bk.id}"])`).first().textContent().then((t) => t.replace(/\s+/g, ' ')).catch(() => '');
    await p.waitForSelector(`a[href="/booking.html?id=${bk.id}"]`, { state: 'attached' });
    must(!/Đã hủy/.test(await card()), 'đơn mới đặt không thể đang hủy');
    await api(`a=>a.cancelBooking(${bk.id}, 'đổi ý')`); // đổi ở nơi khác trong lúc trang này nằm trong bộ nhớ
    await persisted(); await p.waitForTimeout(1500);
    await p.waitForSelector('.booking-item, .empty', { state: 'attached' });
    const t = await card(); // đơn đã hủy rời tab đang xem (không còn thẻ) hoặc hiện "Đã hủy"; còn nguyên chữ cũ là trang chưa nạp lại
    must(t === '' || /Đã hủy/.test(t), `trang khôi phục vẫn hiện đơn cũ: "${t.slice(0, 120)}"`);
    return 'danh sách nạp lại, đơn hiện đã hủy';
  });

  await run('restored-pass-list-drops-claimed-pass', async () => {
    const court = await pickFree('18:00'); must(court, 'không có sân trống 18:00');
    await login('khach2@datsan.local');
    const bk = await api(`a=>a.createBooking({ courtId: ${court}, date: '${day}', start: '18:00', note: '' })`);
    await login('chusan1@datsan.local');
    await api(`async a=>{ const x = await a.booking(${bk.id}); if (x.status === 'pending') await a.owner.approve(${bk.id}); await a.owner.markPaid(${bk.id}, ''); }`);
    await login('khach2@datsan.local');
    await api(`a=>a.offerTransfer(${bk.id}, { askPrice: ${bk.price} })`);
    const tr = (await api('a=>a.myTransfers()')).find((t) => t.bookingId === bk.id);
    must(tr, 'không đăng được pass');
    await login('khach3@datsan.local');
    await p.goto(U + '/transfers.html');
    const link = `a[href="/transfer.html?id=${tr.id}"]`;
    await p.waitForSelector(link, { state: 'attached' });
    await api(`a=>a.claimTransfer(${tr.id})`); // nhận ở nơi khác trong lúc danh sách này nằm trong bộ nhớ
    await persisted(); await p.waitForTimeout(1500);
    await p.waitForSelector('.page-head, .empty, .booking-item', { state: 'attached' });
    must(await p.locator(link).count() === 0, 'trang khôi phục vẫn liệt kê pass vừa nhận');
    return 'danh sách pass nạp lại, pass vừa nhận không còn';
  });

  // Trang mới có ô nhập (<form> hoặc <textarea>, trong html hoặc script riêng của trang) phải chọn rõ: giữ chữ đang gõ
  // (data-restore="keep") hay nạp lại (data-restore="reload"). Quên khai thì bài này đỏ, nên không ai vô tình làm mất chữ.
  await run('every-input-page-declares-restore-mode', async () => {
    const dir = process.cwd(); const undeclared = [];
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.html') && x !== 'styleguide.html')) {
      const html = fs.readFileSync(`${dir}/${f}`, 'utf8');
      const src = [...html.matchAll(/src="(\/js\/[^"]+)"/g)].map((m) => { try { return fs.readFileSync(`${dir}${m[1]}`, 'utf8'); } catch { return ''; } });
      if (/<(form|textarea)[\s>]/.test([html, ...src].join('\n')) && !/<body[^>]*data-restore="(keep|reload)"/.test(html)) undeclared.push(f);
    }
    must(!undeclared.length, 'trang có ô nhập chưa khai data-restore (keep hoặc reload): ' + undeclared.join(', '));
    return 'mọi trang có ô nhập đã khai cách khôi phục';
  });

  await run('restored-form-keeps-typed-text', async () => {
    await p.goto(U + '/'); await api('a=>a.logout().catch(()=>{})');
    await p.goto(U + '/login'); await p.fill('input[name=identifier]', 'dang.go.do@example.test');
    await p.evaluate(() => { window.__alive = 1; });
    await persisted(); await p.waitForTimeout(1200);
    must(await alive() && (await p.inputValue('input[name=identifier]')) === 'dang.go.do@example.test', 'form đăng nhập mất chữ đang gõ khi trang được khôi phục');
    return 'chữ đang gõ còn nguyên, trang không nạp lại';
  });

  // Chỉ để ghi nhận: Back thật có dùng bfcache ở trình duyệt này không (không quyết đỏ/xanh).
  await run('real-back-info', async () => {
    await p.goto(`${U}/product-detail.html?id=1&date=${day}`); await p.locator('[data-pick]:visible').first().waitFor();
    await p.evaluate(() => { window.__alive = 1; }); await p.goto(U + '/leagues'); await p.goBack(); await p.waitForTimeout(1000);
    return `bfcache ${await alive() ? 'có dùng' : 'không dùng'} ở trình duyệt này`;
  });
} finally { await b.close(); }
console.log('FAILS', fails);
process.exit(fails ? 1 : 0);
