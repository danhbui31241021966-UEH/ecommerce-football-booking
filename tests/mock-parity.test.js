// Bản mock (js/api-mock.js) chạy được trong Node với localStorage giả và /mock/*.json đọc từ đĩa: kiểm vài điều phải khớp backend mà không cần trình duyệt.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
const PW = 'Matkhau@123';
let mock;
let csrf;

test.before(async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.sessionStorage = globalThis.localStorage;
  globalThis.window = globalThis;
  globalThis.location = { origin: 'http://x', pathname: '/', search: '' };
  globalThis.document = { addEventListener() {}, querySelector: () => null, cookie: '' };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (u) => (String(u).startsWith('/mock/') ? { ok: true, json: async () => JSON.parse(fs.readFileSync(path.join(ROOT, String(u)), 'utf8')) } : realFetch(u));
  mock = await import(pathToFileURL(path.join(ROOT, 'js/api-mock.js')).href);
  csrf = (await mock.handle('GET', '/api/auth/csrf', {})).csrfToken;
});

const call = async (method, p, body) => {
  try {
    const [pathOnly, qs = ''] = p.split('?');
    const v = await mock.handle(method, pathOnly, { query: Object.fromEntries(new URLSearchParams(qs)), body }, csrf);
    if (/\/auth\/(login|logout)/.test(p)) csrf = (await mock.handle('GET', '/api/auth/csrf', {})).csrfToken;
    return { status: 200, v };
  } catch (e) { return { status: e.status || 500, message: e.message }; }
};
const login = async (email) => { const r = await call('POST', '/api/auth/login', { identifier: email, password: PW }); assert.equal(r.status, 200, r.message); };

test('chuông của tài khoản mẫu: tối đa 5 thông báo chưa đọc mỗi tài khoản sau khi nạp mẫu (cùng số với backend)', async () => {
  for (const email of ['chusan1@datsan.local', 'chusan2@datsan.local', 'khach1@datsan.local', 'khach2@datsan.local', 'khach3@datsan.local']) {
    await login(email);
    const n = (await call('GET', '/api/notifications')).v;
    const list = n.notifications || n.items || n;
    const unread = (Array.isArray(list) ? list : []).filter((x) => !x.isRead).length;
    assert.ok(unread <= 5, `${email}: ${unread} chưa đọc`);
  }
});

