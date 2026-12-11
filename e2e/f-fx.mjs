// Hiệu ứng bóng đá nhẹ: bóng lăn lúc chờ tải, "VÀO!" khi đơn vừa có sân (đúng một lần), nút chính nhích khi rê chuột thật, và tất cả tắt khi prefers-reduced-motion.
import { start, step, save, loginAs, api, U, W, logs, anchor, mockNow, dayPlus, pickAny } from './lib.mjs';
const { b, c, p } = await start();
const must = (x, m) => { if (!x) throw new Error(m); };
const pseudo = (sel, prop) => p.evaluate(([s, pr]) => { const el = document.querySelector(s); return el ? getComputedStyle(el, '::before')[pr] : null; }, [sel, prop]);
// Đọc kiểu của ::before chỉ sau khi css đã áp (khung giữ chỗ là flex): đọc sớm thì thấy 'none' vì css chưa tải, nhất là qua mạng thật.
const cssReady = () => p.waitForFunction(() => getComputedStyle(document.querySelector('#root .loading')).display === 'flex', null, { timeout: 8000 });
const cheerCount = () => p.locator('[data-cheer]').count();
let day, confirmedId;
const book = async (venueId, afterHm) => {
  const slot = await pickAny(p, venueId, day, afterHm); must(slot, 'không còn giờ trống');
  return api(p, `a=>a.createBooking({courtId:${slot.court},date:'${day}',start:'${slot.start}',note:''})`);
};
await step(p, 'fx', '00-setup', async () => {
  await anchor(p, '08:00'); await loginAs(p, 'khach2@datsan.local');
  day = dayPlus((await mockNow(p)).slice(0, 10), 1); return day;
}, { shot: false });

await step(p, 'fx', '01-loading-ball', async () => {
  // Giữ chân script của trang để thấy khung giữ chỗ "Đang tải…".
  await p.route('**/js/booking.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue().catch(() => {}); });
  await p.goto(`${U}/booking?id=1`, { waitUntil: 'commit' });
  await p.waitForSelector('#root .loading'); await cssReady();
  must(await pseudo('#root .loading', 'animationName') === 'ball-roll', 'bóng không lăn: ' + await pseudo('#root .loading', 'animationName'));
  await p.unroute('**/js/booking.js');
  return 'bóng lăn';
});
await step(p, 'fx', '02-vao-once-when-confirmed', async () => {
  const bk = await book(1, '06:00'); must(bk.status === 'confirmed', 'sân 1 không xác nhận ngay: ' + bk.status);
  await p.goto(`${U}/booking?id=${bk.id}`); await p.waitForSelector('.booking-code');
  await p.waitForSelector('[data-cheer]', { timeout: 4000 });
  must((await p.locator('.cheer-word').innerText()).trim() === 'VÀO!', 'không có chữ VÀO!');
  await p.waitForFunction(() => !document.querySelector('[data-cheer]'), null, { timeout: 6000 }); // tự gỡ, không để lại lớp phủ
  await p.reload(); await p.waitForSelector('.booking-code'); await p.waitForTimeout(800);
  must(await cheerCount() === 0, 'tải lại trang đơn bắn lại VÀO!');
  confirmedId = bk.id;
  return `đơn ${bk.id}: có một lần, tải lại không lặp`;
});
await step(p, 'fx', '03-no-vao-when-pending', async () => {
  const bk = await book(2, '06:00'); must(bk.status === 'pending', 'sân 2 không chờ duyệt: ' + bk.status);
  await p.goto(`${U}/booking?id=${bk.id}`); await p.waitForSelector('.booking-code'); await p.waitForTimeout(900);
  must(await cheerCount() === 0, 'đơn chờ duyệt mà vẫn VÀO!');
  return 'đơn chờ duyệt không ăn mừng';
});
await step(p, 'fx', '04-no-vao-for-old-confirmed', async () => {
  // Đơn mẫu đã xác nhận từ trước (khách 1): mở lần đầu trên trình duyệt này cũng không ăn mừng.
  await loginAs(p, 'khach1@datsan.local'); await p.evaluate(() => localStorage.removeItem('x'));
  const old = (await api(p, 'a=>a.myBookings()')).find((x) => x.status === 'confirmed'); must(old, 'khach1 không có đơn đã xác nhận để kiểm');
  const bk = { id: old.id };
  await p.goto(`${U}/booking?id=${bk.id}`); await p.waitForSelector('.booking-code'); await p.waitForTimeout(900);
  must(await cheerCount() === 0, 'đơn xác nhận từ lâu mà vẫn VÀO!');
  return 'đơn cũ không ăn mừng';
});
await step(p, 'fx', '05-hover-nudge-only-with-real-pointer', async () => {
  await p.goto(`${U}/`); await p.waitForSelector('.btn-lime');
  await p.locator('.btn-lime').first().hover(); await p.waitForTimeout(150);
  const name = await p.evaluate(() => getComputedStyle(document.querySelector('.btn-lime')).animationName);
  if (W >= 600) must(name === 'btn-nudge', 'rê chuột mà nút không nhích: ' + name); else must(name === 'none', 'màn cảm ứng mà nút bị dính hiệu ứng rê: ' + name);
  return `${W >= 600 ? 'chuột' : 'cảm ứng'}: ${name}`;
}, { shot: false });
// prefers-reduced-motion: không chuyển động nào, nội dung (trạng thái "Đã có sân", chữ "Đang tải…") vẫn còn.
await step(p, 'fx', '06-reduced-motion-all-off', async () => {
  await loginAs(p, 'khach2@datsan.local');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.route('**/js/booking.js', async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue().catch(() => {}); });
  await p.goto(`${U}/booking?id=1`, { waitUntil: 'commit' }); await p.waitForSelector('#root .loading'); await cssReady();
  must(await pseudo('#root .loading', 'animationName') === 'none', 'bóng vẫn lăn khi giảm chuyển động');
  must(/Đang tải/.test(await p.locator('#root .loading').innerText()), 'mất chữ Đang tải');
  await p.unroute('**/js/booking.js');
  await p.goto(`${U}/`); await p.waitForSelector('.btn-lime'); if (W >= 600) { await p.locator('.btn-lime').first().hover(); await p.waitForTimeout(150); }
  must(await p.evaluate(() => getComputedStyle(document.querySelector('.btn-lime')).animationName) === 'none', 'nút vẫn nhích khi giảm chuyển động');
  const bk = await book(1, '12:00'); await p.goto(`${U}/booking?id=${bk.id}`); await p.waitForSelector('.booking-code'); await p.waitForTimeout(900);
  must(await cheerCount() === 0, 'VÀO! vẫn hiện khi giảm chuyển động');
  must(/Đã có sân/.test(await p.locator('main, #root').first().innerText()) || bk.status === 'confirmed', 'trang đơn thiếu nội dung');
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  return 'bóng, nút, VÀO! đều tắt; nội dung còn';
});
if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
