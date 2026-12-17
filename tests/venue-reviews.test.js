// Đánh giá sân: ai được đánh giá, mỗi đơn một lần, điểm trung bình/số lượt, thứ tự xếp hạng, dữ liệu mẫu và khớp bản mock. MySQL thật qua HTTP.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const h = require('./helpers');
const { refreshSamples } = require('../src/services/sampleRefresh');

const pw = 'Matkhau@123';
const ROOT = path.join(__dirname, '..');
let app;
let owner;
let n = 0;

const person = async (role, fullName = 'Lê Minh Khách') => {
  const email = `${role}${++n}${Math.random().toString(36).slice(2, 7)}@test.local`;
  return { ...(await h.makeUser({ role, email, fullName, phone: `098${String(n).padStart(7, '0')}` })), email, fullName };
};
const login = async (u) => {
  const a = app.agent();
  assert.equal((await a.post('/api/auth/login', { email: u.email, password: pw })).status, 200);
  return a;
};
let slot = 0;
/** Đơn của user ở sân với trạng thái cho trước (chèn thẳng: đơn đã đá không có đường đặt qua web). */
async function booking(user, v, status = 'completed') {
  slot += 1;
  const day = `2026-01-${String(1 + (slot % 28)).padStart(2, '0')}`;
  const r = await h.db.query(
    `INSERT INTO bookings (code, user_id, venue_id, court_id, start_at, end_at, status, price, base_price, rules_snapshot, policy_snapshot, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 300000, 300000, '', '', ?, ?)`,
    [`T${slot}${Math.random().toString(36).slice(2, 6)}`.slice(0, 20), user.id, v.venueId, v.courtIds[0], `${day} ${String(6 + (slot % 16)).padStart(2, '0')}:00:00`, `${day} ${String(7 + (slot % 16)).padStart(2, '0')}:00:00`, status, '2026-01-01 00:00:00', '2026-01-01 00:00:00'],
  );
  return r.insertId;
}
const venue = () => h.makeVenueWithCourt({ ownerId: owner.id });
const rate = async (user, id, body) => (await login(user)).post(`/api/bookings/${id}/review`, body);

test.before(async () => {
  await h.emptyData();
  owner = await person('owner', 'Chủ Sân Thử');
  app = await h.startApp();
});
test.after(async () => {
  await app.close();
  await h.closeAll();
});

test('chỉ khách có đơn đã đá của chính mình mới đánh giá được; đơn khác, chưa đá, đã hủy, chủ sân, chưa đăng nhập đều bị từ chối', async () => {
  const v = await venue();
  const me = await person('customer');
  const other = await person('customer');
  const done = await booking(me, v, 'completed');
  assert.equal((await app.agent().post(`/api/bookings/${done}/review`, { stars: 5 })).status, 401);
  assert.equal((await rate(other, done, { stars: 5 })).status, 404, 'đơn của người khác');
  assert.equal((await rate(owner, done, { stars: 5 })).status, 403, 'chủ sân');
  for (const status of ['confirmed', 'pending', 'cancelled', 'no_show', 'rejected']) {
    assert.equal((await rate(me, await booking(me, v, status), { stars: 4 })).status, 409, status);
  }
  assert.equal((await h.db.one('SELECT COUNT(*) AS c FROM venue_reviews')).c, 0, 'chưa có đánh giá nào bị ghi');
  const ok = await rate(me, done, { stars: 4, comment: '  Cỏ êm, đèn sáng  ' });
  assert.equal(ok.status, 201, ok.text);
  assert.equal(ok.body.stars, 4);
  assert.equal(ok.body.comment, 'Cỏ êm, đèn sáng');
});

test('mỗi đơn một đánh giá (cả ở mức DB); số sao ngoài 1-5 và nhận xét quá dài bị từ chối', async () => {
  const v = await venue();
  const me = await person('customer');
  const id = await booking(me, v);
  for (const stars of [0, 6, 2.5, '5x', null, undefined]) assert.equal((await rate(me, id, { stars })).status, 400, String(stars));
  assert.equal((await rate(me, id, { stars: 3, comment: 'x'.repeat(501) })).status, 400);
  assert.equal((await rate(me, id, { stars: 3 })).status, 201);
  assert.equal((await rate(me, id, { stars: 5 })).status, 409, 'lần thứ hai');
  assert.equal((await h.db.one('SELECT COUNT(*) AS c FROM venue_reviews WHERE booking_id = ?', [id])).c, 1);
  const u = await h.db.query('SELECT id FROM venue_reviews WHERE booking_id = ?', [id]);
  await assert.rejects(h.db.query('INSERT INTO venue_reviews (booking_id, venue_id, user_id, stars, created_at, updated_at) VALUES (?, ?, ?, 5, NOW(), NOW())', [id, v.venueId, me.id]), /Duplicate/);
  const id2 = await booking(me, v);
  await assert.rejects(h.db.query('INSERT INTO venue_reviews (booking_id, venue_id, user_id, stars, created_at, updated_at) VALUES (?, ?, ?, 6, NOW(), NOW())', [id2, v.venueId, me.id]), /check|constraint/i);
  assert.equal(u.length, 1);
});

