// Tải lại trang xác nhận email (F5) và bấm một dòng thông báo. Soi điều khách thấy: câu hướng dẫn, dòng đã đọc, số trên chuông.
import { start, step, save, loginAs, U, W, logs, skip, isReal } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
const dot = async () => { const el = p.locator('.header-actions > .icon-btn[href="/notifications.html"] .dot'); return (await el.count()) ? Number((await el.first().innerText()).trim()) : 0; };
const rowByText = (t) => p.locator('.notif-item', { hasText: t });

await step(p, 'verify', '01-reload-says-open-the-mail-link-again', async () => {
  await p.goto(U + '/verify-email.html?t=sometoken123'); await p.waitForSelector('#verify-go');
  must(!/t=/.test(p.url()), 'token vẫn nằm trên thanh địa chỉ: ' + p.url());
  await p.reload(); await p.waitForSelector('#verify-title');
  const t = (await p.locator('#root').innerText()).replace(/\s+/g, ' ');
  must(!/t=/.test(p.url()), 'sau F5 token lại xuất hiện trên URL');
  must(/không hợp lệ/i.test(t) && /mở lại liên kết trong email/i.test(t), 'câu báo không nói cần mở lại liên kết trong mail: ' + t.slice(0, 200));
  await p.screenshot({ path: `e2e/out/verify-after-reload-${W}.png` });
  return t.slice(0, 160);
});

await step(p, 'notify', '02-click-row-marks-read-and-lowers-bell', async () => {
  await loginAs(p, 'khach1@datsan.local');
  const REAL = await isReal(p); const plainRows = REAL ? 0 : 1;
  if (REAL) skip('notify', '02-row-without-link', 'chỉ chạy ở mock: backend luôn gắn trang liên quan cho thông báo, không có đường API hay dev tạo dòng không link; phần dòng có link bên dưới vẫn chạy ở backend');
  // một thông báo không có trang liên quan (dữ liệu mẫu đều có link): sửa trong kho mock để dựng ca đó
  if (!REAL) await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('sannhanh.mock')) { const st = JSON.parse(localStorage.getItem(k)); const n = st.notifications.filter((x) => !x.isRead && x.userId === 4); if (n.length >= 2) { n[0].link = '/notifications.html'; n[0].message = 'Thông báo không có trang liên quan'; localStorage.setItem(k, JSON.stringify(st)); } } });
  await p.goto(U + '/notifications.html'); await p.waitForSelector('.notif-item');
  const unread = await p.locator('.notif-item.unread').count();
  must(unread >= 2, 'cần ít nhất 2 thông báo chưa đọc, đang có ' + unread);
  must(await dot() === unread, `số trên chuông ${await dot()} ≠ số chưa đọc ${unread}`);
  if (!REAL) {
  // dòng không có trang liên quan: trang không tải lại, dòng thành đã đọc, chuông giảm đúng 1
  await p.evaluate(() => { window.__alive = 1; });
  const plain = rowByText('Thông báo không có trang liên quan');
  must(await plain.count() === 1 && /unread/.test(await plain.getAttribute('class')), 'không dựng được dòng chưa đọc không có link');
  await plain.click(); await p.waitForTimeout(700);
  must(await p.evaluate(() => window.__alive === 1), 'bấm dòng không có link mà trang bị tải lại');
  must(!/unread/.test(await rowByText('Thông báo không có trang liên quan').getAttribute('class')), 'dòng không có link chưa thành đã đọc');
  must(await dot() === unread - 1, `chuông ${await dot()} ≠ ${unread - 1} sau khi đọc một dòng`);
  }
  // dòng có link: vẫn đi tới link, quay lại thì dòng đã đọc và chuông giảm thêm 1
  const linked = p.locator('.notif-item.unread').first();
  const href = await linked.getAttribute('href'); const msg = (await linked.locator('.msg').innerText()).replace(/^Mới\s*·\s*/, "").trim();
  must(href && !/^\/notifications\.html/.test(href), 'dòng chưa đọc còn lại phải có link: ' + href);
  await Promise.all([p.waitForURL((u) => !u.pathname.includes('notifications')), linked.click()]);
  await p.goto(U + '/notifications.html'); await p.waitForSelector('.notif-item');
  must(!/unread/.test(await rowByText(msg).first().getAttribute('class')), 'dòng đã bấm để đi tới link vẫn chưa đọc khi quay lại');
  must(await dot() === unread - 1 - plainRows, `chuông ${await dot()} ≠ ${unread - 1 - plainRows}`);
  await p.screenshot({ path: `e2e/out/notify-after-click-${W}.png` });
  return `chưa đọc ${unread} → ${await dot()}; ${plainRows ? 'dòng không link ở lại trang, ' : ''}dòng có link đi tới ${href}`;
}, { shot: false });

await step(p, 'verify', '03-console-clean', async () => {
  const bad = logs.filter((l) => !/favicon|401|403|Failed to load resource/.test(l)); must(!bad.length, 'console: ' + bad.slice(0, 3).join(' || '));
}, { shot: false });
save(); await b.close();
