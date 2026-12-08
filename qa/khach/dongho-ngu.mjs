// Lỗi: đếm ngược hạn chuyển khoản chạy bằng setInterval trừ dần; tab bị đóng băng (điện thoại sang app ngân hàng) thì
// khi quay lại trang vẫn hiện "còn mm:ss" + mã QR dù đơn đã quá hạn. Mô phỏng bằng clock.fastForward (đồng hồ nhảy, timer chỉ chạy 1 lần).
import { open, reset, now, tua, api, txt, shot, login, U } from './h.mjs';
const { b, c, p, logs } = await open();
await reset(p); await tua(p, '10:00');
const today = (await now(p)).slice(0,10);
const add = (d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
await login(p, 'khach1@datsan.local');
const bk = await api(p, `a=>a.createBooking({courtId:15,date:'${add(today,1)}',start:'20:00'})`);
await c.clock.install();
await p.goto(U + `/booking.html?id=${bk.id}`); await p.waitForSelector('.qr-card');
await c.clock.runFor(2000);
console.log('trước:', await txt(p, '#pay-cd'));
await c.clock.fastForward(20 * 60 * 1000); // ngủ 20 phút
await c.clock.runFor(2000);
console.log('sau ngủ 20 phút:', await txt(p, '#pay-cd').catch(()=>'(không còn đồng hồ)'), '| QR còn:', await p.locator('.qr-card').count(), '| badge:', (await p.locator('.badge').allInnerTexts()).join(','));
await shot(p, 'dh-ngu-20p');
// bấm giả lập chuyển khoản trên trang cũ -> chuyện gì xảy ra?
if (await p.locator('[data-sim-go=ok]').count()) { await p.click('[data-sim-go=ok]'); await c.clock.runFor(6000); await p.waitForTimeout(1500); console.log('sau bấm chuyển trên trang cũ:', (await p.locator('.badge').allInnerTexts()).join(','), '|', (await p.locator('.notice').allInnerTexts()).join('//')); }
console.log(logs); await b.close();
