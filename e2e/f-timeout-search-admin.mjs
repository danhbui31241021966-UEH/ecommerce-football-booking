// Đồng hồ đếm ngược sau khi tab bị đóng băng, tìm sân lúc khuya, tìm tên không dấu, khu quản trị chỉ cho admin.
// Soi điều khách thấy: còn bao lâu, QR còn hay không, có sang ngày mai không, có bị chặn không.
import { start, step, save, loginAs, anchor, api, pickCourt, dayPlus, U, W, logs } from './lib.mjs';
const { b, c, p } = await start();
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
// Đồng hồ trình duyệt do Playwright điều khiển để giả lập tab nền: timer chỉ chạy được một nhịp trong khi thời gian nhảy xa.
if (!process.env.FAKE_HM) await c.clock.install({ time: Date.now() });

await step(p, 'cd', '01-frozen-timer-still-shows-true-time-and-expiry', async () => {
  const now = await anchor(p, '08:00');
  // Mock lấy "bây giờ" từ đồng hồ trình duyệt, nên tua đồng hồ trình duyệt là đủ. Bản thật có giờ của server: tab nền trôi cả thế giới thật,
  // nên bài tua cả đồng hồ server (dev route) cùng lúc, nếu không đơn không bao giờ quá hạn ở phía server.
  const real = await p.evaluate(async () => (await import('/js/api.js')).MODE === 'real');
  const forward = async (ms) => {
    // Server trước, trình duyệt sau: đồng hồ trình duyệt nhảy làm bộ đếm chạm 0 và tải lại đơn, lúc đó server phải đã ở giờ mới.
    if (real) await p.evaluate(async (m) => (await import('/js/api.js')).api.proto.advanceClock(m), ms / 60000);
    await c.clock.fastForward(ms);
  };
  const day = dayPlus(now.slice(0, 10), 1);
  await loginAs(p, 'khach1@datsan.local');
  const court = await pickCourt(p, 1, day, '19:00');
  must(court, 'không có sân trống 19:00 để đặt');
  const bk = await api(p, `a=>a.createBooking({ courtId: ${court}, date: '${day}', start: '19:00', note: '' })`);
  must(bk.status === 'confirmed' && bk.expiresAt, 'đơn thử phải ở trạng thái đã có sân, chờ chuyển khoản: ' + JSON.stringify([bk.status, bk.expiresAt]));
  await p.goto(`${U}/booking?id=${bk.id}`);
  await p.waitForSelector('#pay-cd');
  must(await p.locator('.qr-card').count() === 1, 'đơn còn hạn phải có khung QR');
  const mins = async () => { const t = await p.locator('#pay-cd').innerText(); const m = t.match(/còn (\d+):(\d+)/); return m ? +m[1] * 60 + +m[2] : null; };
  const before = await mins(); must(before > 13 * 60 && before <= 15 * 60, 'ban đầu phải còn khoảng 15 phút: ' + before);
  // tab chạy nền 4 phút: timer đóng băng, giờ thật vẫn trôi
  await forward(4 * 60 * 1000);
  await p.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(400);
  const mid = await mins();
  must(mid !== null && mid <= 11 * 60 + 5 && mid >= 10 * 60, `sau 4 phút nền phải còn khoảng 11 phút, đang hiện ${mid}s (${await p.locator('#pay-cd').innerText()})`);
  // quá hạn khi tab nền: quay lại không còn QR, báo hết hạn
  await forward(12 * 60 * 1000);
  await p.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(1500);
  must(await p.locator('.qr-card').count() === 0, 'đã quá hạn mà vẫn còn khung QR');
  const body = (await p.locator('#root').innerText()).replace(/\s+/g, ' ');
  must(/hết hạn|Quá hạn/i.test(body), 'không báo đơn hết hạn: ' + body.slice(0, 200));
  return `ban đầu ${before}s, sau 4 phút nền ${mid}s, quá hạn: không còn QR`;
});

