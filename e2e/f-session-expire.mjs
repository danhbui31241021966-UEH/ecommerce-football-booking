// Phiên hết hạn giữa lúc đặt sân: khách được báo rõ là phiên đã hết hạn (không bị chuyển sang đăng nhập âm thầm), đăng nhập lại thì
// quay về đúng giờ đó, hộp xác nhận mở lại với ghi chú đã gõ, và bấm đặt lần nữa ra đúng một đơn.
// Backend: phiên hết hạn bằng cách xóa cookie phiên của trình duyệt (server thấy phiên mới, rỗng). Mock: đăng xuất phiên mock.
import { start, step, save, loginAs, api, U, W, logs, anchor, mockNow, dayPlus, pickAny, isReal } from './lib.mjs';
const { b, c, p } = await start();
const must = (x, m) => { if (!x) throw new Error(m); };
const NOTE = 'Cần thêm bóng, áo bib';
let day, slot;
await step(p, 'session-expire', '00-setup', async () => {
  await anchor(p, '08:00'); await loginAs(p, 'khach2@datsan.local');
  day = dayPlus((await mockNow(p)).slice(0, 10), 1);
  slot = await pickAny(p, 1, day, '06:00'); must(slot, 'không còn giờ trống');
  return `${day} ${slot.start} sân ${slot.court}`;
}, { shot: false });
await step(p, 'session-expire', '01-expired-while-booking', async () => {
  await p.goto(`${U}/product-detail?id=1&date=${day}&slot=${encodeURIComponent(slot.start)}&court=${slot.court}&book=1`);
  await p.waitForSelector('#confirm-dialog[open]');
  await p.fill('#note', NOTE);
  if (await isReal(p)) await c.clearCookies(); else await api(p, 'a=>a.logout()');
  await p.click('#do-book');
  await p.waitForURL(/login/);
  const next = new URL(p.url()).searchParams.get('next') || '';
  must(/product-detail/.test(next) && /book=1/.test(next), 'next không quay lại đúng giờ: ' + next);
  await p.waitForSelector('.toast, [role=status]', { timeout: 5000 });
  const said = await p.evaluate(() => [...document.querySelectorAll('.toast, [role=status]')].map((e) => e.textContent).join(' | '));
  must(/hết hạn/.test(said), 'không báo phiên hết hạn: ' + said);
  return said.slice(0, 100);
});
await step(p, 'session-expire', '02-back-with-note', async () => {
  await p.fill('input[name=identifier]', 'khach2@datsan.local');
  await p.fill('input[name=password]', 'Matkhau@123');
  await p.click('button[type=submit]');
  await p.waitForSelector('#confirm-dialog[open]');
  const v = await p.inputValue('#note');
  must(v === NOTE, `ghi chú sau khi quay lại là "${v}"`);
  return 'ghi chú còn nguyên';
});
await step(p, 'session-expire', '03-book-once', async () => {
  await p.click('#do-book'); await p.waitForURL(/booking/);
  const n = await p.evaluate(async ([ct, d, st]) => { const { api } = await import('/js/api.js'); return (await api.myBookings()).filter((x) => x.courtId === ct && x.startAt.startsWith(`${d} ${st}`) && !['cancelled', 'expired', 'rejected'].includes(x.status)).length; }, [slot.court, day, slot.start]);
  must(n === 1, `số đơn ở giờ này là ${n}`);
  return 'đúng một đơn';
});
if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
