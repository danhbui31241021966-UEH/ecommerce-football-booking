// Chủ sân nhiều sân mở liên kết tới một đơn: đơn của sân khác của chính họ thì trang chuyển sang sân đó; đơn của chủ sân khác vẫn "không tìm thấy".
import { start, step, save, loginAs, api, U, W, logs, anchor } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
const call = (expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');return await (${expr})(api)})()`);
await anchor(p, '08:00');
let mine, foreign;

await step(p, 'owner-link', '00-pick-bookings', async () => {
  await loginAs(p, 'chusan1@datsan.local');
  const f = (await call('a=>a.owner.venues()'))[0];
  foreign = (await call(`a=>a.owner.bookings({ venueId: ${f.id} })`))[0];
  must(foreign, 'chusan1 không có đơn nào để làm đơn của người khác');
  await loginAs(p, 'chusan2@datsan.local');
  const vs = await call('a=>a.owner.venues()'); must(vs.length >= 2, 'chusan2 cần ít nhất hai sân');
  for (const v of vs.slice(1)) {
    const l = await call(`a=>a.owner.bookings({ venueId: ${v.id} })`);
    if (l.length) { mine = { ...l[0], venueName: v.name, firstVenueId: vs[0].id }; break; }
  }
  must(mine, 'không có đơn nào ở sân không phải sân đầu của chusan2');
  return `đơn ${mine.code} ở sân ${mine.venueId} (sân đang chọn mặc định ${mine.firstVenueId}); đơn của người khác ${foreign.code}`;
}, { shot: false });

await step(p, 'owner-link', '01-own-other-venue-switches', async () => {
  await p.goto(`${U}/owner-bookings`); await p.waitForSelector('#venue');
  must(Number(await p.locator('#venue').inputValue()) === mine.firstVenueId, 'sân mặc định không phải sân đầu');
  await p.goto(`${U}/owner-bookings?id=${mine.id}`); await p.waitForSelector('#venue');
  await p.waitForFunction((c) => document.body.innerText.includes(c), mine.code, { timeout: 15000 });
  must(Number(await p.locator('#venue').inputValue()) === mine.venueId, 'chưa chuyển sang sân của đơn');
  must(!/Không tìm thấy lịch đặt này/.test(await p.locator('body').innerText()), 'vẫn báo không tìm thấy');
  return `chuyển sang sân ${mine.venueId}, thấy ${mine.code}`;
});

await step(p, 'owner-link', '02-link-from-notification-works', async () => {
  // Cùng đường vào bằng liên kết thông báo: /owner-bookings.html?id=…
  await p.goto(`${U}/owner-bookings.html?id=${mine.id}`); await p.waitForSelector('#venue');
  await p.waitForFunction((c) => document.body.innerText.includes(c), mine.code, { timeout: 15000 });
  return 'dạng .html cũng chạy';
}, { shot: false });

await step(p, 'owner-link', '03-other-owners-booking-still-not-found', async () => {
  await p.goto(`${U}/owner-bookings?id=${foreign.id}`); await p.waitForSelector('#venue');
  await p.waitForFunction(() => /Không tìm thấy lịch đặt này/.test(document.body.innerText), null, { timeout: 15000 });
  must(!(await p.locator('body').innerText()).includes(foreign.code), 'lộ đơn của chủ sân khác');
});

if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