await step(p, 'search', '02-late-night-default-day-moves-on', async () => {
  await anchor(p, '23:30');
  await p.goto(U + '/products.html');
  await p.waitForSelector('.venue-card');
  await p.waitForTimeout(600);
  const pressed = await p.locator('#f-days [aria-pressed=true]').getAttribute('data-date');
  const mock = await api(p, 'a=>a.meta()');
  const tomorrow = dayPlus(mock.now.slice(0, 10), 1);
  must(pressed === tomorrow, `lúc 23:30 ngày mặc định phải là ngày mai ${tomorrow}, đang là ${pressed}`);
  const sum = await p.locator('#summary').innerText();
  must(!/Không sân nào còn giờ trống/.test(sum) && /còn \d+ giờ trống/.test(sum), 'ngày mai phải có sân còn giờ: ' + sum);
  must(/Hôm nay đã hết giờ/.test(sum), 'chưa nói cho khách vì sao đang xem ngày mai: ' + sum);
  must(await p.locator('.venue-card .slot-pill:not(.more)').count() > 0, 'không có ô giờ nào để chọn');
  return sum;
});

await step(p, 'search', '03-daytime-default-day-stays-today', async () => {
  await anchor(p, '10:00');
  await p.goto(U + '/products.html');
  await p.waitForSelector('.venue-card');
  const pressed = await p.locator('#f-days [aria-pressed=true]').getAttribute('data-date');
  const mock = await api(p, 'a=>a.meta()');
  must(pressed === mock.now.slice(0, 10), `ban ngày phải mở hôm nay ${mock.now.slice(0, 10)}, đang là ${pressed}`);
  must(!/Hôm nay đã hết giờ/.test(await p.locator('#summary').innerText()), 'ban ngày không được báo hết giờ');
});

await step(p, 'search', '04-name-search-without-accents', async () => {
  await anchor(p, '08:00');
  const titles = async (q) => { await p.goto(`${U}/products.html?q=${encodeURIComponent(q)}`); await p.waitForSelector('#summary:not(:has-text("Đang tìm"))'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300); return (await p.locator('.venue-card .title').allTextContents()).map((t) => t.trim()); };
  const withAccent = await titles('Tý Đô'); must(withAccent.some((t) => /Tý Đô/.test(t)), 'có dấu mà không ra Tý Đô: ' + withAccent);
  const plain = await titles('ty do'); must(plain.some((t) => /Tý Đô/.test(t)), 'gõ "ty do" không ra Tý Đô: ' + JSON.stringify(plain));
  const tp = await titles('thanh phat'); must(tp.some((t) => /Thành Phát/.test(t)), 'gõ "thanh phat" không ra Thành Phát: ' + JSON.stringify(tp));
  const none = await titles('zzzzqq'); must(none.length === 0, 'tên không có thì không ra sân: ' + none);
  return `"ty do" → ${plain.length} sân, "thanh phat" → ${tp.length} sân`;
});

await step(p, 'admin', '05-admin-area-blocks-non-admin', async () => {
  const pages = ['admin.html', 'admin-bookings.html', 'admin-logs.html'];
  const check = async (who) => {
    for (const pg of pages) {
      await p.goto(`${U}/${pg}`); await p.waitForTimeout(1200);
      const main = (await p.locator('main').innerText()).replace(/\s+/g, ' ');
      must(/dành cho quản trị viên/.test(main), `${who} vào ${pg}: không có câu chặn: ${main.slice(0, 120)}`);
      must(await p.locator('.admin-heading, .admin-tools, .data-panel').count() === 0, `${who} vào ${pg}: vẫn thấy khung quản trị`);
    }
  };
  await p.goto(U + '/'); await p.evaluate(async () => { await (await import('/js/api.js')).api.logout().catch(() => {}); });
  await check('khách chưa đăng nhập');
  await loginAs(p, 'khach1@datsan.local'); await check('khách hàng');
  await loginAs(p, 'chusan1@datsan.local'); await check('chủ sân');
  await loginAs(p, 'admin@datsan.local');
  for (const pg of pages) { await p.goto(`${U}/${pg}`); await p.waitForSelector('.admin-heading', { timeout: 8000 }); }
  return 'khách, khách hàng, chủ sân bị chặn ở cả 3 trang; admin vào được';
});

await step(p, 'cd', '06-console-clean', async () => {
  const bad = logs.filter((l) => !/favicon|403|401|Failed to load resource/.test(l)); must(!bad.length, 'console: ' + bad.slice(0, 3).join(' || '));
}, { shot: false });
save(); await b.close();
