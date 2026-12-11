// Danh sách đơn bị cắt ở 200 đơn mới nhất: câu báo "đang hiện … trong N", N đúng, và lọc ngày/tìm kiếm tới được đơn nằm ngoài 200 đầu.
// Mock: dựng thêm đơn quá khứ trong kho localStorage (bản mẫu chỉ có vài chục đơn). Backend: dùng dữ liệu seed sẵn có.
import { start, step, save, loginAs, api, U, W, logs, anchor, mockNow, dayPlus, skip, isReal, pickAny } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
const REAL = await (async () => { await p.goto(U + '/about.html'); return isReal(p); })();
const LIMIT = 200;
const pageInfo = (expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');const l=await (${expr})(api);return {page:l.page,first:l.slice(0,${LIMIT}).map(x=>({id:x.id,code:x.code,startAt:x.startAt})),n:l.length}})()`);
const note = () => p.locator('#truncated-note, #feedback').allInnerTexts().then((t) => t.join(' ').replace(/\s+/g, ' '));
const expectSentence = (text, total) => must(new RegExp(`Đang hiện ${LIMIT} đơn mới nhất trong ${total} đơn`).test(text), `câu báo cắt sai (tổng thật ${total}): ${text.slice(0, 200)}`);
// Một đơn cũ hơn 200 đơn đầu: duyệt lùi theo ngày (mỗi ngày là một lần gọi lọc theo ngày của chính API).
const findOld = async (listWithDate, first) => {
  const seen = new Set(first.map((x) => x.id)); let d = first[first.length - 1].startAt.slice(0, 10);
  for (let i = 0; i < 120; i++, d = dayPlus(d, -1)) {
    const r = await p.evaluate(`(async()=>{const {api}=await import('/js/api.js');return (await (${listWithDate})(api,'${d}')).map(x=>({id:x.id,code:x.code,startAt:x.startAt}))})()`);
    const hit = r.find((x) => !seen.has(x.id)); if (hit) return { ...hit, date: d };
  }
  return null;
};

const scanOwner = async () => {
  let best = { total: -1 };
  for (const acc of ['chusan1@datsan.local', 'chusan2@datsan.local']) {
    await loginAs(p, acc);
    const vs = await api(p, 'a=>a.owner.venues()');
    for (const v of vs) { const r = await pageInfo(`a=>a.owner.bookings({venueId:${v.id}})`); if (r.page.total > best.total) best = { acc, venueId: v.id, total: r.page.total, first: r.first, page: r.page }; }
  }
  return best;
};

await step(p, 'cut200', '00-setup', async () => {
  await anchor(p, '08:00');
  if (!REAL) {
    // 260 đơn đã đá của khách 4 ở sân 1, rải 90 ngày quá khứ; mã không trùng đơn mẫu.
    await p.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('sannhanh.mock')); const st = JSON.parse(localStorage.getItem(key));
      const base = st.bookings.find((x) => x.userId === 4 && x.venueId === 1) || st.bookings[0];
      const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      for (let i = 0; i < 260; i++) {
        const d = new Date(Date.parse(today) - (1 + (i % 90)) * 86400000).toISOString().slice(0, 10); const h = String(6 + (i % 16)).padStart(2, '0');
        const id = ++st.ids.booking;
        st.bookings.push({ ...base, id, code: 'SN9' + String(id).padStart(4, '0').slice(-4), userId: 4, venueId: base.venueId, startAt: `${d} ${h}:00:00`, endAt: `${d} ${h}:59:00`, status: 'completed', paymentStatus: 'paid', expiresAt: null, createdAt: `${d} 05:00:00` });
      }
      localStorage.setItem(key, JSON.stringify(st));
    });
  }
  if (REAL) {
    // Số đơn mẫu thay theo ngày nạp và theo bản dựng, nên không giả định trước: đo sân nhiều đơn nhất của chủ sân và số đơn hiện có của khách,
    // rồi cho khách đặt rồi hủy bằng API thật đúng số vòng để cả sân đó và khách đó vượt LIMIT (đơn đã hủy vẫn là đơn trong danh sách).
    const day = dayPlus((await mockNow(p)).slice(0, 10), 1);
    const top = await scanOwner();
    await loginAs(p, 'khachnen01@datsan.local');
    const before = (await pageInfo('a=>a.myBookings()')).page.total;
    const rounds = Math.max(LIMIT + 1 - top.total, LIMIT + 1 - before, 0);
    must(rounds <= 400, `cần ${rounds} vòng đặt-rồi-hủy để vượt ${LIMIT} đơn (sân cao nhất ${top.total}, khách ${before}): dữ liệu mẫu bất thường`);
    for (let i = 0; i < rounds; i++) {
      const slot = await pickAny(p, top.venueId, day, '06:00'); must(slot, 'hết giờ trống để tạo đơn');
      const r = await p.evaluate(async ([c, d, st]) => { const { api } = await import('/js/api.js'); try { const x = await api.createBooking({ courtId: c, date: d, start: st }); await api.cancelBooking(x.id || x.booking?.id, 'thử'); return 'ok'; } catch (e) { return 'err ' + e.status + ' ' + e.message; } }, [slot.court, day, slot.start]);
      must(r === 'ok', `tạo đơn qua API thật bị chặn sau ${i} vòng: ${r}`);
    }
    return `backend: sân ${top.venueId} có ${top.total} đơn, khachnen01 ${before} → ${(await pageInfo('a=>a.myBookings()')).page.total} đơn (đặt rồi hủy ${rounds} lần)`;
  }
  return 'mock: thêm 260 đơn quá khứ';
}, { shot: false });

