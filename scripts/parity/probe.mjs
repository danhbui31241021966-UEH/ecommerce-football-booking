// Đo cùng một bộ kịch bản trên mock (Node, js/api-mock.js) và backend (HTTP), in JSON để so.
//   node scripts/parity/probe.mjs mock <kịch bản|all>
//   node scripts/parity/probe.mjs real http://127.0.0.1:3008 <kịch bản|all>
import { makeMock, makeReal } from './driver.mjs';

const [kind, ...rest] = process.argv.slice(2);
const base = kind === 'real' ? rest.shift() : null;
const want = rest[0] || 'all';
const d = kind === 'mock' ? await makeMock() : makeReal(base);

const USERS = { admin: 'admin@datsan.local', o1: 'chusan1@datsan.local', o2: 'chusan2@datsan.local', k1: 'khach1@datsan.local', k2: 'khach2@datsan.local', k3: 'khach3@datsan.local' };
const loginAll = async (names = Object.keys(USERS)) => { for (const n of names) await d.login(n, USERS[n]); };
const by = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
const day = (s) => String(s).slice(0, 10);
const addDays = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const diffDays = (a, b) => Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
const st = (r) => r.status;
const arr = (r) => (Array.isArray(r.data) ? r.data : r.data?.items || r.data?.bookings || r.data?.venues || []);

const S = {};

// Số liệu dữ liệu mẫu sau khi nạp, và ngày tính theo "hôm nay".
S.census = async () => {
  await d.reset(); await loginAll();
  const today = day(await d.now());
  const out = { today };
  const users = await d.call('admin', 'GET', '/api/admin/users');
  out.users = by(arr(users), (u) => u.role);
  const venues = await d.call('k1', 'GET', '/api/venues');
  const vs = arr(venues);
  out.venues = vs.length; out.courts = vs.reduce((n, v) => n + (v.courts?.length ?? v.courtCount ?? 0), 0);
  const ab = await d.call('admin', 'GET', '/api/admin/bookings');
  const bs = arr(ab);
  out.adminBookings = { n: bs.length, byStatus: by(bs, (b) => b.status), bySource: by(bs, (b) => b.source), startDayOffset: by(bs, (b) => diffDays(day(b.startAt), today)) };
  out.ownerBookings = {};
  for (const o of ['o1', 'o2']) {
    const r = arr(await d.call(o, 'GET', '/api/owner/bookings'));
    out.ownerBookings[o] = { n: r.length, byStatus: by(r, (b) => b.status), venues: [...new Set(r.map((b) => b.venueId))].length };
  }
  out.leaguesPublic = arr(await d.call('k1', 'GET', '/api/leagues')).length;
  out.ownerLeagues = {};
  for (const o of ['o1', 'o2']) out.ownerLeagues[o] = by(arr(await d.call(o, 'GET', '/api/owner/leagues')), (l) => l.status);
  out.matchesOpen = arr(await d.call('k1', 'GET', '/api/matches')).length;
  out.matchesMine = {};
  for (const k of ['k1', 'k2', 'k3']) out.matchesMine[k] = by(arr(await d.call(k, 'GET', '/api/matches/mine')), (m) => m.status);
  out.ownerMatches = {};
  for (const o of ['o1', 'o2']) out.ownerMatches[o] = arr(await d.call(o, 'GET', '/api/owner/matches')).length;
  out.transfersOpen = arr(await d.call('k1', 'GET', '/api/transfers')).length;
  out.transfersMine = {};
  for (const k of ['k1', 'k2', 'k3']) out.transfersMine[k] = by(arr(await d.call(k, 'GET', '/api/transfers/mine')), (m) => m.status);
  out.requestsMine = {};
  for (const k of ['k1', 'k2', 'k3']) out.requestsMine[k] = by(arr(await d.call(k, 'GET', '/api/requests/mine')), (m) => m.status);
  out.ownerRequests = {};
  for (const o of ['o1', 'o2']) { const r = arr(await d.call(o, 'GET', '/api/owner/requests')); out.ownerRequests[o] = { n: r.length, offers: r.reduce((n, x) => n + (x.options?.length ?? x.offers?.length ?? 0), 0) }; }
  out.waitlistMine = {};
  for (const k of ['k1', 'k2', 'k3']) out.waitlistMine[k] = arr(await d.call(k, 'GET', '/api/waitlist/mine')).length;
  out.notifications = {};
  for (const n of ['k1', 'k2', 'k3', 'o1', 'o2']) { const r = await d.call(n, 'GET', '/api/notifications'); out.notifications[n] = arr(r).length || r.data?.notifications?.length || 0; }
  return out;
};

