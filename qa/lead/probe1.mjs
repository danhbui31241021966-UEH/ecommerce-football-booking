// Kiểm lại ba điểm nghi từ lượt quét: ảnh thẻ sân đen, lưới lịch chủ sân bị cắt, trang Tìm sân lúc khuya.
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.argv[2] || 'https://ggo.srv1741374.hstgr.cloud';
const OUT = 'qa/lead/out/probe1'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const c = await b.newContext({ viewport: { width: 1920, height: 1080 } });
const p = await c.newPage();
// 1. Ảnh thẻ sân: cuộn hết trang rồi đếm ảnh chưa nạp
await p.goto(BASE + '/products', { waitUntil: 'networkidle' });
const before = await p.evaluate(() => [...document.images].map((i) => ({ src: i.getAttribute('src'), lazy: i.loading, ok: i.complete && i.naturalWidth > 0 })));
for (let y = 0; y < 9000; y += 600) { await p.mouse.wheel(0, 600); await p.waitForTimeout(150); }
await p.waitForLoadState('networkidle');
const after = await p.evaluate(() => [...document.images].map((i) => ({ src: i.getAttribute('src'), ok: i.complete && i.naturalWidth > 0 })));
console.log('products imgs', before.length, 'loaded before scroll', before.filter((i) => i.ok).length, 'after', after.filter((i) => i.ok).length, 'lazy', before.filter((i) => i.lazy === 'lazy').length, 'not ok after:', JSON.stringify(after.filter((i) => !i.ok).slice(0, 5)));
const cards = await p.evaluate(() => { const t = document.body.innerText; return { noSlot: (t.match(/Không còn giờ phù hợp/g) || []).length, head: document.querySelector('h1')?.parentElement?.innerText.slice(0, 200), url: location.href }; });
console.log('products', JSON.stringify(cards));
await p.screenshot({ path: `${OUT}/products-khuya-1920.png` });
// 2. Lưới lịch chủ sân
await p.evaluate(async () => { const { api } = await import('/js/api.js'); await api.proto.quickLogin('owner'); });
for (const [w, h] of [[1920, 1080], [1440, 900], [390, 844]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.goto(BASE + '/owner-schedule', { waitUntil: 'networkidle' });
  const g = await p.evaluate(() => {
    const rows = [...document.querySelectorAll('body *')].filter((e) => /^\d\d:00$/.test(e.textContent.trim()) && e.children.length === 0).map((e) => e.textContent.trim());
    const sc = [...document.querySelectorAll('body *')].filter((e) => { const s = getComputedStyle(e); return (s.overflowY === 'auto' || s.overflowY === 'scroll') && e.scrollHeight > e.clientHeight + 4; }).map((e) => `${e.tagName}.${e.className} client=${e.clientHeight} scroll=${e.scrollHeight}`);
    return { hours: [rows[0], rows[rows.length - 1], rows.length], inner: sc, docH: document.documentElement.scrollHeight, vh: innerHeight };
  });
  console.log('schedule', w, JSON.stringify(g));
  await p.screenshot({ path: `${OUT}/owner-schedule-${w}.png` });
}
await b.close();
