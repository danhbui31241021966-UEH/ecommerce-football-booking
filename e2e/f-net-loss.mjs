// Mất mạng đúng lúc bấm "Đặt sân": khách thấy câu báo mất kết nối, hộp xác nhận không giống đã đặt, mạng có lại bấm lần nữa không ra hai đơn.
// Hai ca: (A) mạng cắt trước khi yêu cầu rời trình duyệt; (B) server đã nhận và tạo đơn nhưng phản hồi không về được trình duyệt.
// Chỉ có nghĩa với backend thật (bản mock không có mạng để mất).
import { start, step, save, loginAs, api, U, W, logs, anchor, mockNow, dayPlus, pickAny, isReal, skip } from './lib.mjs';
const { b, c, p } = await start();
const must = (x, m) => { if (!x) throw new Error(m); };
await p.goto(U + '/about.html');
if (!(await isReal(p))) { skip('netloss', 'all', 'chỉ chạy ở backend: bản mock lưu trong trình duyệt, không có mạng để mất'); save(); await b.close(); process.exit(0); }
// Mạng cắt trước khi yêu cầu rời trình duyệt (kể cả lúc xin mã CSRF) thì chắc chắn chưa tới server: câu "không kết nối được… thử lại" là đúng.
// Yêu cầu đã gửi mà không nhận được phản hồi thì chưa biết kết quả: phải là câu "chưa biết đã ghi nhận hay chưa".
const NOT_SENT = /Không kết nối được tới máy chủ/, UNKNOWN = /Mất kết nối nên chưa biết thao tác vừa rồi đã được ghi nhận hay chưa/;
let day, venueId = 1;
const countFor = (court, start) => p.evaluate(async ([ct, d, st]) => { const { api } = await import('/js/api.js'); const l = await api.myBookings(); return l.filter((x) => x.courtId === ct && x.startAt.startsWith(`${d} ${st}`) && !['cancelled', 'expired', 'rejected'].includes(x.status)).length; }, [court, day, start]);
const open = async (slot) => {
  await p.goto(`${U}/product-detail?id=${venueId}&date=${day}&slot=${encodeURIComponent(slot.start)}&court=${slot.court}&book=1`);
  await p.waitForSelector('#confirm-dialog[open]');
};
const dialogState = () => p.evaluate(() => ({ open: !!document.querySelector('#confirm-dialog[open]'), err: document.querySelector('#dlg-error')?.hidden === false ? document.querySelector('#dlg-error').textContent : '', btn: document.querySelector('#do-book')?.textContent, disabled: document.querySelector('#do-book')?.disabled, path: location.pathname }));

await step(p, 'netloss', '00-setup', async () => {
  await anchor(p, '08:00'); await loginAs(p, 'khach2@datsan.local');
  day = dayPlus((await mockNow(p)).slice(0, 10), 1);
  return day;
}, { shot: false });

for (const [tag, cut, restore] of [
  ['A-cut-before-request', async () => { await c.setOffline(true); }, async () => { await c.setOffline(false); }],
  ['B-response-lost', async () => { await p.route('**/api/bookings', async (r) => { if (r.request().method() === 'POST') { await r.fetch(); await r.abort('connectionreset'); } else r.continue(); }); }, async () => { await p.unroute('**/api/bookings'); }],
]) {
  await step(p, 'netloss', tag, async () => {
    const slot = await pickAny(p, venueId, day, tag.startsWith('A') ? '06:00' : '12:00'); must(slot, 'không còn giờ trống');
    let s1, mid, s2, after;
    const before = await countFor(slot.court, slot.start); must(before === 0, 'giờ chọn đã có đơn của khách');
    await open(slot);
    await cut();
    try {
    await p.click('#do-book'); await p.waitForFunction(() => document.querySelector('#dlg-error') && !document.querySelector('#dlg-error').hidden, null, { timeout: 15000 });
    s1 = await dialogState();
    must((tag.startsWith('A') ? NOT_SENT.test(s1.err) || UNKNOWN.test(s1.err) : UNKNOWN.test(s1.err)), 'câu báo mất kết nối sai: ' + s1.err);
    must(s1.open && s1.path.includes('product-detail'), 'hộp xác nhận/trang đổi sang trạng thái khác sau khi mất mạng: ' + JSON.stringify(s1));
    must(s1.disabled === false, 'nút Đặt sân bị khóa sau lỗi mạng, khách không thử lại được');
    await restore();
    mid = await countFor(slot.court, slot.start);
    await p.click('#do-book');
    await p.waitForFunction(() => /^\/booking(\.html)?$/.test(location.pathname) || !document.querySelector('#confirm-dialog[open]'), null, { timeout: 15000 });
    s2 = await dialogState(); after = await countFor(slot.court, slot.start);
    must(/^\/booking(\.html)?$/.test(s2.path), `bấm lại không tới trang đơn mà ở ${s2.path}: ${s2.err}`);
    must(after === 1, `sau lần bấm thứ hai có ${after} đơn (kỳ vọng 1)`);
    } finally { await restore(); }
    return `câu: "${s1.err.slice(0, 60)}…"; sau lỗi có ${mid} đơn; sau bấm lại ${after} đơn; trang ${s2.path} hộp=${s2.open}${s2.err ? ' lỗi: ' + s2.err.slice(0, 80) : ''}`;
  }, { shot: false });
}
await step(p, 'netloss', '99-console-clean', async () => {
  const bad = logs.filter((l) => !/favicon|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_RESET|net::|Failed to load resource|409/.test(l)); must(!bad.length, 'console: ' + bad.slice(0, 3).join(' || '));
}, { shot: false });
save(); await b.close();
