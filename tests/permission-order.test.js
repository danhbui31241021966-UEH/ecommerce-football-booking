// Người không liên quan tới một kèo / pass / báo giá phải nhận 403/404 từ mọi thao tác, không bao giờ 400/409 (câu báo trạng thái làm lộ việc kèo
// có khoản trả thêm, đã chốt, đã có đội... cho người không có quyền biết). Thử trên mọi kèo, pass, tin nhờ báo giá và chào giá của dữ liệu mẫu.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let app;
let outsider; let ownerOut;
const pw = 'Matkhau@123';
const login = async (u) => { const a = app.agent(); assert.equal((await a.post('/api/auth/login', { email: u.email, password: pw })).status, 200); return a; };

test.before(async () => {
  await h.loadDemo();
  app = await h.startApp();
  outsider = { ...(await h.makeUser({ role: 'customer', email: 'ngoai-kheo@test.local' })), email: 'ngoai-kheo@test.local' };
  ownerOut = { ...(await h.makeUser({ role: 'owner', email: 'chu-ngoai@test.local' })), email: 'chu-ngoai@test.local' };
});
test.after(async () => { await app.close(); await h.closeAll(); });

const OK = [401, 403, 404];

test('khách ngoài cuộc: mọi thao tác trên kèo của người khác là 403/404, không lộ trạng thái bằng 409', async () => {
  const a = await login(outsider);
  const bad = [];
  const ids = (await h.db.query('SELECT id FROM matches ORDER BY id')).map((r) => r.id);
  assert.ok(ids.length >= 4);
  for (const id of ids) {
    const probes = [
      ['POST', `/api/matches/${id}/topup-received`, undefined],
      ['POST', `/api/matches/${id}/result`, { winner: 'host' }],
      ['PUT', `/api/matches/${id}/bank`, { bin: '970436', account: '0123456789', accountName: 'NGUOI NGOAI' }],
      ['DELETE', `/api/matches/${id}`, undefined],
    ];
    for (const [m, p, body] of probes) {
      const r = m === 'POST' ? await a.post(p, body) : m === 'PUT' ? await a.put(p, body) : await a.del(p);
      if (!OK.includes(r.status)) bad.push(`${m} ${p} -> ${r.status} ${JSON.stringify(r.body).slice(0, 80)}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('chủ sân ngoài cuộc: thao tác của chủ sân trên kèo, pass, báo giá của sân khác là 403/404', async () => {
  const a = await login(ownerOut);
  const bad = [];
  const probe = async (m, p, body) => {
    const r = m === 'POST' ? await a.post(p, body) : await a.del(p);
    if (!OK.includes(r.status)) bad.push(`${m} ${p} -> ${r.status} ${JSON.stringify(r.body).slice(0, 80)}`);
  };
  for (const { id } of await h.db.query('SELECT id FROM matches ORDER BY id')) {
    await probe('POST', `/api/owner/matches/${id}/confirm-part`, { part: 'host' });
    await probe('POST', `/api/owner/matches/${id}/reject-guest`, { reason: 'thử' });
    await probe('POST', `/api/owner/matches/${id}/result`, { winner: 'host' });
    await probe('POST', `/api/owner/matches/${id}/cancel`, { reason: 'thử' });
    await probe('POST', `/api/owner/matches/${id}/refund`, { part: 'host' });
  }
  for (const { id } of await h.db.query('SELECT id FROM transfers ORDER BY id')) {
    await probe('POST', `/api/owner/transfers/${id}/confirm`, {});
    await probe('POST', `/api/owner/transfers/${id}/reject`, { reason: 'thử' });
  }
  for (const { id } of await h.db.query('SELECT id FROM offers ORDER BY id')) await probe('DELETE', `/api/owner/offers/${id}`);
  assert.deepEqual(bad, []);
});

test('khách ngoài cuộc: hủy, rút, nhận pass và chọn chào giá của người khác', async () => {
  const a = await login(outsider);
  const bad = [];
  const probe = async (m, p, body) => {
    const r = m === 'POST' ? await a.post(p, body) : await a.del(p);
    if (!OK.includes(r.status)) bad.push(`${m} ${p} -> ${r.status} ${JSON.stringify(r.body).slice(0, 80)}`);
  };
  for (const { id } of await h.db.query('SELECT id FROM requests ORDER BY id')) {
    await probe('DELETE', `/api/requests/${id}`);
    await probe('POST', `/api/requests/${id}/accept`, { offerId: 1 });
  }
  for (const { id } of await h.db.query('SELECT id FROM transfers ORDER BY id')) await probe('DELETE', `/api/transfers/${id}`);
  for (const { id } of await h.db.query("SELECT id FROM bookings WHERE status IN ('confirmed','pending','completed') ORDER BY id LIMIT 12")) await probe('POST', `/api/bookings/${id}/transfer`, { askPrice: 100000 });
  assert.deepEqual(bad, []);
});
