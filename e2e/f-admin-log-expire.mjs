// Nhật ký admin: hai loại quá hạn có hai nhãn riêng ở cột thao tác và ô lọc, theo trạng thái trước đó ghi lúc sự kiện (không suy từ câu chữ).
import { start, step, save, loginAs, api, U, W, logs, anchor, mockNow, dayPlus, pickAny } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
await anchor(p, '08:00');
const call = (expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');return await (${expr})(api)})()`);
const UNPAID = 'Quá hạn, khách chưa chuyển khoản', UNANSWERED = 'Quá hạn, chủ sân chưa trả lời';
let unpaid, unanswered;

await step(p, 'admin-log', '00-make-both-kinds', async () => {
  const day = dayPlus((await mockNow(p)).slice(0, 10), 1);
  await loginAs(p, 'khach1@datsan.local');
  const vs = await call('a=>a.venues({})'); const list = Array.isArray(vs) ? vs : vs.venues || vs.items;
  const auto = list.find((v) => !v.requiresApproval && v.vietQr); const manual = list.find((v) => v.requiresApproval);
  must(auto && manual, 'cần một sân tự xác nhận và một sân cần duyệt');
  const a = await pickAny(p, auto.id, day, '10:00'); const m = await pickAny(p, manual.id, day, '10:00');
  const book = (s) => p.evaluate(async ([c, d, st]) => { const { api } = await import('/js/api.js'); return api.createBooking({ courtId: c, date: d, start: st, note: '' }); }, [s.court, day, s.start]);
  unpaid = await book(a); unanswered = await book(m);
  must(unpaid.status === 'confirmed' && unanswered.status === 'pending', `trạng thái ban đầu ${unpaid.status}/${unanswered.status}`);
  await call('a=>a.proto.advanceClock(40)'); // quá cả hạn chủ sân trả lời lẫn hạn chuyển khoản
  await call('a=>a.me()'); await call('a=>a.myBookings()');
  return `${unpaid.code} (chờ chuyển khoản), ${unanswered.code} (chờ chủ sân)`;
}, { shot: false });

await step(p, 'admin-log', '01-labels-and-filter', async () => {
  await loginAs(p, 'admin@datsan.local'); await p.goto(`${U}/admin-logs`); await p.waitForSelector('#log-list .admin-record');
  const opts = await p.locator('#log-action option').allInnerTexts();
  must(opts.includes(UNPAID) && opts.includes(UNANSWERED), 'ô lọc thiếu hai nhãn: ' + opts.join(' | '));
  const rowOf = async (code) => (await p.locator('#log-list .admin-record', { hasText: code }).allInnerTexts()).join(' ').replace(/\s+/g, ' ');
  await p.fill('#log-search', unpaid.code); const t1 = await rowOf(unpaid.code);
  must(t1.includes(UNPAID) && !t1.includes(UNANSWERED), 'đơn chờ chuyển khoản sai nhãn: ' + t1.slice(0, 200));
  await p.fill('#log-search', unanswered.code); const t2 = await rowOf(unanswered.code);
  must(t2.includes(UNANSWERED) && !t2.includes(UNPAID), 'đơn chờ chủ sân sai nhãn: ' + t2.slice(0, 200));
  await p.fill('#log-search', '');
  await p.selectOption('#log-action', { label: UNPAID });
  const only = await p.locator('#log-list').innerText();
  must(only.includes(unpaid.code) && !only.includes(unanswered.code) && !only.includes(UNANSWERED), 'lọc "khách chưa chuyển khoản" lẫn loại kia');
  await p.selectOption('#log-action', { label: UNANSWERED });
  const other = await p.locator('#log-list').innerText();
  must(other.includes(unanswered.code) && !other.includes(unpaid.code) && !other.includes(UNPAID), 'lọc "chủ sân chưa trả lời" lẫn loại kia');
  return 'hai nhãn riêng ở cột thao tác và ô lọc, lọc tách đúng';
}, { shot: true });

if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
