// Phân quyền phía giao diện: mỗi vai trò mở trang/dữ liệu không phải của mình thì thấy gì.
// node qa/lead/authz.mjs [base]  → qa/lead/out/authz.json + ảnh qa/lead/out/authz/
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.argv[2] || 'https://ggo.srv1741374.hstgr.cloud';
const OUT = 'qa/lead/out/authz'; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
const rows = [];
async function ctx(role) {
  const c = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await c.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  if (role !== 'guest') await p.evaluate(async (r) => { const { api } = await import('/js/api.js'); await api.proto.quickLogin(r); }, role);
  return { c, p };
}
// Lấy id dữ liệu để thử chéo
const { c: c0, p: p0 } = await ctx('guest');
const S = await p0.evaluate(async () => {
  const { api } = await import('/js/api.js');
  const st = await api.proto.state();
  const pick = (o) => (Array.isArray(o) ? o : Object.values(o || {}));
  const users = pick(st.users).map((u) => ({ id: u.id, role: u.role, email: u.email, name: u.fullName }));
  const demo = {};
  for (const r of ['customer', 'owner', 'admin']) { const u = (await api.proto.quickLogin(r)).user; demo[r] = u.id; }
  await api.proto.quickLogin('guest');
  return { keys: Object.keys(st), users, demo,
    venues: pick(st.venues).map((v) => ({ id: v.id, ownerId: v.ownerId, name: v.name })).slice(0, 12),
    bookings: pick(st.bookings).map((x) => ({ id: x.id, userId: x.userId, venueId: x.venueId, courtId: x.courtId, code: x.code, status: x.status })).slice(0, 40),
    courts: pick(st.courts || []).map((x) => ({ id: x.id, venueId: x.venueId })).slice(0, 40),
    requests: pick(st.requests).map((x) => ({ id: x.id, userId: x.userId })),
    leagues: pick(st.leagues).map((x) => ({ id: x.id, venueId: x.venueId, published: x.published ?? x.publishedAt })),
    transfers: pick(st.transfers).map((x) => ({ id: x.id, bookingId: x.bookingId, status: x.status })).slice(0, 8),
    matches: pick(st.matches).map((x) => ({ id: x.id, hostId: x.hostId ?? x.hostUserId, status: x.status })).slice(0, 8) };
});
await c0.close();
fs.writeFileSync('qa/lead/out/authz-state.json', JSON.stringify(S, null, 1));
console.log('demo', JSON.stringify(S.demo), 'keys', S.keys.join(','));
const venueOf = (bk) => bk.venueId ?? S.courts.find((c) => c.id === bk.courtId)?.venueId;
const myVenues = S.venues.filter((v) => v.ownerId === S.demo.owner).map((v) => v.id);
const otherBk = S.bookings.find((x) => x.userId && x.userId !== S.demo.customer);
const myBk = S.bookings.find((x) => x.userId === S.demo.customer);
const foreignVenueBk = S.bookings.find((x) => !myVenues.includes(venueOf(x)));
const otherReq = S.requests.find((x) => x.userId !== S.demo.customer);
const foreignLeague = S.leagues.find((x) => !myVenues.includes(x.venueId));
console.log(JSON.stringify({ myVenues, otherBk, myBk, foreignVenueBk, otherReq, foreignLeague }));

const OWNER_PAGES = ['/owner', '/owner-schedule', '/owner-bookings', '/owner-leagues', '/owner-requests', '/owner-settings'];
const ADMIN_PAGES = ['/admin', '/admin-bookings', '/admin-logs'];
const CUST_PAGES = ['/my-bookings', '/notifications', '/account', '/cart', '/requests', '/request-new', '/match-new'];
const CASES = {
  guest: [...CUST_PAGES, `/booking?id=${myBk?.id}`, `/request?id=${otherReq?.id}`, ...OWNER_PAGES, ...ADMIN_PAGES],
  customer: [`/booking?id=${otherBk?.id}`, `/request?id=${otherReq?.id}`, ...OWNER_PAGES, `/owner-bookings?id=${otherBk?.id}`, `/owner-league?id=${S.leagues[0]?.id}`, ...ADMIN_PAGES],
  owner: [...ADMIN_PAGES, `/owner-bookings?id=${foreignVenueBk?.id}`, `/owner-league?id=${foreignLeague?.id}`, `/booking?id=${myBk?.id}`, '/my-bookings', '/cart', '/requests', '/account'],
  admin: [...OWNER_PAGES, '/my-bookings', '/cart', '/requests', '/account', `/booking?id=${myBk?.id}`],
};
for (const [role, paths] of Object.entries(CASES)) {
  const { c, p } = await ctx(role);
  for (const path of paths) {
    await p.goto(BASE + path, { waitUntil: 'networkidle' }).catch(() => {});
    await p.waitForTimeout(600);
    const m = await p.evaluate(() => ({ landed: location.pathname + location.search, h1: document.querySelector('h1')?.innerText.trim().slice(0, 80) || '', main: (document.querySelector('main') || document.body).innerText.replace(/\s+/g, ' ').trim().slice(0, 260), nav: [...document.querySelectorAll('header nav a')].map((a) => a.textContent.trim()).filter(Boolean).slice(0, 8).join(' | ') }));
    const name = `${role}-${path.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '')}`;
    await p.screenshot({ path: `${OUT}/${name}.png` });
    rows.push({ role, path, ...m, shot: `${OUT}/${name}.png` });
    console.log(`${role} ${path} → ${m.landed} | ${m.h1} | ${m.main.slice(0, 110)}`);
  }
  await c.close();
}
await b.close();
fs.writeFileSync('qa/lead/out/authz.json', JSON.stringify(rows, null, 1));
