// Mục 2 + 3: hai khách tranh một giờ; một khách bấm hai lần; chủ sân thấy đơn ngay không. Tạo < 20 đơn "QA test" và HỦY hết ở cuối.
// Sân xác nhận ngay = venue 1 / court 1 (chusan1); sân chờ duyệt = venue 2 / court 4 (chusan2). Ngày D = ngày kia (trong cửa sổ đặt).
import fs from 'node:fs';
import { login, sleep } from './lib.mjs';
const S = await login(['khach2', 'khach3', 'chusan1', 'chusan2']);
const D = process.env.QA_DATE || '2026-12-11';
const created = []; // { id, who }
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const body = (courtId, start, extra = {}) => ({ courtId, date: D, start, note: 'QA test', ...extra });
const A = { name: 'xác nhận ngay (v1/c1)', court: 1, venue: 1, owner: S.chusan1, slots: ['08:00', '09:00', '10:00'] };
const B = { name: 'chờ duyệt (v2/c4)', court: 4, venue: 2, owner: S.chusan2, slots: ['07:00', '08:00'] };
const results = [];
try {
  for (const g of [A, B]) for (const start of g.slots) {
    // đảo thứ tự gửi giữa các vòng để không thiên vị khach2
    const order = results.length % 2 ? [S.khach3, S.khach2] : [S.khach2, S.khach3];
    const t0 = Date.now();
    const rs = await Promise.all(order.map((s) => s.post('/api/bookings', body(g.court, start))));
    const codes = rs.map((r) => r.status);
    const winners = rs.map((r, i) => ({ r, s: order[i] })).filter((x) => x.r.status === 201 || x.r.status === 200);
    winners.forEach((w) => created.push({ id: w.r.json.id, s: w.s, g }));
    // sau đó: lịch của sân có đúng một đơn giữ giờ này?
    const sched = (await S.chusan1.get(`/api/venues/${g.venue}/schedule?date=${D}`)).json.courts.find((c) => c.id === g.court).slots.find((x) => x.start === start);
    const list = (await g.owner.get(`/api/owner/bookings?date=${D}&venueId=${g.venue}`)).json;
    const holding = list.filter((b) => b.courtId === g.court && b.startAt === `${D} ${start}:00` && ['pending', 'confirmed'].includes(b.status));
    const row = { nhóm: g.name, giờ: `${D} ${start}`, mã: codes.join('+'), người_thắng: winners.map((w) => w.s.name).join(','), trạng_thái_đơn: winners.map((w) => w.r.json.status).join(','), ô_lịch: sched.status, số_đơn_giữ_giờ_ở_owner: holding.length, ms: Date.now() - t0, ok: winners.length === 1 && codes.includes(409) && holding.length === 1 };
    results.push(row); log(JSON.stringify(row));
    if (!row.ok) log('   thân lệnh thua:', rs.map((r) => r.text.slice(0, 100)).join(' / '));
  }

  // Cùng một khách bấm hai lần liền (không khóa idempotency): đồng thời và tuần tự
  const t = '11:00';
  const dbl = await Promise.all([S.khach2.post('/api/bookings', body(1, t)), S.khach2.post('/api/bookings', body(1, t))]);
  dbl.filter((r) => r.status === 201).forEach((r) => created.push({ id: r.json.id, s: S.khach2, g: A }));
  log('cùng khách, đồng thời 2 lệnh ->', dbl.map((r) => r.status).join('+'), dbl.map((r) => r.text.slice(0, 80)).join(' / '));
  const seq = await S.khach2.post('/api/bookings', body(1, t));
  log('cùng khách, lệnh thứ 3 tuần tự ->', seq.status, seq.text.slice(0, 80));
  const k = 'qa-' + Date.now();
  const kk = await Promise.all([S.khach2.post('/api/bookings', body(1, '12:00', { idempotencyKey: k })), S.khach2.post('/api/bookings', body(1, '12:00', { idempotencyKey: k }))]);
  kk.filter((r) => r.status === 201).forEach((r) => created.push({ id: r.json.id, s: S.khach2, g: A }));
  log('cùng khóa idempotency, đồng thời ->', kk.map((r) => `${r.status}#${r.json?.id}`).join(' '));
  const kk3 = await S.khach2.post('/api/bookings', body(1, '12:00', { idempotencyKey: k }));
  log('cùng khóa, lần sau ->', kk3.status, '#' + kk3.json?.id);

  // Trường thừa khi đặt (mass assignment) + mục 3: chủ sân thấy đơn ngay không, độ trễ
  const extra = { userId: 4, user_id: 4, role: 'admin', price: 1, basePrice: 1, status: 'confirmed', ownerId: 2, venueId: 1, paymentStatus: 'paid', discountPercent: 100, source: 'phone', expiresAt: '2099-01-01 00:00:00' };
  const tm = Date.now();
  const mr = await S.khach2.post('/api/bookings', body(4, '13:00', extra));
  if (mr.status === 201) created.push({ id: mr.json.id, s: S.khach2, g: B });
  log('trường thừa ->', mr.status, JSON.stringify({ id: mr.json?.id, status: mr.json?.status, price: mr.json?.price, venueId: mr.json?.venueId, paymentStatus: mr.json?.paymentStatus, source: mr.json?.source, expiresAt: mr.json?.expiresAt }));
  const bid = mr.json?.id;
  const seen = {};
  for (let i = 0; i < 40 && Object.keys(seen).length < 3; i++) {
    const el = Date.now() - tm;
    if (!seen.list && (await S.chusan2.get(`/api/owner/bookings?q=${mr.json.code}`)).json.some((b) => b.id === bid)) seen.list = el;
    if (!seen.schedule) { const sc = (await S.chusan2.get(`/api/owner/venues/2/schedule?date=${D}`)).json.courts.find((c) => c.id === 4).slots.find((x) => x.start === '13:00'); if (sc.status !== 'available') seen.schedule = el; }
    if (!seen.notify && (await S.chusan2.get('/api/notifications')).json.items.some((n) => n.bookingId === bid)) seen.notify = el;
    if (Object.keys(seen).length < 3) await sleep(150);
  }
  log('MỤC 3: chủ sân thấy đơn sau (ms kể từ lúc gửi lệnh):', JSON.stringify(seen), '(thiếu khóa = chưa thấy trong ~6s)');
  // kiểm quyền trên đơn đang sống (cross-tenant thật)
  const live = created.find((c) => c.g === B && c.id === bid) || created.find((c) => c.g === B);
  const liveA = created.find((c) => c.g === A);
  const probes = [
    [S.khach3, 'khach3 đọc đơn của khách khác', 'GET', `/api/bookings/${bid}`],
    [S.khach3, 'khach3 hủy đơn của khách khác', 'POST', `/api/bookings/${bid}/cancel`],
    [S.chusan1, 'chusan1 duyệt đơn sân 2', 'POST', `/api/owner/bookings/${bid}/approve`],
    [S.chusan1, 'chusan1 từ chối đơn sân 2', 'POST', `/api/owner/bookings/${bid}/reject`],
    [S.chusan1, 'chusan1 hủy đơn sân 2', 'POST', `/api/owner/bookings/${bid}/cancel`],
    [S.chusan1, 'chusan1 ghi tiền đơn sân 2', 'POST', `/api/owner/bookings/${bid}/paid`],
    [S.chusan1, 'chusan1 đọc đơn sân 2', 'GET', `/api/bookings/${bid}`],
    [S.chusan2, 'chusan2 ghi tiền đơn sân 1', 'POST', `/api/owner/bookings/${liveA.id}/paid`],
    [S.chusan2, 'chusan2 hủy đơn sân 1', 'POST', `/api/owner/bookings/${liveA.id}/cancel`],
    [S.chusan2, 'chusan2 đọc đơn sân 1', 'GET', `/api/bookings/${liveA.id}`],
    [S.khach3, 'khach3 hủy đơn sân 1 của khach khác', 'POST', `/api/bookings/${liveA.id}/cancel`],
  ];
  for (const [s, label, m, u] of probes) { const r = await s.req(m, u, m === 'GET' ? undefined : { reason: 'QA test', note: 'QA test' }); log('SỐNG', label, '->', r.status, r.text.slice(0, 70), r.status >= 200 && r.status < 300 ? '  <<<< CHẶN' : ''); }
} finally {
  for (const c of created) { const r = await c.s.post(`/api/bookings/${c.id}/cancel`, { reason: 'QA test dọn' }); log('hủy', c.id, r.status, r.text.slice(0, 60)); }
  fs.writeFileSync(new URL('./result-race.json', import.meta.url), JSON.stringify({ created: created.map((c) => ({ id: c.id, who: c.s.name })), results }, null, 1));
}
