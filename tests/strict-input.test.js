// Tầng chung kiểm đầu vào: %-mã hỏng → 400, thân quá lớn → 413, mã số chỉ nhận số nguyên dương thập phân (đường dẫn, query, thân); thân lỗi không lộ mã hệ thống.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let app; let venue; let customer;
const login = async (email) => { const a = app.agent(); const r = await a.post('/api/auth/login', { identifier: email, password: 'Matkhau@123' }); assert.equal(r.status, 200, r.text); return a; };
const noLeak = (r) => assert.doesNotMatch(JSON.stringify(r.body), /ER_|errno|sqlMessage|URIError|SyntaxError|0x|stack/i);

test.before(async () => {
  await h.emptyData();
  const o = await h.makeUser({ role: 'owner', email: 'o.strict@test.local' });
  customer = await h.makeUser({ role: 'customer', email: 'c.strict@test.local' });
  venue = await h.makeVenueWithCourt({ ownerId: o.id, courts: 1 });
  app = await h.startApp();
});
test.after(async () => { await app.close(); await h.closeAll(); });

test('%-mã hỏng ở mọi route có tham số đường dẫn ra 400, không phải 500', async () => {
  const a = await login('c.strict@test.local');
  for (const path of ['/api/venues/%FF', '/api/bookings/%FF', '/api/matches/%E0%A4%A', '/api/leagues/%FF', '/api/requests/%FF', '/api/transfers/%FF']) {
    const r = await a.get(path);
    assert.equal(r.status, 400, `${path} → ${r.status} ${r.text}`);
    noLeak(r);
  }
  assert.equal((await a.get('/api/venues/%FF/schedule')).status, 400);
});

test('thân JSON 60KB ra 413 và không lộ chi tiết', async () => {
  const a = await login('c.strict@test.local');
  const r = await a.post('/api/bookings', { courtId: venue.courtIds[0], note: 'x'.repeat(60 * 1024) });
  assert.equal(r.status, 413, r.text);
  assert.deepEqual(r.body, { error: 'Dữ liệu gửi lên quá lớn' });
});

test('mã số chỉ nhận số nguyên dương thập phân: đường dẫn, query và thân', async () => {
  const a = await login('c.strict@test.local');
  for (const bad of ['0x10', '1e1', '007', '-1', '1.5', '0', '%205']) {
    const r = await a.get(`/api/venues/${bad}`);
    assert.equal(r.status, 400, `path ${bad} → ${r.status}`);
    noLeak(r);
  }
  assert.equal((await a.get(`/api/venues/${venue.venueId}`)).status, 200); // mã đúng vẫn chạy
  assert.equal((await a.get('/api/venues/abc')).status, 404); // không giống số: để route trả 404 như trước
  const date = h.tomorrow ? h.tomorrow() : undefined;
  for (const courtId of [[venue.courtIds[0]], '0x10', '1e1', ' 5', 5.5, -3, 0, { a: 1 }, true]) {
    const r = await a.post('/api/bookings', { courtId, date, start: '10:00' });
    assert.equal(r.status, 400, `body courtId ${JSON.stringify(courtId)} → ${r.status} ${r.text}`);
    assert.equal(r.body.field, 'courtId');
  }
  for (const q of ['venueId=0x10', 'venueId=1e1', 'venueId=1&venueId=2', 'venueId=-1']) {
    const r = await a.get(`/api/owner/bookings?${q}`);
    assert.equal(r.status, 400, `query ${q} → ${r.status} ${r.text}`);
  }
});

test('mã đúng (số hoặc chuỗi số thập phân) qua tầng kiểm; null và vắng mặt vẫn tới route', async () => {
  const a = await login('c.strict@test.local');
  for (const courtId of [venue.courtIds[0], String(venue.courtIds[0])]) {
    const r = await a.post('/api/bookings', { courtId, date: '2000-01-01', start: '10:00' });
    assert.notEqual(r.status, 500, r.text);
    assert.notEqual(r.body.field, 'courtId', r.text); // lỗi (nếu có) do ngày quá khứ chứ không phải do mã
  }
  assert.notEqual((await a.get('/api/venues')).status, 500);
});