// Tìm sân theo tên không dấu / có dấu.
S.search = async () => {
  const out = {};
  for (const q of ['ty do', 'Tý Đô', 'tý đô', 'thanh phat', 'Thành Phát', 'thành phát', 'THÀNH PHÁT', 'phu nhuan', 'Phú Nhuận', 'quan 7', 'Quận 7']) {
    const r = await d.call('guest', 'GET', '/api/venues', { query: { q } });
    out[q] = arr(r).map((v) => v.id).sort((a, b) => a - b);
  }
  return out;
};

// Truy cập dữ liệu không phải của mình.
S.access = async () => {
  await d.reset(); await loginAll();
  const ov = {};
  for (const o of ['o1', 'o2']) ov[o] = arr(await d.call(o, 'GET', '/api/owner/venues')).map((v) => v.id);
  const k1b = arr(await d.call('k1', 'GET', '/api/bookings/mine')).map((b) => b.id);
  const o1b = arr(await d.call('o1', 'GET', '/api/owner/bookings'));
  const o2b = arr(await d.call('o2', 'GET', '/api/owner/bookings'));
  const pick = (l, f) => l.find(f);
  const k2own = arr(await d.call('k2', 'GET', '/api/bookings/mine')).map((b) => b.id);
  const k1only = k1b.find((id) => !k2own.includes(id));
  const o1pending = pick(o1b, (b) => b.status === 'pending') || o1b[0];
  const o2pending = pick(o2b, (b) => b.status === 'pending') || o2b[0];
  const out = { ownerVenues: { o1: ov.o1.length, o2: ov.o2.length }, ids: { k1only, o1pending: o1pending?.id, o2pending: o2pending?.id } };
  const T = async (name, who, method, path, body, query) => { const r = await d.call(who, method, path, { body, query }); out[name] = st(r); };
  await T('guest owner/bookings', 'guest', 'GET', '/api/owner/bookings');
  await T('guest bookings/mine', 'guest', 'GET', '/api/bookings/mine');
  await T('guest admin/users', 'guest', 'GET', '/api/admin/users');
  await T('guest booking by id', 'guest', 'GET', `/api/bookings/${k1only}`);
  await T('customer admin/users', 'k1', 'GET', '/api/admin/users');
  await T('customer admin/bookings', 'k1', 'GET', '/api/admin/bookings');
  await T('customer admin/logs', 'k1', 'GET', '/api/admin/logs');
  await T('customer owner/bookings', 'k1', 'GET', '/api/owner/bookings');
  await T('customer owner/venues', 'k1', 'GET', '/api/owner/venues');
  await T('owner admin/users', 'o1', 'GET', '/api/admin/users');
  await T('owner admin/bookings', 'o1', 'GET', '/api/admin/bookings');
  await T('owner admin cancel', 'o1', 'POST', `/api/admin/bookings/${o1pending?.id}/cancel`, { reason: 'x' });
  await T('k2 opens k1 booking', 'k2', 'GET', `/api/bookings/${k1only}`);
  await T('k2 cancels k1 booking', 'k2', 'POST', `/api/bookings/${k1only}/cancel`, { reason: 'x' });
  await T('k2 transfer k1 booking', 'k2', 'POST', `/api/bookings/${k1only}/transfer`, { askPrice: 1000 });
  await T('booking id 99999', 'k1', 'GET', '/api/bookings/99999');
  await T('booking id abc', 'k1', 'GET', '/api/bookings/abc');
  await T('owner1 opens booking of owner2 venue (customer view)', 'o1', 'GET', `/api/bookings/${o2pending?.id}`);
  await T('owner2 opens booking of owner1 venue (customer view)', 'o2', 'GET', `/api/bookings/${o1pending?.id}`);
  await T('owner1 approves owner2 booking', 'o1', 'POST', `/api/owner/bookings/${o2pending?.id}/approve`);
  await T('owner1 rejects owner2 booking', 'o1', 'POST', `/api/owner/bookings/${o2pending?.id}/reject`, { reason: 'x' });
  await T('owner1 marks paid owner2 booking', 'o1', 'POST', `/api/owner/bookings/${o2pending?.id}/paid`, { note: '' });
  await T('owner1 attendance owner2 booking', 'o1', 'POST', `/api/owner/bookings/${o2pending?.id}/attendance`, { result: 'completed' });
  await T('owner1 cancels owner2 booking', 'o1', 'POST', `/api/owner/bookings/${o2pending?.id}/cancel`, { reason: 'x' });
  await T('owner1 schedule of owner2 venue', 'o1', 'GET', `/api/owner/venues/${ov.o2[0]}/schedule`, undefined, { date: day(await d.now()) });
  await T('owner1 edits owner2 venue', 'o1', 'PUT', `/api/owner/venues/${ov.o2[0]}`, { name: 'hack' });
  await T('owner1 filters owner/bookings by owner2 venueId', 'o1', 'GET', '/api/owner/bookings', undefined, { venueId: ov.o2[0] });
  out['owner1 filter by owner2 venueId: rows'] = arr(await d.call('o1', 'GET', '/api/owner/bookings', { query: { venueId: ov.o2[0] } })).length;
  out['owner1 list: rows of owner2 venues'] = o1b.filter((b) => ov.o2.includes(b.venueId)).length;
  out['owner2 list: rows of owner1 venues'] = o2b.filter((b) => ov.o1.includes(b.venueId)).length;
  out.ownerListKeys = Object.keys(o1pending || {}).sort();
  out.ownerSeesCustomerPII = { name: o1pending?.customerName ?? null, phone: o1pending?.customerPhone ?? null, email: o1pending?.customerEmail ?? null };
  const r = await d.call('o1', 'GET', '/api/owner/bookings', { query: { q: 'khach1@datsan.local' } });
  out.ownerSearchByEmail = arr(r).length;
  const rp = await d.call('o1', 'GET', '/api/owner/bookings', { query: { q: '0900000004' } });
  out.ownerSearchByPhone = arr(rp).length;
  out.ownerBookingDetailKeys = Object.keys((await d.call('o1', 'GET', `/api/bookings/${o1pending?.id}`)).data || {}).sort();
  const mine = await d.call('k1', 'GET', `/api/bookings/${k1only}`);
  out.customerBookingKeys = Object.keys(mine.data || {}).sort();
  out.adminUsersKeys = Object.keys(arr(await d.call('admin', 'GET', '/api/admin/users'))[0] || {}).sort();
  return out;
};


