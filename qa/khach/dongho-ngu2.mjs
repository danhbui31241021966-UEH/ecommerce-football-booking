// Đồng hồ đếm ngược ở trang đơn chờ chủ sân đồng ý và ở Lịch đặt của tôi, sau khi tab "ngủ" 20 phút (clock.fastForward).
import { open, reset, now, tua, api, txt, shot, login, U } from './h.mjs';
const { b, c, p } = await open();
await reset(p); await tua(p, '10:00');
const today = (await now(p)).slice(0,10);
const add = (d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
await login(p, 'khach1@datsan.local');
const vs = (await api(p, 'a=>a.venues({})')).venues; const v = vs.find(x=>x.requiresApproval);
const sc = await api(p, `a=>a.schedule(${v.id},'${add(today,1)}')`);
const court = sc.courts.find(ct=>ct.slots.some(s=>s.start==='20:00'&&s.status==='available'));
const bk = await api(p, `a=>a.createBooking({courtId:${court.id},date:'${add(today,1)}',start:'20:00'})`);
console.log('đơn', bk.code, bk.status);
await c.clock.install();
await p.goto(U + `/booking.html?id=${bk.id}`); await p.waitForSelector('#cd'); await c.clock.runFor(2000);
console.log('A trang đơn trước:', await txt(p,'#cd'));
await c.clock.fastForward(20*60*1000); await c.clock.runFor(2000);
console.log('A trang đơn sau ngủ 20p:', await txt(p,'#cd').catch(()=>'(mất đồng hồ)'), '| badge', (await p.locator('.badge').allInnerTexts()).join(','));
await p.goto(U + '/my-bookings.html'); await p.waitForTimeout(500);
// đơn mới để thấy đồng hồ ở danh sách
const bk2 = await api(p, `a=>a.createBooking({courtId:${court.id},date:'${add(today,1)}',start:'21:00'})`).catch(e=>'ERR '+e.message);
await p.reload(); await p.waitForTimeout(1000); await c.clock.runFor(2000);
const before = await p.locator('[data-cd]').first().innerText().catch(()=>'-'); console.log('B danh sách trước:', before);
await c.clock.fastForward(20*60*1000); await c.clock.runFor(2000);
console.log('B danh sách sau ngủ 20p:', await p.locator('[data-cd]').first().innerText().catch(()=>'-'));
await shot(p, 'dh-ngu-ds');
await b.close();