test('điểm trung bình và số lượt ở thẻ sân và chi tiết sân; tên người đánh giá rút gọn; thứ tự xếp hạng', async () => {
  const { rankByRating } = await import(pathToFileURL(path.join(ROOT, 'js/ui/rating.js')).href);
  const names = {};
  const mk = async (name, stars) => {
    const v = await venue();
    await h.db.query('UPDATE venues SET name = ? WHERE id = ?', [name, v.venueId]);
    for (const s of stars) {
      const u = await person('customer', 'Nguyễn Văn Hùng');
      assert.equal((await rate(u, await booking(u, v), { stars: s })).status, 201);
    }
    names[v.venueId] = name;
    return v.venueId;
  };
  const tag = `XH${Date.now()}`;
  const a = await mk(`${tag} Sao4`, [5, 4, 4, 4]); // 4,25 -> 4,3 (4 lượt)
  const b = await mk(`${tag} Sao43 ít`, [5, 4, 4]); // 4,33 -> 4,3 (3 lượt)
  const c = await mk(`${tag} Sao5`, [5]); // 5,0
  const d = await mk(`${tag} Chua`, []);
  const list = (await app.agent().get('/api/venues')).body.venues.filter((x) => x.name.startsWith(tag));
  const byId = Object.fromEntries(list.map((x) => [x.id, x]));
  assert.deepEqual([byId[a].ratingAverage, byId[a].ratingCount], [4.3, 4]);
  assert.deepEqual([byId[b].ratingAverage, byId[b].ratingCount], [4.3, 3]);
  assert.deepEqual([byId[c].ratingAverage, byId[c].ratingCount], [5, 1]);
  assert.deepEqual([byId[d].ratingAverage, byId[d].ratingCount], [null, 0]);
  const detail = (await app.agent().get(`/api/venues/${a}`)).body;
  assert.deepEqual([detail.ratingAverage, detail.ratingCount], [4.3, 4]);
  assert.deepEqual(rankByRating(list).map((x) => x.id), [c, a, b], 'điểm giảm dần, bằng điểm thì nhiều lượt trước, sân chưa có lượt bị loại');
  const rv = (await app.agent().get(`/api/venues/${a}/reviews`)).body;
  assert.equal(rv.items.length, 4);
  assert.ok(rv.items.every((x) => x.authorName === 'Nguyễn V. H.'), 'không lộ họ tên đầy đủ');
  assert.ok(!JSON.stringify(rv).includes('098'), 'không lộ số điện thoại');
});

