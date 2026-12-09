// Bổ sung mục 2: (a) 6 lệnh đồng thời (3 mỗi khách) vào một ô; (b) khách khác hủy/đọc đơn SỐNG của khách A (đối tượng đúng). Hủy mọi đơn tạo ra.
import { login } from './lib.mjs';
const S = await login(['khach2', 'khach3', 'chusan1']);
const D = '2026-12-11'; const created = [];
const log = (...a) => console.log(new Date().toISOString().slice(11, 23), ...a);
const b = (c, s) => ({ courtId: c, date: D, start: s, note: 'QA test' });
try {
  const sess = [S.khach2, S.khach3, S.khach2, S.khach3, S.khach2, S.khach3];
  const rs = await Promise.all(sess.map((s) => s.post('/api/bookings', b(6, '06:00'))));
  rs.forEach((r, i) => r.status === 201 && created.push({ id: r.json.id, s: sess[i] }));
  const codes = rs.map((r) => r.status);
  const list = (await S.chusan1.get(`/api/owner/bookings?date=${D}&venueId=3`)).json.filter((x) => x.courtId === 6 && x.startAt === `${D} 06:00:00` && ['pending', 'confirmed'].includes(x.status));
  log('6 lệnh đồng thời (v3/c6 06:00) ->', codes.join(','), '| đơn giữ ô:', list.length);
  // đơn SỐNG của khach2 ở sân 1 (xác nhận ngay)
  const mine = await S.khach2.post('/api/bookings', b(1, '13:00')); if (mine.status === 201) created.push({ id: mine.json.id, s: S.khach2 });
  log('khach2 tạo đơn sống', mine.status, mine.json?.status);
  const id = mine.json.id;
  for (const [s, l, m, u] of [[S.khach3, 'khach3 đọc', 'GET', `/api/bookings/${id}`], [S.khach3, 'khach3 hủy', 'POST', `/api/bookings/${id}/cancel`], [S.khach3, 'khach3 sửa tk hoàn', 'PUT', `/api/bookings/${id}/refund-bank`], [S.khach3, 'khach3 đăng pass', 'POST', `/api/bookings/${id}/transfer`]]) {
    const r = await s.req(m, u, m === 'GET' ? undefined : { reason: 'QA test', bin: '970436', account: '123456789', accountName: 'QA', askPrice: 1000 });
    log('SỐNG', l, '->', r.status, r.text.slice(0, 60), r.status < 300 ? '<<<< CHẶN' : '');
  }
  const own = await S.khach2.get(`/api/bookings/${id}`); log('chủ đơn vẫn đọc được, trạng thái', own.json?.status);
} finally { for (const c of created) { const r = await c.s.post(`/api/bookings/${c.id}/cancel`, { reason: 'QA test dọn' }); log('hủy', c.id, r.status); } }
