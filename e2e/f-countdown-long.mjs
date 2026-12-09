// Đếm ngược dài hơn một giờ đọc theo giờ và phút, không để "Còn 1998:37": hàm chung và các màn đang có hạn dài (nhu cầu báo giá của chủ sân và của khách).
import { start, step, save, loginAs, U, W, logs, anchor } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
await anchor(p, '08:00');

await step(p, 'countdown', '01-formatter', async () => {
  await p.goto(U + '/about.html');
  const r = await p.evaluate(async () => { const { mmss } = await import('/js/ui/format.js'); return [59, 905, 3599, 3600, 3661, 120084].map((n) => mmss(n)); });
  must(r.join('|') === '00:59|15:05|59:59|1 giờ 0 phút|1 giờ 1 phút|33 giờ 21 phút', 'sai: ' + r.join('|'));
  return r.join(' | ');
}, { shot: false });

await step(p, 'countdown', '02-owner-requests-long-deadline', async () => {
  const seen = [];
  for (const em of ['chusan1@datsan.local', 'chusan2@datsan.local']) {
    await loginAs(p, em); await p.goto(`${U}/owner-requests`); await p.waitForSelector('.page-head, h1');
    await p.waitForTimeout(1500);
    for (const t of await p.locator('.countdown-sm').allInnerTexts()) seen.push(t.trim());
  }
  must(!seen.some((t) => /\d{3,}:\d\d/.test(t)), 'còn đồng hồ phút dài: ' + seen.join(' | '));
  must(seen.length === 0 || seen.every((t) => /^Còn (\d\d:\d\d|\d+ giờ \d+ phút)$|Hết hạn/.test(t)), 'định dạng lạ: ' + seen.join(' | '));
  return seen.length ? seen.join(' | ') : 'không có nhu cầu đang mở để đọc (kiểm bằng hàm chung ở bước 01)';
}, { full: false });

if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
