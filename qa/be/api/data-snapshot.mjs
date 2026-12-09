// Mục 7: số liệu "dữ liệu đang vận hành", chỉ đọc (phiên admin + vài phiên mẫu). In bảng; so ngày với now của /api/meta.
import { login, adminSess, Sess } from './lib.mjs';
const S = await login(['khach1', 'chusan1', 'chusan2']);
const a = adminSess(); await a.fetchCsrf();
const pub = new Sess('p'); pub.file = '/dev/null'; pub.save = () => {};
const meta = (await pub.get('/api/meta')).json; const now = meta.now; const today = now.slice(0, 10);
console.log('now (server):', now, '| máy chạy script (VN):', new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 19).replace('T', ' '));
const add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const all = (await a.get('/api/admin/bookings?withTotal=1')).json;
console.log('tổng lịch đặt:', all.total, '| items trả về:', all.items.length, '(giới hạn trang)');
const statuses = {}; for (const st of ['pending', 'confirmed', 'completed', 'no_show', 'cancelled', 'rejected', 'expired', 'matching']) { const r = await a.get(`/api/admin/bookings?status=${st}&withTotal=1`); statuses[st] = r.json.total; }
console.log('theo trạng thái (toàn bộ):', JSON.stringify(statuses));
console.log('\nTheo ngày bắt đầu (start_at) × trạng thái:');
const rowsByDay = {};
for (let i = -14; i <= 4; i++) { const d = add(today, i); const r = (await a.get(`/api/admin/bookings?date=${d}&withTotal=1`)).json; const c = {}; r.items.forEach((b) => (c[b.status] = (c[b.status] || 0) + 1)); rowsByDay[d] = { total: r.total, ...c }; console.log(d + (d === today ? ' (HÔM NAY)' : ''), JSON.stringify(rowsByDay[d]), r.total > r.items.length ? '(cắt trang!)' : ''); }
// ngày lệch so với now
const items = all.items;
const stale = items.filter((b) => ['pending', 'confirmed'].includes(b.status) && b.endAt < now);
const expiredHold = items.filter((b) => ['pending', 'confirmed'].includes(b.status) && b.expiresAt && b.expiresAt < now);
const futureCreated = items.filter((b) => b.createdAt && b.createdAt > now);
const completedFuture = items.filter((b) => ['completed', 'no_show'].includes(b.status) && b.startAt > now);
console.log('\nLệch ngày so với now:');
console.log(' đơn pending/confirmed đã qua giờ kết thúc:', stale.length, stale.slice(0, 5).map((b) => `${b.id}@${b.startAt}`).join(' '));
console.log(' đơn pending/confirmed có hạn (expiresAt) đã qua:', expiredHold.length, expiredHold.slice(0, 5).map((b) => `${b.id}:${b.status}:${b.expiresAt}`).join(' '));
console.log(' đơn tạo SAU now:', futureCreated.length, '| completed/no_show mà giờ đá ở tương lai:', completedFuture.length);
const startMin = items.map((b) => b.startAt).sort()[0], startMax = items.map((b) => b.startAt).sort().at(-1), cMin = items.map((b) => b.createdAt).sort()[0], cMax = items.map((b) => b.createdAt).sort().at(-1);
console.log(' phạm vi startAt:', startMin, '→', startMax, '| createdAt:', cMin, '→', cMax);
const logs = (await a.get('/api/admin/logs')).json; console.log(' admin logs:', logs.length, 'dòng,', logs.at(-1)?.createdAt, '→', logs[0]?.createdAt);
const bySource = {}; items.forEach((b) => (bySource[b.source] = (bySource[b.source] || 0) + 1)); console.log(' nguồn đơn:', JSON.stringify(bySource));
// kèo / pass / tin nhờ báo giá / giải / thông báo
const cnt = (arr, f = 'status') => { const c = {}; (arr || []).forEach((x) => (c[x[f]] = (c[x[f]] || 0) + 1)); return JSON.stringify(c); };
const m = (await S.khach1.get('/api/matches')).json; console.log('\nkèo mở (công khai):', (m.items || m).length, cnt(m.items || m));
const tr = (await S.khach1.get('/api/transfers')).json; console.log('pass mở (công khai):', (tr.items || tr).length, cnt(tr.items || tr));
const rq = [...(await S.chusan1.get('/api/owner/requests')).json, ...(await S.chusan2.get('/api/owner/requests')).json]; console.log('tin nhờ báo giá (thấy bởi hai chủ sân, có thể trùng):', rq.length, cnt(rq), '| id', [...new Set(rq.map((x) => x.id))].join(','));
const myreq = (await S.khach1.get('/api/requests/mine')).json; console.log('tin nhờ của khach1:', cnt(myreq));
const lg = (await pub.get('/api/leagues')).json; console.log('giải công khai:', (lg.items || lg).length, cnt(lg.items || lg));
for (const k of ['chusan1', 'chusan2']) { const r = (await S[k].get('/api/owner/leagues')).json; console.log(' giải của', k + ':', r.map((x) => `${x.id}:${x.status}`).join(' ')); }
for (const k of ['khach1', 'chusan1', 'chusan2']) { const n = (await S[k].get('/api/notifications')).json; const ds = n.items.map((x) => x.createdAt).sort(); console.log('thông báo', k + ':', n.items.length, 'chưa đọc', n.unread, '| từ', ds[0], 'đến', ds.at(-1), n.items.some((x) => x.createdAt > now) ? '<<< có thông báo SAU now' : ''); }
const ven = (await pub.get('/api/venues')).json.venues; console.log('sân công khai:', ven.length);
const w = await S.khach1.get('/api/waitlist/mine'); console.log('hàng chờ khach1:', cnt(w.json));