// Số đầy đủ (không bị trần 200 dòng của danh sách): đếm từng sân của từng chủ.
S.counts = async () => {
  await d.reset(); await loginAll();
  const today = day(await d.now());
  const out = {};
  const all = [];
  for (const o of ['o1', 'o2']) {
    for (const v of arr(await d.call(o, 'GET', '/api/owner/venues'))) {
      const r = arr(await d.call(o, 'GET', '/api/owner/bookings', { query: { venueId: v.id } }));
      for (const b of r) all.push({ ...b, owner: o });
    }
  }
  out.total = all.length;
  out.byOwner = by(all, (b) => b.owner);
  out.byStatus = by(all, (b) => b.status);
  out.byOwnerStatus = by(all, (b) => `${b.owner}:${b.status}`);
  out.bySource = by(all, (b) => b.source);
  out.byPayment = by(all, (b) => b.paymentStatus);
  out.startDayOffset = by(all, (b) => diffDays(day(b.startAt), today));
  out.createdMinutesAgoBuckets = null;
  out.nonCrowd = all.filter((b) => b.id <= 200 || b.source !== 'web').length;
  out.ownerOwnsOrdersAtVenue = by(all, (b) => `${b.owner}:v${b.venueId}`);
  return out;
};

const freeSlot = async (venueId, date, who = 'k1') => {
  const sc = await d.call(who, 'GET', `/api/venues/${venueId}/schedule`, { query: { date } });
  for (const c of sc.data.courts) for (const s of c.slots) if (s.status === 'available' && s.start >= '08:00' && s.start < '16:00') return { courtId: c.id, start: s.start };
  return null;
};

