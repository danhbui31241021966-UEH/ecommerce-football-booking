// "Lịch đặt của tôi": tab "Đã kết thúc" chứa đơn đã hủy dù ngày đá chưa tới; "Sắp tới" không chứa; không còn tab tên "Đã qua".
import { start, step, save, loginAs, api, U, W, logs, anchor, mockNow, dayPlus, pickAny } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
await anchor(p, '08:00');
const call = (expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');return await (${expr})(api)})()`);
let code;
await step(p, 'tabs', '00-future-cancelled-booking', async () => {
  const day = dayPlus((await mockNow(p)).slice(0, 10), 2);
  await loginAs(p, 'khach2@datsan.local');
  const vs = await call('a=>a.venues({})'); const list = Array.isArray(vs) ? vs : vs.venues || vs.items;
  const v = list.find((x) => !x.requiresApproval); const s = await pickAny(p, v.id, day, '10:00');
  const bk = await p.evaluate(async ([c, d, st]) => { const { api } = await import('/js/api.js'); return api.createBooking({ courtId: c, date: d, start: st, note: '' }); }, [s.court, day, s.start]);
  await call(`a=>a.cancelBooking(${bk.id}, 'đổi lịch')`);
  code = bk.code; return `${code} ngày ${day} đã hủy`;
}, { shot: false });
await step(p, 'tabs', '01-tab-names-and-content', async () => {
  await p.goto(`${U}/my-bookings`); await p.waitForSelector('[data-tab]');
  const names = (await p.locator('[role=tab]').allInnerTexts()).map((t) => t.replace(/\d+$/, '').trim());
  must(names.includes('Đã kết thúc') && !names.includes('Đã qua'), 'tên tab: ' + names.join(' | '));
  await p.click('[data-tab=upcoming]'); must(!(await p.locator('body').innerText()).includes(code), 'đơn đã hủy nằm ở Sắp tới');
  await p.click('[data-tab=past]'); await p.waitForFunction((c) => document.body.innerText.includes(c), code, { timeout: 10000 });
  return `tab: ${names.join(' | ')}; ${code} nằm ở Đã kết thúc`;
});
if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
