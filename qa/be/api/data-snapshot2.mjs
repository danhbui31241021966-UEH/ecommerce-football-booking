// Mục 7 (chi tiết): đếm chính xác theo ngày × trạng thái bằng bộ lọc (không bị cắt trang 200) và lịch sử hôm nay theo từng sân.
import { adminSess, Sess } from './lib.mjs';
const a = adminSess(); await a.fetchCsrf();
const pub = new Sess('p'); pub.file = '/dev/null'; pub.save = () => {};
const now = (await pub.get('/api/meta')).json.now; const today = now.slice(0, 10);
const add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
console.log('now', now);
const sts = ['pending', 'confirmed', 'completed', 'no_show', 'cancelled', 'rejected', 'expired', 'matching', 'transferred'];
for (let i = -1; i <= 3; i++) { const d = add(today, i); const c = {}; for (const s of sts) { const t = (await a.get(`/api/admin/bookings?date=${d}&status=${s}&withTotal=1`)).json.total; if (t) c[s] = t; } console.log(d + (i === 0 ? ' (HÔM NAY)' : ''), JSON.stringify(c)); }
// hôm nay: đơn confirmed/pending đã qua giờ kết thúc (lẽ ra phải có kết quả đã đá/bùng), duyệt theo từng sân để không bị cắt trang
const venues = (await pub.get('/api/venues')).json.venues.map((v) => v.id);
let passedOpen = [], playedToday = 0, todayAll = 0, cut = 0, sample = [];
for (const v of venues) { const r = (await a.get(`/api/admin/bookings?date=${today}&venueId=${v}&withTotal=1`)).json; if (r.total > r.items.length) cut++; todayAll += r.total; for (const b of r.items) { if (['completed', 'no_show'].includes(b.status)) playedToday++; if (['pending', 'confirmed'].includes(b.status) && b.endAt <= now) { passedOpen.push(b); } } }
console.log('hôm nay tổng (cộng theo sân):', todayAll, '| sân bị cắt trang:', cut, '| đã đá/bùng ghi nhận hôm nay:', playedToday);
console.log('hôm nay: đơn confirmed/pending ĐÃ QUA giờ kết thúc mà chưa có kết quả:', passedOpen.length, passedOpen.slice(0, 5).map((b) => `${b.id}:${b.status}:${b.startAt}→${b.endAt}:pay=${b.paymentStatus}`).join(' | '));
const hist = (await a.get('/api/admin/bookings?status=completed&withTotal=1')).json; console.log('completed toàn bộ:', hist.items.map((b) => `${b.id}@${b.startAt}`).join(' '));
for (const s of ['no_show', 'cancelled', 'rejected']) { const r = (await a.get(`/api/admin/bookings?status=${s}&withTotal=1`)).json; console.log(s, r.total, r.items.map((b) => `${b.id}@${b.startAt.slice(0, 10)}`).join(' ').slice(0, 220)); }
const exp = (await a.get('/api/admin/bookings?status=expired&withTotal=1')).json.items; const dates = [...new Set(exp.map((b) => b.startAt.slice(0, 10)))].sort(); console.log('expired (200 mới nhất) trải trên ngày:', dates.join(','));
const paid = (await a.get('/api/admin/bookings?status=confirmed&withTotal=1')).json.items; const pc = {}; paid.forEach((b) => (pc[b.paymentStatus] = (pc[b.paymentStatus] || 0) + 1)); console.log('confirmed (200 mẫu) paymentStatus:', JSON.stringify(pc));