// Hai khách tranh một ô; người thua nhận gì.
S.race = async () => {
  await d.reset(); await loginAll(['k1', 'k2', 'o1']);
  const date = addDays(day(await d.now()), 2);
  const slot = await freeSlot(1, date);
  const body = { ...slot, date, note: '' };
  const out = { slot };
  const key = (n) => `race-${n}-${Date.now()}`;
  const run = d.kind === 'real'
    ? await Promise.all([d.call('k1', 'POST', '/api/bookings', { body: { ...body, idempotencyKey: key(1) } }), d.call('k2', 'POST', '/api/bookings', { body: { ...body, idempotencyKey: key(2) } })])
    : [await d.call('k1', 'POST', '/api/bookings', { body: { ...body, idempotencyKey: key(1) } }), await d.call('k2', 'POST', '/api/bookings', { body: { ...body, idempotencyKey: key(2) } })];
  out.results = run.map((r) => ({ status: r.status, error: r.data?.error ?? null, bookingStatus: r.data?.status ?? null }));
  out.statuses = run.map((r) => r.status).sort();
  // cùng khóa idempotency gửi hai lần
  const date2 = addDays(day(await d.now()), 1);
  const slot2 = await freeSlot(1, date2);
  const k = key(9);
  const a = await d.call('k1', 'POST', '/api/bookings', { body: { ...slot2, date: date2, note: '', idempotencyKey: k } });
  const b = await d.call('k1', 'POST', '/api/bookings', { body: { ...slot2, date: date2, note: '', idempotencyKey: k } });
  out.idempotency = { first: a.status, second: b.status, sameId: a.data?.id === b.data?.id };
  // đặt ô đã có người đặt
  const c = await d.call('k2', 'POST', '/api/bookings', { body: { ...slot2, date: date2, note: '', idempotencyKey: key(10) } });
  out.bookTaken = { status: c.status, error: c.data?.error };
  // đặt giờ đã qua / quá 3 ngày / ngày xa
  const past = await d.call('k1', 'POST', '/api/bookings', { body: { ...slot2, date: day(await d.now()), start: '00:00', note: '', idempotencyKey: key(11) } });
  out.bookPast = { status: past.status, error: past.data?.error };
  const far = await d.call('k1', 'POST', '/api/bookings', { body: { ...slot2, date: addDays(day(await d.now()), 40), note: '', idempotencyKey: key(12) } });
  out.bookFar = { status: far.status, error: far.data?.error };
  const own = await d.call('o1', 'POST', '/api/bookings', { body: { ...slot2, date: date2, note: '', idempotencyKey: key(13) } });
  out.ownerBooksAsCustomer = { status: own.status };
  return out;
};

// Luồng đặt → chủ sân đồng ý → chuyển khoản → chủ sân xác nhận đã nhận tiền, chỉ dùng route thường (không công cụ dev).
S.flow = async () => {
  await loginAll(['k1', 'k2', 'o1', 'o2']);
  const date = addDays(day(await d.now()), 2);
  const out = {};
  for (const [label, venueId, owner] of [['needsApproval(v2,o2)', 2, 'o2'], ['instant(v1,o1)', 1, 'o1']]) {
    const o = {};
    const slot = await freeSlot(venueId, date);
    if (!slot) { o.error = 'không có ô trống'; out[label] = o; continue; }
    const c = await d.call('k1', 'POST', '/api/bookings', { body: { ...slot, date, note: 'flow', idempotencyKey: `flow-${venueId}-${Date.now()}` } });
    o.create = { status: c.status, bookingStatus: c.data?.status, hasQr: !!c.data?.paymentQr, error: c.data?.error ?? null };
    const id = c.data?.id;
    const list = arr(await d.call(owner, 'GET', '/api/owner/bookings', { query: { status: 'pending' } }));
    o.ownerSeesPending = list.some((b) => b.id === id);
    if (c.data?.status === 'pending') {
      const ap = await d.call(owner, 'POST', `/api/owner/bookings/${id}/approve`);
      o.approve = { status: ap.status, bookingStatus: ap.data?.status, hasQr: !!ap.data?.paymentQr };
    }
    const mine = await d.call('k1', 'GET', `/api/bookings/${id}`);
    o.afterApprove = { status: mine.data?.status, payment: mine.data?.paymentStatus, qr: mine.data?.paymentQr ? Object.keys(mine.data.paymentQr).sort() : null, qrAmountEqPrice: mine.data?.paymentQr?.amount === mine.data?.price, qrContentIsCode: mine.data?.paymentQr?.content === mine.data?.code, expiresAt: !!mine.data?.expiresAt };
    const paid = await d.call(owner, 'POST', `/api/owner/bookings/${id}/paid`, { body: { note: 'đã nhận' } });
    o.ownerMarkPaid = { status: paid.status, payment: paid.data?.paymentStatus, bookingStatus: paid.data?.status, paidVia: paid.data?.paidVia };
    const fin = await d.call('k1', 'GET', `/api/bookings/${id}`);
    o.final = { status: fin.data?.status, payment: fin.data?.paymentStatus };
    const notif = arr(await d.call('k1', 'GET', '/api/notifications')).slice(0, 4).map((n) => (n.message || n.text || '').slice(0, 60));
    o.customerNotifications = notif;
    out[label] = o;
  }
  return out;
};