test('dữ liệu mẫu: mục xếp hạng có nội dung, điểm khác nhau, mỗi đơn một đánh giá, không gắn vào khách thật hay khách demo; làm mới mẫu bổ sung được mà không dựng lại', async () => {
  await require('../src/seed').resetDemo({ reviews: true });
  const stat = async () => h.db.query('SELECT venue_id, COUNT(*) AS n, ROUND(AVG(stars), 1) AS a FROM venue_reviews GROUP BY venue_id');
  const before = await stat();
  assert.ok(before.length >= 20, `số sân có đánh giá: ${before.length}`);
  assert.ok(new Set(before.map((r) => String(r.a))).size >= 5, 'điểm trung bình khác nhau giữa các sân');
  assert.ok(new Set(before.map((r) => r.n)).size >= 4, 'số lượt khác nhau giữa các sân');
  const bad = await h.db.query(`SELECT r.id FROM venue_reviews r JOIN bookings b ON b.id = r.booking_id JOIN users u ON u.id = r.user_id
    WHERE b.status <> 'completed' OR b.user_id <> r.user_id OR b.venue_id <> r.venue_id OR r.user_id <= 6 OR u.email NOT LIKE '%@datsan.local'`);
  assert.deepEqual(bad, []);
  assert.ok((await h.db.query('SELECT stars FROM venue_reviews GROUP BY stars')).length >= 3, 'đủ nhiều mức sao');
  // Chạy lại làm mới mẫu: đã làm rồi thì không thêm gì.
  const again = await refreshSamples();
  assert.equal(again.reviews, 0);
  assert.deepEqual(await stat(), before);
  // DB đang chạy chưa có đánh giá (mới áp migration): làm mới mẫu tự thêm, không xóa gì.
  const users = (await h.db.one('SELECT COUNT(*) AS c FROM users')).c;
  await h.db.query('TRUNCATE TABLE venue_reviews');
  await h.db.query("DELETE FROM sample_runs WHERE kind = 'review'");
  const refreshed = await refreshSamples();
  assert.ok(refreshed.reviews > 0 && !refreshed.errors.length, JSON.stringify(refreshed));
  assert.equal((await stat()).length, before.length);
  assert.equal((await h.db.one('SELECT COUNT(*) AS c FROM users')).c, users);
  // khach1 vẫn còn đơn đã đá chưa đánh giá để tự thử.
  const free = await h.db.one("SELECT COUNT(*) AS c FROM bookings b LEFT JOIN venue_reviews r ON r.booking_id = b.id WHERE b.user_id = 4 AND b.status = 'completed' AND r.id IS NULL");
  assert.ok(free.c >= 1);
});

test('bản mock cho cùng kết quả ở các điểm trên', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage = globalThis.localStorage;
  globalThis.window = globalThis;
  globalThis.location = { origin: 'http://x', pathname: '/', search: '' };
  globalThis.document = { addEventListener() {}, querySelector: () => null, cookie: '' };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => (String(u).startsWith('/mock/') ? { ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(ROOT, String(u)), 'utf8')) } : realFetch(u));
  const mock = await import(pathToFileURL(path.join(ROOT, 'js/api-mock.js')).href);
  const { rankByRating } = await import(pathToFileURL(path.join(ROOT, 'js/ui/rating.js')).href);
  let csrf = (await mock.handle('GET', '/api/auth/csrf', {})).csrfToken;
  const call = async (method, p, body) => {
    try {
      const v = await mock.handle(method, p, { query: {}, body }, csrf);
      if (/\/auth\/(login|logout)/.test(p)) csrf = (await mock.handle('GET', '/api/auth/csrf', {})).csrfToken;
      return { status: 200, v };
    } catch (e) { return { status: e.status || 500 }; }
  };
  const as = async (email) => assert.equal((await call('POST', '/api/auth/login', { identifier: email, password: pw })).status, 200);

  await call('POST', '/api/auth/logout');
  assert.equal((await call('POST', '/api/bookings/1/review', { stars: 5 })).status, 401);
  await as('khach1@datsan.local');
  const mine = (await call('GET', '/api/bookings/mine')).v;
  const done = mine.find((b) => b.status === 'completed' && !b.review);
  const open = mine.find((b) => b.status === 'confirmed');
  assert.ok(done && open);
  assert.equal((await call('POST', `/api/bookings/${open.id}/review`, { stars: 5 })).status, 409);
  assert.equal((await call('POST', `/api/bookings/${done.id}/review`, { stars: 6 })).status, 400);
  await as('khach2@datsan.local');
  assert.equal((await call('POST', `/api/bookings/${done.id}/review`, { stars: 5 })).status, 404);
  await as('chusan1@datsan.local');
  assert.equal((await call('POST', `/api/bookings/${done.id}/review`, { stars: 5 })).status, 403);
  await as('khach1@datsan.local');
  assert.equal((await call('POST', `/api/bookings/${done.id}/review`, { stars: 4, comment: 'Sân ổn' })).status, 200);
  assert.equal((await call('POST', `/api/bookings/${done.id}/review`, { stars: 4 })).status, 409);
  const venues = (await call('GET', '/api/venues')).v.venues;
  assert.ok(venues.filter((x) => x.ratingCount > 0).length >= 20);
  const ranked = rankByRating(venues);
  assert.ok(ranked.length >= 20 && new Set(ranked.map((x) => x.ratingAverage)).size >= 5);
  const rv = (await call('GET', `/api/venues/${done.venueId}/reviews`)).v;
  assert.ok(rv.items.some((x) => x.comment === 'Sân ổn' && x.authorName === 'Lê M. K.'));
});