test('sân tự xác nhận: chủ sân nhận thông báo "đơn mới" trỏ đúng đơn (khớp backend)', async () => {
  await login('khach1@datsan.local');
  const meta = (await call('GET', '/api/meta')).v;
  const date = new Date(Date.parse(`${meta.now.slice(0, 10)}T00:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
  // Một sân tự xác nhận còn ô trống, của chủ sân mẫu.
  let found = null;
  const ownerOf = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(ROOT, 'mock/venues.json'), 'utf8')).map((x) => [x.id, x.ownerId]));
  for (let id = 1; id <= 40 && !found; id += 1) {
    const v = await call('GET', `/api/venues/${id}`);
    if (v.status !== 200 || v.v.requiresApproval || ![2, 3].includes(ownerOf[id])) continue;
    const sc = (await call('GET', `/api/venues/${id}/schedule?date=${date}`)).v;
    const slot = sc.courts.flatMap((c) => c.slots.map((x) => ({ court: c.id, ...x }))).find((x) => x.status === 'available');
    if (slot) found = { id, slot, ownerId: ownerOf[id] };
  }
  assert.ok(found, 'có sân tự xác nhận của chủ sân mẫu còn ô trống');
  const slot = { court: found.slot.court, start: found.slot.start };
  const r = await call('POST', '/api/bookings', { courtId: slot.court, date, start: slot.start });
  assert.equal(r.status, 200, JSON.stringify(r));
  const id = r.v.id ?? r.v.booking?.id;
  await login(found.ownerId === 2 ? 'chusan1@datsan.local' : 'chusan2@datsan.local');
  const n = (await call('GET', '/api/notifications')).v;
  const list = n.notifications || n.items || n;
  const mine = list.filter((x) => x.bookingId === id);
  assert.equal(mine.length, 1);
  assert.equal(mine[0].link, `/owner-bookings.html?id=${id}`);
  assert.match(mine[0].message, /vừa đặt/);
});

test('kèo: người ngoài cuộc bấm "đã nhận khoản trả thêm" nhận 403 trước khi biết trạng thái (khớp backend)', async () => {
  await login('khach1@datsan.local'); // khách mẫu không là đội nào của các kèo mẫu (đội của kèo mẫu là khách nền)
  const matches = (await call('GET', '/api/matches')).v;
  const list = Array.isArray(matches) ? matches : matches.matches || [];
  const m = list[0];
  assert.ok(m, 'có kèo mẫu');
  const r = await call('POST', `/api/matches/${m.id}/topup-received`);
  assert.ok([403, 404].includes(r.status), `${r.status} ${r.message}`);
});

test('chuông: thông báo mới nhất trước theo giờ tạo, của mọi tài khoản mẫu', async () => {
  for (const email of ['chusan1@datsan.local', 'chusan2@datsan.local', 'khach1@datsan.local']) {
    await login(email);
    const n = (await call('GET', '/api/notifications')).v;
    const list = n.items || n.notifications || n;
    for (let i = 1; i < list.length; i += 1) assert.ok(list[i - 1].createdAt >= list[i].createdAt, `${email}: dòng ${i} không giảm dần`);
  }
});

// Trả tại sân: mock cùng luật với backend (đơn luôn chờ chủ sân kể cả sân tự xác nhận, duyệt xong không hạn/QR, sân không bật bị chặn, chỉ chủ sân bật).
test('trả tại sân: luật như backend (sân tự xác nhận vẫn chờ duyệt, không hạn/QR sau duyệt, sân không bật 409, giá trị lạ 400, chủ sân khác 403)', async () => {
  const venues = JSON.parse(fs.readFileSync(path.join(ROOT, 'mock/venues.json'), 'utf8'));
  const autoOn = venues.find((v) => v.allowPayAtVenue && !v.requiresApproval);
  const off = venues.find((v) => !v.allowPayAtVenue && v.isActive && v.ownerId === 2);
  assert.ok(autoOn && venues.some((v) => v.allowPayAtVenue && v.requiresApproval), 'mẫu có sân bật trả tại sân ở cả hai chế độ nhận đặt');
  await login('khach2@datsan.local');
  const meta = (await call('GET', '/api/meta')).v;
  const date = new Date(Date.parse(`${meta.now.slice(0, 10)}T00:00:00Z`) + 2 * 864e5).toISOString().slice(0, 10);
  const freeSlots = async (id) => (await call('GET', `/api/venues/${id}/schedule?date=${date}`)).v.courts.flatMap((c) => c.slots.filter((x) => x.status === 'available').map((x) => ({ courtId: c.id, start: x.start })));
  const [s1, s2, s3] = await freeSlots(autoOn.id);
  const mine = await call('POST', '/api/bookings', { courtId: s1.courtId, date, start: s1.start, payMethod: 'venue' });
  assert.equal(mine.status, 200, mine.message);
  assert.equal(mine.v.status, 'pending');
  assert.equal(mine.v.payMethod, 'venue');
  assert.equal((await call('POST', '/api/bookings', { courtId: s2.courtId, date, start: s2.start })).v.payMethod, 'transfer');
  assert.equal((await call('POST', '/api/bookings', { courtId: s3.courtId, date, start: s3.start, payMethod: 'cash' })).status, 400);
  const [o1] = await freeSlots(off.id);
  assert.equal((await call('POST', '/api/bookings', { courtId: o1.courtId, date, start: o1.start, payMethod: 'venue' })).status, 409);
  // Chủ sân duyệt: không hạn chuyển khoản, không QR, chưa trả; ghi nhận "Đã nhận tiền" sau đó.
  await login(`chusan${autoOn.ownerId - 1}@datsan.local`);
  assert.equal((await call('POST', `/api/owner/bookings/${mine.v.id}/approve`)).status, 200);
  await login('khach2@datsan.local');
  const detail = (await call('GET', `/api/bookings/${mine.v.id}`)).v;
  assert.equal(detail.status, 'confirmed');
  assert.equal(detail.expiresAt, null);
  assert.equal(detail.paymentQr, null);
  assert.equal(detail.paymentStatus, 'unpaid');
  await login(`chusan${autoOn.ownerId - 1}@datsan.local`);
  assert.equal((await call('POST', `/api/owner/bookings/${mine.v.id}/paid`, {})).status, 200);
  // Bật/tắt: chỉ chủ sân của sân đó, và phải là true/false.
  assert.equal((await call('PUT', `/api/owner/venues/${off.id}`, { allowPayAtVenue: 'yes' })).status, 400);
  const other = venues.find((v) => v.ownerId !== autoOn.ownerId && v.ownerId !== undefined && [2, 3].includes(v.ownerId));
  assert.equal((await call('PUT', `/api/owner/venues/${other.id}`, { allowPayAtVenue: true })).status, 403);
  assert.equal((await call('PUT', `/api/owner/venues/${off.id}`, { allowPayAtVenue: true })).v.allowPayAtVenue, true);
});
