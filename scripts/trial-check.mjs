// Kiểm bản thử production qua proxy cục bộ: cờ production, dev tắt, cookie Secure, quản trị không còn mật khẩu mẫu, hai phiên sạch thấy cùng một đơn.
//   U=http://127.0.0.1:3041 ADMIN_PASSWORD=... node scripts/trial-check.mjs   (mật khẩu quản trị không bao giờ được in)
const U = process.env.U || 'http://127.0.0.1:3041';
const ADMIN = process.env.ADMIN_PASSWORD || '';
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${extra ? ' ' + extra : ''}`); if (!ok) failed += 1; };

function session() {
  let cookie = '', csrf = null;
  const send = async (method, path, body) => {
    if (method !== 'GET' && !csrf) { const r = await fetch(U + '/api/auth/csrf', { headers: { cookie } }); take(r); csrf = (await r.json()).csrfToken; }
    const r = await fetch(U + path, { method, headers: { cookie, 'content-type': 'application/json', ...(csrf && method !== 'GET' ? { 'x-csrf-token': csrf } : {}) }, body: body ? JSON.stringify(body) : undefined });
    take(r);
    if (method === 'POST' && /^\/api\/auth\//.test(path)) csrf = null;
    const text = await r.text();
    return { status: r.status, headers: r.headers, body: text ? JSON.parse(text) : null, text };
  };
  const take = (r) => { for (const c of r.headers.getSetCookie()) cookie = c.split(';')[0]; };
  return { get: (p) => send('GET', p), post: (p, b = {}) => send('POST', p, b), raw: () => cookie };
}

const mode = await (await fetch(U + '/js/mode.js')).text();
check('mode.js báo backend, công cụ dev tắt', /SERVED_BY_API = true/.test(mode) && /DEV_TOOLS = false/.test(mode));
const a = session();
check('/api/meta 200', (await a.get('/api/meta')).status === 200);
check('/api/dev/state 404', (await a.get('/api/dev/state')).status === 404);
const csrf = await fetch(U + '/api/auth/csrf');
const sc = csrf.headers.getSetCookie().find((c) => c.startsWith('fb.sid='));
check('cookie phiên Secure + HttpOnly qua proxy', /Secure/i.test(sc || '') && /HttpOnly/i.test(sc || ''));
const badAdmin = await session().post('/api/auth/login', { identifier: 'admin@datsan.local', password: 'Matkhau@123' });
check('quản trị không vào được bằng mật khẩu mẫu', badAdmin.status === 401, `(${badAdmin.status})`);
if (ADMIN) {
  const ok = await session().post('/api/auth/login', { identifier: 'admin@datsan.local', password: ADMIN });
  check('quản trị vào được bằng mật khẩu bí mật', ok.status === 200, `(${ok.status})`);
}
const guest = session(), owner = session(), owner2 = session();
check('khách mẫu đăng nhập bằng mật khẩu mẫu', (await guest.post('/api/auth/login', { identifier: 'khach1@datsan.local', password: 'Matkhau@123' })).status === 200);
check('chủ sân mẫu đăng nhập bằng mật khẩu mẫu', (await owner.post('/api/auth/login', { identifier: 'chusan1@datsan.local', password: 'Matkhau@123' })).status === 200 && (await owner2.post('/api/auth/login', { identifier: 'chusan2@datsan.local', password: 'Matkhau@123' })).status === 200);
const meta = (await guest.get('/api/meta')).body;
const day = new Date(Date.parse(meta.now.slice(0, 10) + 'T00:00:00Z') + 2 * 864e5).toISOString().slice(0, 10);
const sched = (await guest.get(`/api/venues/2/schedule?date=${day}`)).body;
const slot = sched?.courts?.flatMap((c) => c.slots.filter((s) => s.status === 'available' && s.start >= '08:00').map((s) => ({ courtId: c.id, start: s.start })))[0];
check('có ô trống để đặt', !!slot);
if (slot) {
  const b = await guest.post('/api/bookings', { courtId: slot.courtId, date: day, start: slot.start });
  check('khách đặt sân', b.status === 201, `(${b.status})`);
  const id = b.body?.id;
  const lists = await Promise.all([owner, owner2].map((o) => o.get(`/api/owner/bookings?date=${day}`)));
  check('phiên chủ sân (trình duyệt khác) thấy cùng đơn vừa đặt', lists.some((r) => Array.isArray(r.body) && r.body.some((x) => x.id === id)), `(id ${id})`);
  console.log(`BOOKING_ID=${id}`);
}
process.exit(failed ? 1 : 0);
