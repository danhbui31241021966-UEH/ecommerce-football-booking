// Mục 1 (lượt sau khởi tạo lại DB): đo số liệu dữ liệu mẫu qua API (admin chỉ đọc + phiên mẫu). In ra stdout.
import { login, adminSess, Sess, sleep } from './lib.mjs';
const a = adminSess(); await a.fetchCsrf();
const pub = new Sess('p'); pub.file = '/dev/null'; pub.save = () => {};
const meta = (await pub.get('/api/meta')).json; const now = meta.now; const today = now.slice(0, 10);
const add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const P = (...x) => console.log(...x);
P('now server:', now);
const users = (await a.get('/api/admin/users')).json; const ur = {}; users.forEach((u) => (ur[u.role] = (ur[u.role] || 0) + 1)); P('người dùng:', users.length, JSON.stringify(ur), '| bị khóa:', users.filter((u) => !u.isActive).length);
const sts = ['pending', 'confirmed', 'completed', 'no_show', 'cancelled', 'rejected', 'expired', 'matching', 'transferred'];
const tot = {}; let sum = 0;
for (const s of sts) { const r = (await a.get(`/api/admin/bookings?status=${s}&withTotal=1`)).json; tot[s] = r.total; sum += r.total; }
const all = (await a.get('/api/admin/bookings?withTotal=1')).json; P('tổng đơn:', all.total, '| cộng theo trạng thái:', sum, JSON.stringify(tot), '| có cờ truncated/limit:', all.truncated, all.limit);
// theo ngày bắt đầu × trạng thái (lọc ?date, đếm total không bị cắt)
const days = []; let first = null, last = null;
for (let i = -25; i <= 5; i++) { const d = add(today, i); const c = {}; let n = 0; for (const s of sts) { const t = (await a.get(`/api/admin/bookings?date=${d}&status=${s}&withTotal=1`)).json.total; if (t) { c[s] = t; n += t; } } if (n) { first ||= d; last = d; } days.push([d, n, c]); }
P('đơn từ', first, 'tới', last);
for (const [d, n, c] of days) if (n) P(' ', d + (d === today ? ' (HÔM NAY)' : ''), n, JSON.stringify(c));
// duyệt theo sân để có chi tiết cho confirmed / pending / expired / no_show
const venues = (await pub.get('/api/venues')).json.venues.map((v) => v.id); P('số sân công khai:', venues.length);
const grab = async (st) => { const arr = []; let cut = 0; for (const v of venues) { const r = (await a.get(`/api/admin/bookings?status=${st}&venueId=${v}&withTotal=1`)).json; if (r.truncated) cut++; arr.push(...r.items); } return { arr, cut }; };
const conf = await grab('confirmed'), pend = await grab('pending'), exp = await grab('expired'), nos = await grab('no_show');
const fk = (arr, k) => JSON.stringify(arr.reduce((c, b) => ((c[b[k]] = (c[b[k]] || 0) + 1), c), {}));
P('confirmed duyệt được', conf.arr.length, '(sân cắt trang', conf.cut + ')', 'paymentStatus', fk(conf.arr, 'paymentStatus'), 'source', fk(conf.arr, 'source'));
const unp = conf.arr.filter((b) => b.paymentStatus !== 'paid'); P(' confirmed chưa trả:', unp.length, unp.map((b) => `${b.id}@${b.startAt.slice(5, 16)}:src=${b.source}:exp=${b.expiresAt}`).join(' | '));
P('pending duyệt được', pend.arr.length, '| pending đã qua giờ bắt đầu:', pend.arr.filter((b) => b.startAt <= now).length, '| đã qua giờ kết thúc:', pend.arr.filter((b) => b.endAt <= now).length, pend.arr.map((b) => `${b.id}@${b.startAt.slice(5, 16)}`).join(' '));
P('confirmed đã QUA giờ kết thúc (chưa có kết quả):', conf.arr.filter((b) => b.endAt <= now).length, conf.arr.filter((b) => b.endAt <= now).slice(0, 8).map((b) => `${b.id}@${b.startAt.slice(5, 16)}:${b.paymentStatus}`).join(' '));
const ms = (arr, f) => { const v = arr.map((x) => x[f]).filter(Boolean).sort(); return v.length ? `${v[0]} → ${v.at(-1)}` : '-'; };
P('expired:', exp.arr.length, 'cắt', exp.cut, '| createdAt', ms(exp.arr, 'createdAt'), '| expiresAt', ms(exp.arr, 'expiresAt'), '| expiresAt null:', exp.arr.filter((b) => !b.expiresAt).length);
const ago24 = new Date(Date.parse(now.replace(' ', 'T') + 'Z') - 864e5).toISOString().slice(0, 19).replace('T', ' ');
P(' expired tạo trong 24h qua (createdAt>' + ago24 + '):', exp.arr.filter((b) => b.createdAt > ago24).length, '| hết hạn trong 24h qua:', exp.arr.filter((b) => b.expiresAt && b.expiresAt > ago24).length, '| expired mà expiresAt tương lai:', exp.arr.filter((b) => b.expiresAt && b.expiresAt > now).length);
const hr = {}; exp.arr.forEach((b) => { const h = b.createdAt.slice(0, 10); hr[h] = (hr[h] || 0) + 1; }); P(' expired theo ngày tạo:', JSON.stringify(hr));
P('no_show:', nos.arr.length, 'cắt', nos.cut, '| startAt', ms(nos.arr, 'startAt'), '| startAt tương lai:', nos.arr.filter((b) => b.startAt > now).length);
// lệch ngày: completed/no_show có giờ đá ở tương lai; đơn tạo sau now (trên mẫu 200 mới nhất + các nhóm đã duyệt)
const sample = (await a.get('/api/admin/bookings?withTotal=1')).json.items;
const allSeen = [...conf.arr, ...pend.arr, ...exp.arr, ...nos.arr, ...sample];
P('đơn tạo SAU now (trên', allSeen.length, 'đơn đã duyệt):', allSeen.filter((b) => b.createdAt > now).length);
const comp = (await a.get('/api/admin/bookings?status=completed&withTotal=1')).json; P('completed: tổng', comp.total, '| mới nhất startAt', comp.items[0]?.startAt, '| trong 200 mới nhất có giờ đá tương lai:', comp.items.filter((b) => b.startAt > now).length);
const canc = await grab('cancelled'); P('cancelled duyệt được', canc.arr.length, 'cắt', canc.cut, '| late_cancel/cancelledBy', fk(canc.arr, 'cancelledBy'), '| startAt', ms(canc.arr, 'startAt'), '| cancelledAt', ms(canc.arr, 'cancelledAt'));
// chusan2 hôm nay
const S = await login(['chusan1', 'chusan2']);
const c2 = (await S.chusan2.get(`/api/owner/bookings?date=${today}&withTotal=1`)).json; P('chusan2 hôm nay:', c2.total, 'đơn', fk(c2.items, 'status'), '| giờ đá khác nhau:', [...new Set(c2.items.map((b) => b.startAt.slice(11, 16)))].length, '(', [...new Set(c2.items.map((b) => b.startAt.slice(11, 16)))].sort().join(' '), ')');
const c2p = (await S.chusan2.get('/api/owner/bookings?status=pending&withTotal=1')).json; P('chusan2 chờ đồng ý:', c2p.total, c2p.items.map((b) => `${b.id}@${b.startAt.slice(5, 16)}`).join(' '));
const c1p = (await S.chusan1.get('/api/owner/bookings?status=pending&withTotal=1')).json; P('chusan1 chờ đồng ý:', c1p.total);
// kèo / pass / tin báo giá / giải
const cnt = (arr, f = 'status') => JSON.stringify((arr || []).reduce((c, x) => ((c[x[f]] = (c[x[f]] || 0) + 1), c), {}));
const k = await login(['khach1']);
const m = (await k.khach1.get('/api/matches')).json; P('kèo công khai:', (m.items || m).length, cnt(m.items || m));
const tr = (await k.khach1.get('/api/transfers')).json; P('pass công khai:', (tr.items || tr).length, cnt(tr.items || tr));
const rq = {}; for (const n of ['chusan1', 'chusan2']) (await S[n].get('/api/owner/requests')).json.forEach((r) => (rq[r.id] = r)); P('tin báo giá (hai chủ sân, gộp):', Object.keys(rq).length, cnt(Object.values(rq)));
const lg = (await pub.get('/api/leagues')).json; P('giải công khai:', (lg.items || lg).length, cnt(lg.items || lg));
const wl = (await k.khach1.get('/api/waitlist/mine')).json; P('hàng chờ khach1:', cnt(wl));
// thông báo chưa đọc của từng tài khoản mẫu
const names = ['khach1', 'khach2', 'khach3', 'chusan1', 'chusan2', ...Array.from({ length: 12 }, (_, i) => 'khachnen' + String(i + 1).padStart(2, '0'))];
import { USERS } from './lib.mjs';
for (let i = 4; i < names.length; i++) USERS[names[i]] = names[i] + '@datsan.local';
const unread = {};
for (const n of names) { const ss = (await login([n]))[n]; const r = (await ss.get('/api/notifications')).json; unread[n] = r.unread; }
P('thông báo chưa đọc theo tài khoản mẫu:', JSON.stringify(unread), '| tối đa:', Math.max(...Object.values(unread)));
const an = (await a.get('/api/notifications')).json; P('admin thông báo chưa đọc:', an.unread);