// Đối chiếu chuyển khoản khi mọi sân dùng chung một tài khoản.
S.sharedBank = async () => {
  await d.reset(); await loginAll(['k1', 'k2', 'o1', 'o2']);
  const date = addDays(day(await d.now()), 2);
  const bank = { bin: '970423', account: '10002544163' };
  const out = { seededSharedAccountVenues: [] };
  const ven = {};
  for (const o of ['o1', 'o2']) for (const v of arr(await d.call(o, 'GET', '/api/owner/venues'))) ven[v.id] = { o, acc: v.bankAccount ?? v.bank?.account };
  out.seededSharedAccountVenues = Object.entries(ven).filter(([, v]) => v.acc === bank.account).map(([id, v]) => `${id}/${v.o}`);
  const book = async (who, venueId, approveBy) => {
    const slot = await freeSlot(venueId, date, who);
    const c = await d.call(who, 'POST', '/api/bookings', { body: { ...slot, date, note: '', idempotencyKey: `sb-${venueId}-${who}-${Date.now()}` } });
    if (c.data?.status === 'pending') await d.call(approveBy, 'POST', `/api/owner/bookings/${c.data.id}/approve`);
    return (await d.call(who, 'GET', `/api/bookings/${c.data.id}`)).data;
  };
  const A = await book('k1', 1, 'o1'); // sân của o1
  const B = await book('k2', 2, 'o2'); // sân của o2, cùng tài khoản
  out.codes = { A: !!A.code, B: !!B.code, distinct: A.code !== B.code };
  const rep = async (tx, b, amount, account = bank.account, content = null) => {
    const r = d.kind === 'real' ? await d.call('dev', 'POST', '/api/dev/bank-report', { body: { txId: tx, amount, content: content ?? b.code, account } }) : { data: await d.mod.proto.bankReport({ txId: tx, amount, content: content ?? b.code, account }) };
    const e = r.data;
    return { status: e.status, reason: e.reason ?? null, bookingId: e.bookingId ?? null, venueId: e.venueId ?? null };
  };
  const st1 = async (who, b) => { const x = (await d.call(who, 'GET', `/api/bookings/${b.id}`)).data; return `${x.status}/${x.paymentStatus}`; };
  out.A_shortAmount = await rep('SB-1', A, A.price - 1000);
  out.A_exact = await rep('SB-2', A, A.price);
  out.A_state = await st1('k1', A);
  out.B_codeWithWrongKnownAccountOfAnother = await rep('SB-3', B, B.price, '0123999901'); // tài khoản của sân khác
  out.B_exact = await rep('SB-4', B, B.price);
  out.B_state = await st1('k2', B);
  out.noCode = await rep('SB-5', A, 100000, bank.account, 'chuyen tien linh tinh');
  out.noCodeVisibleToO1 = arr(await d.call('o1', 'GET', '/api/owner/bank-events')).some((e) => e.txId === 'SB-5' || e.id === out.noCode?.id);
  out.noCodeVisibleToO2 = arr(await d.call('o2', 'GET', '/api/owner/bank-events')).some((e) => e.txId === 'SB-5' || e.id === out.noCode?.id);
  out.unknownAccount = await rep('SB-6', A, 100000, '9999999999', 'chuyen tien linh tinh');
  const evs = { o1: arr(await d.call('o1', 'GET', '/api/owner/bank-events')), o2: arr(await d.call('o2', 'GET', '/api/owner/bank-events')) };
  out.eventsPerOwner = { o1: evs.o1.map((e) => `${e.txId ?? e.id}:${e.status}:${e.reason ?? ''}`), o2: evs.o2.map((e) => `${e.txId ?? e.id}:${e.status}:${e.reason ?? ''}`) };
  // Hai mã trong một nội dung, mã của đơn đã trả
  out.dupPaid = await rep('SB-7', A, A.price);
  return out;
};

const names = want === 'all' ? Object.keys(S) : want.split(',');
const result = { kind, base, at: new Date().toISOString() };
for (const n of names) {
  try { result[n] = await S[n](); } catch (e) { result[n] = { error: e.message }; }
}
console.log(JSON.stringify(result, null, 1));
process.exit(0);
