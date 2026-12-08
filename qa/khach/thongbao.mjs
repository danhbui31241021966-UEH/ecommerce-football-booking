// Thông báo: bấm từng dòng mở đúng trang? bấm xong có thành "đã đọc"? chuông đếm khớp? Đánh dấu tất cả. node qa/khach/thongbao.mjs [390|1440]
import { open, reset, tua, txt, shot, login, U, api } from './h.mjs';
const W = Number(process.argv[2]||390);
const { b, p, logs } = await open(W);
await reset(p); await tua(p, '10:00'); await login(p, 'khach1@datsan.local');
await p.goto(U+'/notifications.html'); await p.waitForTimeout(1000);
const items = await p.locator('.notif-item').evaluateAll(a=>a.map(x=>({ href:x.getAttribute('href'), unread:x.classList.contains('unread'), msg:x.querySelector('.msg').innerText.slice(0,70) })));
console.log('tổng', items.length, 'chưa đọc', items.filter(i=>i.unread).length, '| chuông:', await p.locator('.header-actions .dot, .badge-count, [data-notif-count]').allInnerTexts());
console.log('sub:', await txt(p,'#unread-sub'));
const bad = [];
for (const it of items) {
  if (!it.href || it.href === '/notifications.html') { bad.push(['không có link', it.msg]); continue; }
  await p.goto(U + it.href); await p.waitForTimeout(700);
  const t = (await txt(p,'main')).slice(0,120).replace(/\n+/g,' | ');
  if (/Không tìm thấy|không tồn tại|Không tải được/.test(t)) bad.push([it.href, it.msg, t]);
}
console.log('link hỏng:', JSON.stringify(bad, null, 1));
console.log('link mẫu:', items.slice(0,12).map(i=>i.href).join(' '));
// bấm một dòng chưa đọc rồi quay lại
await p.goto(U+'/notifications.html'); await p.waitForTimeout(800);
const first = p.locator('.notif-item.unread:not([href="/notifications.html"])').first(); const m = await first.locator('.msg').innerText(); await first.click(); await p.waitForTimeout(800); const land = p.url().replace(U,''); await p.goBack(); await p.waitForTimeout(1000);
console.log('bấm dòng:', m.slice(0,60), '->', land, '| sau Back còn chưa đọc?', await p.locator('.notif-item.unread', { hasText: m.replace('Mới · ','').slice(0,30) }).count(), '| sub:', await txt(p,'#unread-sub'));
await p.click('#read-all'); await p.waitForTimeout(1000); console.log('sau đọc hết:', await txt(p,'#unread-sub'), '| chuông', await p.locator('.header-actions .dot').count(), '| nút disabled', await p.locator('#read-all').isDisabled());
await shot(p, 'tb-'+W);
await p.reload(); await p.waitForTimeout(800); console.log('tải lại:', await txt(p,'#unread-sub'));
console.log(logs); await b.close();
