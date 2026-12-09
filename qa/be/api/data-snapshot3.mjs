// Mục 7 (bổ sung): toàn bộ đơn expired (giờ tạo/hết hạn) và đơn confirmed (đã nhận tiền hay chưa), duyệt theo từng sân để không bị cắt trang 200.
import { adminSess, Sess } from './lib.mjs';
const a = adminSess(); await a.fetchCsrf();
const pub = new Sess('p'); pub.file = '/dev/null'; pub.save = () => {};
const venues = (await pub.get('/api/venues')).json.venues.map((v) => v.id);
const exp = [], conf = []; let cut = 0;
for (const v of venues) for (const [st, arr] of [['expired', exp], ['confirmed', conf]]) { const r = (await a.get(`/api/admin/bookings?status=${st}&venueId=${v}&withTotal=1`)).json; if (r.total > r.items.length) cut++; arr.push(...r.items); }
console.log('expired:', exp.length, '| confirmed:', conf.length, '| sân bị cắt trang:', cut);
const mm = (arr, f) => { const v = arr.map((x) => x[f]).filter(Boolean).sort(); return `${v[0]} → ${v.at(-1)}`; };
console.log('expired createdAt', mm(exp, 'createdAt'), '| expiresAt', mm(exp, 'expiresAt'));
console.log('expired có expiresAt = null:', exp.filter((b) => !b.expiresAt).length); const dur = exp.filter((b) => b.expiresAt).map((b) => (Date.parse(b.expiresAt.replace(' ', 'T') + 'Z') - Date.parse(b.createdAt.replace(' ', 'T') + 'Z')) / 60000); const hist = {}; dur.forEach((m) => (hist[Math.round(m)] = (hist[Math.round(m)] || 0) + 1)); console.log('expired: (expiresAt - createdAt) phút →', JSON.stringify(hist));
const hrs = {}; exp.forEach((b) => { const h = b.createdAt.slice(0, 13); hrs[h] = (hrs[h] || 0) + 1; }); console.log('expired theo giờ tạo:', JSON.stringify(hrs));
console.log('expired: expiresAt trước now?', exp.filter((b) => b.expiresAt && b.expiresAt > '2026-12-09 08:45:00').length, 'cái còn hạn trong tương lai (bất thường)');
const fk = (arr, k) => { const c = {}; arr.forEach((b) => (c[b[k]] = (c[b[k]] || 0) + 1)); return JSON.stringify(c); };
console.log('expired paymentStatus', fk(exp, 'paymentStatus'), 'source', fk(exp, 'source'));
console.log('confirmed paymentStatus', fk(conf, 'paymentStatus'), 'source', fk(conf, 'source'));
const unp = conf.filter((b) => b.paymentStatus !== 'paid'); console.log('confirmed chưa nhận tiền:', unp.length, unp.slice(0, 8).map((b) => `${b.id}@${b.startAt}:exp=${b.expiresAt}:${b.source}`).join(' | '));
console.log('confirmed createdAt', mm(conf, 'createdAt'));
const ch = {}; conf.forEach((b) => { const h = b.createdAt.slice(0, 10); ch[h] = (ch[h] || 0) + 1; }); console.log('confirmed theo ngày tạo:', JSON.stringify(ch));