let ownerAcc, ownerVenue;
await step(p, 'cut200', '01-owner-sentence-and-date-filter', async () => {
  const best = await scanOwner();
  must(best.total > LIMIT, `không có sân nào của chủ sân có hơn ${LIMIT} đơn (cao nhất ${best.total})`);
  ownerAcc = best.acc; ownerVenue = best.venueId;
  await loginAs(p, best.acc);
  await p.goto(`${U}/owner-bookings`); await p.waitForSelector('#venue'); await p.selectOption('#venue', String(best.venueId)); await p.waitForSelector('#truncated-note');
  expectSentence(await note(), best.total);
  const old = await findOld(`(a,d)=>a.owner.bookings({venueId:${best.venueId},date:d})`, best.first);
  must(old, 'không tìm thấy đơn nằm ngoài 200 đơn đầu trong 120 ngày lùi');
  await p.fill('#date', old.date); await p.dispatchEvent('#date', 'change');
  await p.waitForFunction((c) => document.body.innerText.includes(c), old.code, { timeout: 15000 });
  return `${best.acc} sân ${best.venueId}: tổng ${best.total}; lọc ngày ${old.date} thấy đơn ${old.code} (ngoài 200 đầu)`;
}, { shot: false });

await step(p, 'cut200', '02-admin-sentence-and-search', async () => {
  await loginAs(p, 'admin@datsan.local');
  const r = await pageInfo('a=>a.admin.bookings({})');
  must(r.page.total > LIMIT, `admin chỉ có ${r.page.total} đơn`);
  await p.goto(`${U}/admin-bookings`); await p.waitForFunction(() => /Đang hiện/.test(document.querySelector('#feedback')?.textContent || ''));
  expectSentence(await note(), r.page.total);
  const first = new Set(r.first.map((x) => x.id));
  const all = await p.evaluate(`(async()=>{const {api}=await import('/js/api.js');const out=[];for(const s of ['completed','cancelled','confirmed','expired']){const l=await api.admin.bookings({status:s});out.push(...l.map(x=>({id:x.id,code:x.code})));}return out})()`);
  const old = all.find((x) => !first.has(x.id));
  must(old, 'không có đơn nào ngoài 200 đầu ở các trạng thái thử');
  await p.fill('#booking-search', old.code); await p.click('#booking-filter');
  await p.waitForFunction((c) => document.querySelector('#booking-list')?.innerText.includes(c), old.code, { timeout: 15000 });
  // Lọc theo ngày đá (ô "Ngày đá"): tới được đơn nằm ngoài 200 đầu mà không cần biết mã.
  const day = (await p.evaluate(`(async()=>{const {api}=await import('/js/api.js');const l=await api.admin.bookings({q:'${old.code}'});return l.find(x=>x.code==='${old.code}')?.startAt})()`)).slice(0, 10);
  await p.fill('#booking-search', ''); await p.fill('#booking-date', day); await p.dispatchEvent('#booking-date', 'change');
  await p.waitForFunction((c) => document.querySelector('#booking-list')?.innerText.includes(c), old.code, { timeout: 15000 });
  const onDay = await p.evaluate(`(async()=>{const {api}=await import('/js/api.js');const l=await api.admin.bookings({date:'${day}'});return {n:l.length,all:l.every(x=>x.startAt.startsWith('${day}'))}})()`);
  must(onDay.all, 'lọc ngày trả đơn ngày khác');
  return `tổng ${r.page.total}; tìm mã ${old.code} (ngoài 200 đầu) ra đơn; lọc ngày ${day} (${onDay.n} đơn) cũng tới được`;
}, { shot: false });

await step(p, 'cut200', '03-customer-sentence', async () => {
  let found = null;
  const CUS = ['khach1', 'khach2', 'khach3', ...Array.from({ length: 11 }, (_, i) => 'khachnen' + String(i + 1).padStart(2, '0'))].map((x) => x + '@datsan.local');
  const counts = [];
  for (const acc of CUS) {
    await loginAs(p, acc);
    const r = await pageInfo('a=>a.myBookings()'); if (r.page.total > LIMIT) { found = { acc, total: r.page.total }; break; }
    counts.push(`${acc.split('@')[0]}=${r.page.total}`);
  }
  if (!found) { skip('cut200', '03-customer-sentence', `seed không có khách demo nào quá 200 đơn (${counts.join(' ')})`); return 'bỏ qua: không khách nào quá 200'; }
  await p.goto(`${U}/my-bookings.html`); await p.waitForSelector('#truncated-note');
  expectSentence(await note(), found.total);
  return `${found.acc}: tổng ${found.total}`;
}, { shot: false });

if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
