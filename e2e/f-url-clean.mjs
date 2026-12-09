// Trang mở bằng địa chỉ sạch (/products) thì giao diện tự ghi lại tham số lọc mà không thêm ".html" vào thanh địa chỉ.
import { start, step, save, loginAs, U, W, logs } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
const pages = [['/products', '#summary'], ['/transfers', 'main'], ['/matches', 'main'], ['/product-detail?id=1', 'main']];
for (const [path, ready] of pages) {
  await step(p, 'url-clean', path.replace(/[/?=]/g, '-').replace(/^-/, ''), async () => {
    await p.goto(U + path); await p.waitForSelector(ready); await p.waitForLoadState('networkidle'); await p.waitForTimeout(400);
    const now = new URL(p.url());
    must(!now.pathname.endsWith('.html'), `thanh địa chỉ bị đổi thành ${now.pathname}`);
    must(now.pathname === path.split('?')[0], `đường dẫn đổi: ${now.pathname}`);
    return now.pathname + now.search.slice(0, 60);
  }, { shot: false });
}
await step(p, 'url-clean', 'my-bookings-tab', async () => {
  await loginAs(p, 'khach1@datsan.local'); await p.goto(`${U}/my-bookings`); await p.waitForSelector('[data-tab]');
  await p.click('[data-tab=past]'); await p.waitForTimeout(300);
  const now = new URL(p.url()); must(now.pathname === '/my-bookings' && now.search === '?tab=past', 'địa chỉ: ' + now.pathname + now.search);
  return now.pathname + now.search;
}, { shot: false });
if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
