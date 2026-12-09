// Luồng demo trên backend với công cụ dev TẮT (api.proto = null): chỉ dùng giao diện như người dùng thật.
// Khách đặt sân cần chủ sân đồng ý → chủ sân đồng ý → khách thấy QR → chủ sân bấm "Đã nhận tiền" → khách thấy đã trả. Không đặt lại demo, không đổi đồng hồ.
// Chạy: GGO_SERVE_DEV=false bash scripts/test-env.sh serve rồi U=http://127.0.0.1:3008 node e2e/parity-nodev.mjs 1280
import { start, step, save, loginAs, api, U, W } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
// Chờ tới khi đơn đạt trạng thái mong muốn (thao tác của chủ sân chạy sau khi hộp thoại đóng).
const waitState = (i, want) => p.waitForFunction(async ([bid, w]) => { const { api } = await import('/js/api.js'); const x = await api.booking(bid); return `${x.status}/${x.paymentStatus}` === w; }, [Number(i), want], { timeout: 15000, polling: 500 });
let id = null, code = null;
try {
  await step(p, 'nodev', '01-dev-surface-absent', async () => {
    await p.goto(U + '/login'); await p.waitForLoadState('networkidle');
    const r = await p.evaluate(async () => { const { api, MODE } = await import('/js/api.js'); return { MODE, proto: api.proto, email: api.email, demoHidden: document.getElementById('demo-accounts')?.hidden, footerDemo: !!document.querySelector('.footer-demo'), roleSwitch: !!document.querySelector('[data-role]') }; });
    must(r.MODE === 'real' && r.proto === null, JSON.stringify(r));
    return JSON.stringify(r);
  });
  const date = await api(p, 'a=>a.meta()').then((m) => new Date(Date.parse(m.now.slice(0, 10) + 'T00:00:00Z') + 2 * 864e5).toISOString().slice(0, 10));
  await step(p, 'nodev', '02-customer-books-venue-needing-approval', async () => {
    await loginAs(p, 'khach1@datsan.local');
    const s = await p.evaluate(async (d) => { const { api } = await import('/js/api.js'); const sc = await api.schedule(2, d); for (const c of sc.courts) for (const x of c.slots) if (x.status === 'available' && x.start >= '08:00') return { court: c.id, start: x.start }; return null; }, date);
    must(s, 'sân 2 không còn ô trống');
    await p.goto(`${U}/product-detail.html?id=2&date=${date}&slot=${s.start}&court=${s.court}&book=1`); await p.waitForSelector('#confirm-dialog[open]');
    await Promise.all([p.waitForURL(/booking(\.html)?\?id=\d+/), p.click('#do-book')]);
    id = new URL(p.url()).searchParams.get('id');
    await p.waitForLoadState('networkidle');
    const t = await p.locator('main').innerText(); code = (t.match(/SN\d{5}/) || [])[0];
    return `đơn ${id} ${code}: ${t.slice(0, 80).replace(/\n/g, ' ')}`;
  });
  await step(p, 'nodev', '03-owner-approves-in-ui', async () => {
    await loginAs(p, 'chusan2@datsan.local');
    await p.goto(U + '/owner-bookings'); await p.waitForLoadState('networkidle');
    const btn = p.locator(`[data-act=approve][data-id="${id}"]`);
    const n = await btn.count();
    if (!n) { const rows = await p.locator('[data-act=approve]').count(); throw new Error(`không thấy nút Đồng ý của đơn ${id} (có ${rows} nút Đồng ý khác trên trang)`); }
    await btn.first().click(); await p.waitForSelector('dialog[open]'); await p.click('dialog[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    await p.waitForLoadState('networkidle');
    await waitState(id, 'confirmed/unpaid');
    return 'đã đồng ý';
  });
  await step(p, 'nodev', '04-customer-sees-qr-without-simulation', async () => {
    await loginAs(p, 'khach1@datsan.local');
    await p.goto(`${U}/booking.html?id=${id}`); await p.waitForSelector('img.qr', { timeout: 15000 });
    const t = await p.locator('main').innerText();
    const sim = await p.getByText(/giả lập|mô phỏng/i).count();
    must(t.includes(code), 'trang đơn thiếu mã đơn');
    return `QR có; nút/chữ mô phỏng: ${sim}; nội dung có mã ${code}`;
  });
  await step(p, 'nodev', '05-owner-marks-paid-by-hand', async () => {
    await loginAs(p, 'chusan2@datsan.local');
    await p.goto(U + '/owner-bookings'); await p.waitForLoadState('networkidle');
    const btn = p.locator(`[data-act=paid][data-id="${id}"]`);
    must(await btn.count(), `không thấy nút Đã nhận tiền của đơn ${id}`);
    await btn.first().click(); await p.waitForSelector('dialog[open]'); await p.click('dialog[open] button[type=submit]'); await p.waitForFunction(() => !document.querySelector('dialog[open]'));
    await p.waitForLoadState('networkidle');
    await waitState(id, 'confirmed/paid');
    const d = await p.evaluate(async (i) => { const { api } = await import('/js/api.js'); const x = await api.booking(i); return `${x.status}/${x.paymentStatus}/${x.paidVia}`; }, Number(id));
    return d;
  });
  await step(p, 'nodev', '06-customer-sees-paid', async () => {
    await loginAs(p, 'khach1@datsan.local'); await p.goto(`${U}/booking.html?id=${id}`); await p.waitForLoadState('networkidle');
    const t = await p.locator('main').innerText(); must(/Đã nhận tiền|Đã thanh toán|Đã trả/i.test(t), t.slice(0, 200).replace(/\n/g, ' '));
    return 'khách thấy đã nhận tiền';
  });
} finally { save(); await b.close(); }
