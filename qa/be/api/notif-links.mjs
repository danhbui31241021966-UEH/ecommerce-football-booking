// Chỉ đọc: mỗi thông báo gắn đơn/kèo/pass/tin báo giá của khách mẫu, thực thể đó có phải của chính người nhận không.
import { login } from './lib.mjs';
const S = await login(process.argv.slice(2).length ? process.argv.slice(2) : ['khach1', 'khach2', 'khach3']);
const kinds = (l) => (l || '').replace(/\?.*/, '').replace(/^\//, '');
for (const [who, s] of Object.entries(S)) {
  const n = (await s.get('/api/notifications')).json.items;
  const out = { total: n.length, withBooking: 0, bookingOwn: 0, bookingForeign: [], links: {}, linkChecked: 0, linkForeign: [] };
  const booked = {};
  for (const x of n) {
    out.links[kinds(x.link)] = (out.links[kinds(x.link)] || 0) + 1;
    if (x.bookingId != null) { out.withBooking++; if (!(x.bookingId in booked)) booked[x.bookingId] = (await s.get(`/api/bookings/${x.bookingId}`)).status; if (booked[x.bookingId] === 200) out.bookingOwn++; else out.bookingForeign.push(`#${x.id}->đơn ${x.bookingId}:${booked[x.bookingId]}`); }
    const m = String(x.link || '').match(/^\/(match|request|transfer|league)s?\.html\?id=(\d+)/) || String(x.link || '').match(/^\/(booking|my-bookings)\.html\?id=(\d+)/);
    if (m) {
      const [, kind, id] = m; const url = { match: `/api/matches/${id}`, request: `/api/requests/${id}`, transfer: `/api/transfers/${id}`, league: `/api/leagues/${id}`, booking: `/api/bookings/${id}` }[kind];
      if (url) { const r = await s.get(url); out.linkChecked++; if (r.status !== 200) out.linkForeign.push(`#${x.id} ${x.link}->${r.status}`); }
    }
  }
  console.log(new Date().toTimeString().slice(0, 8), who, JSON.stringify(out));
}
