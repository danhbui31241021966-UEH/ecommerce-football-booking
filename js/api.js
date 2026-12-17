// Điểm duy nhất các trang dùng để lấy và ghi dữ liệu: `import { api } from '/js/api.js'`.
// Mỗi endpoint của PRD mục 7 có đúng một hàm. Lỗi (400/401/403/404/409...) ném ApiError { status, message }.
//
// Chuyển dữ liệu giả ↔ backend thật chỉ ở MỘT chỗ: hằng MODE bên dưới.
//   'mock' = prototype, dữ liệu trong localStorage (public/mock/*.json + js/api-mock.js)
//   'real' = fetch tới /api/... (CSRF từ /api/auth/csrf, header X-CSRF-Token cho POST/PUT/DELETE)
// Mặc định là 'mock' (bản tĩnh trên Cloudflare và prototype cổng 4100). Chỉ khi Express phục vụ giao diện thì nó
// trả js/mode.js với SERVED_BY_API = true và MODE thành 'real'. Ở máy local có thể đổi bằng ?mode=mock|real
// (nhớ trong localStorage, `?mode=` để xóa); trên host công khai tham số này bị bỏ qua nên link Cloudflare luôn là mock.
import { SERVED_BY_API, DEV_TOOLS } from './mode.js';
import * as mail from './mail.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
function pickMode() {
  if (typeof location === 'undefined' || !LOCAL_HOSTS.includes(location.hostname)) return SERVED_BY_API ? 'real' : 'mock';
  const asked = new URLSearchParams(location.search).get('mode');
  if (asked !== null) {
    if (asked === 'mock' || asked === 'real') localStorage.setItem('sannhanh.mode', asked);
    else localStorage.removeItem('sannhanh.mode');
  }
  const saved = localStorage.getItem('sannhanh.mode');
  return saved === 'mock' || saved === 'real' ? saved : SERVED_BY_API ? 'real' : 'mock';
}
export const MODE = pickMode();

export class ApiError extends Error {
  constructor(status, message, field, extra = {}) {
    super(message);
    this.code = extra.code; // mã máy đọc được do server gửi kèm (ví dụ mail: rate_limited)
    this.retryAfter = extra.retryAfter;
    this.name = 'ApiError';
    this.status = status;
    this.field = field; // tên ô nhập sai, nếu server biết
  }
}

/* ---------- Giao vận: chỗ duy nhất phân biệt giả/thật ---------- */

let csrfToken = null;
let mockModule = null;
const loadMock = () => (mockModule ??= import('./api-mock.js'));

function showMaintenance() {
  const mount = () => {
    if (document.getElementById('maintenance')) return;
    const el = document.createElement('div');
    el.id = 'maintenance';
    el.className = 'maintenance';
    el.setAttribute('role', 'alert');
    el.innerHTML = '<div class="maintenance-box"><h1>Hệ thống đang tạm nghỉ</h1><p>Mời bạn quay lại sau ít phút.</p><button type="button" class="btn btn-lime" data-maintenance-reload>Tải lại trang</button></div>';
    el.querySelector('[data-maintenance-reload]').addEventListener('click', () => location.reload());
    document.body.append(el);
  };
  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount, { once: true });
}

const NETWORK_READ = 'Không kết nối được tới máy chủ. Bạn kiểm tra mạng rồi thử lại nhé.';
const NETWORK_WRITE = 'Mất kết nối nên chưa biết thao tác vừa rồi đã được ghi nhận hay chưa. Bạn kiểm tra mạng, xem lại trong “Lịch đặt của tôi” hoặc danh sách liên quan trước khi làm lại.';

async function getCsrf() {
  if (!csrfToken) csrfToken = (await transport('GET', '/api/auth/csrf')).csrfToken;
  return csrfToken;
}

async function transport(method, path, { query, body } = {}, token) {
  if (MODE === 'mock') {
    const m = await loadMock();
    return m.handle(method, path, { query: query || {}, body }, token);
  }
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) if (v !== '' && v != null) qs.set(k, v);
  let res;
  try {
    res = await fetch(path + (qs.size ? `?${qs}` : ''), {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { 'X-CSRF-Token': token } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Mất mạng hoặc server không trả lời. Thao tác ghi có thể đã tới server mà phản hồi bị mất, nên không được nói "chưa đặt" hay "đã đặt".
    throw new ApiError(0, method === 'GET' ? NETWORK_READ : NETWORK_WRITE, undefined, { code: 'network' });
  }
  // Function của Cloudflare Pages báo BE tắt hoặc tunnel chết bằng 503 kèm X-SN-Down: hiện thông báo cố định thay vì lỗi thô.
  if (res.status === 503 && res.headers.get('x-sn-down')) {
    showMaintenance();
    throw new ApiError(503, 'Hệ thống đang tạm nghỉ');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Lỗi ${res.status}`, data.field, { code: data.code, retryAfter: data.retryAfter });
  return data;
}

async function request(method, path, opts = {}) {
  const token = method === 'GET' ? undefined : await getCsrf();
  try {
    return await transport(method, path, opts, token);
  } catch (e) {
    // Phiên mới (đăng nhập/đăng xuất) có thể làm token cũ hết hiệu lực: lấy lại một lần.
    if (e.status === 403 && /csrf/i.test(e.message) && method !== 'GET') {
      csrfToken = null;
      return transport(method, path, opts, await getCsrf());
    }
    throw e;
  }
}

/** Lỗi do server báo bằng mã mail thì đổi thành MailError để giao diện chọn câu hiển thị như bản mock; lỗi khác (409 trùng email, 403 tài khoản demo...) giữ nguyên. */
const MAIL_CODES = ['rate_limited', 'daily_cap', 'unavailable', 'invalid', 'expired', 'changed'];
async function mailCall(fn) {
  try { return await fn(); } catch (e) {
    if (e instanceof ApiError && MAIL_CODES.includes(e.code)) throw new mail.MailError(e.code, e.retryAfter);
    throw e;
  }
}

/** Danh sách có thể bị cắt ở 200 dòng mới nhất: luôn xin kèm tổng số, trả mảng dòng như cũ và gắn `page` { total, limit, truncated } để trang nói rõ khi bị cắt. */
async function pageOf(path, query) {
  const r = await get(path, { ...query, withTotal: 1 });
  const items = Array.isArray(r) ? r : r.items;
  Object.defineProperty(items, 'page', { value: { total: r.total ?? items.length, limit: r.limit ?? items.length, truncated: !!r.truncated } });
  return items;
}

const get = (path, query) => request('GET', path, { query });
const post = (path, body = {}) => request('POST', path, { body });

/* ---------- Hàm cho các trang ---------- */

export const api = {
  // Công khai
  meta: () => get('/api/meta'),
  districts: () => get('/api/venues/districts'),
  /** params: { q, district, fieldType: '5'|'7', maxPrice, date, from }. Có date → mỗi sân kèm availableSlots. */
  venues: (params) => get('/api/venues', params),
  /** params: { date, at: 'HH:mm', district, fieldType, maxPrice, lastMinute: 1 } */
  searchSlots: (params) => get('/api/venues/slots', params),
  venue: (id) => get(`/api/venues/${id}`),
  /** → { ratingAverage, ratingCount, items: [{ id, stars, comment, authorName, createdAt }] } mới nhất trước, tên đã rút gọn. */
  venueReviews: (id, params) => get(`/api/venues/${id}/reviews`, params),
  schedule: (venueId, date) => get(`/api/venues/${venueId}/schedule`, { date }),

  // Tài khoản
  me: () => get('/api/auth/me'),
  /** body: { fullName, phone, password, email }; email bắt buộc ở bản mock (có xác minh), tùy chọn ở backend thật. */
  register: async (body) => {
    const r = await post('/api/auth/register', body);
    csrfToken = null;
    return r;
  },
  /** body: { identifier, password }; identifier accepts a phone or email (legacy email key remains accepted by the server). */
  login: async (body) => {
    const r = await post('/api/auth/login', body);
    csrfToken = null;
    return r;
  },
  logout: async () => {
    const r = await post('/api/auth/logout');
    csrfToken = null;
    return r;
  },

  /**
   * Xác minh email. Bản mock: qua service mail riêng, trạng thái trong trình duyệt. Bản thật: server tự gửi mail và giữ trạng thái xác nhận trong DB.
   * Cùng một dạng cho cả hai nên trang Tài khoản, Xác nhận email và Đăng ký dùng chung. Lỗi mail ném MailError (js/mail.js).
   */
  email:
    MODE === 'mock'
      ? {
          enabled: async () => true,
          state: () => get('/api/auth/email'),
          /** Đổi hoặc thêm email (xóa trạng thái đã xác nhận) rồi gửi mail xác nhận. Lỗi gửi ném MailError nhưng email vẫn được lưu. */
          set: async (email) => {
            await request('PUT', '/api/auth/email', { body: { email } });
            return api.email.sendVerify();
          },
          sendVerify: async () => {
            const st = await get('/api/auth/email');
            if (!st.email) throw new ApiError(400, 'Chưa có email');
            const { requestId } = await mail.verifySend(st.email, st.fullName);
            await post('/api/auth/email/pending', { requestId });
          },
          /** Link có thể đã bấm ở trình duyệt khác: hỏi service theo requestId đang chờ và lấy proof nếu đã xác nhận. Trả trạng thái mới nhất. */
          check: async () => {
            const st = await get('/api/auth/email');
            if (st.verified || !st.requestId) return st;
            const r = await mail.verifyStatus(st.requestId);
            return r.confirmed ? post('/api/auth/email/proof', { email: r.email, proof: r.proof }) : st;
          },
          /** Trang verify-email.html: đổi token lấy proof; nếu chính tài khoản đang đăng nhập ở trình duyệt này thì lưu luôn. */
          confirm: async (t) => {
            const r = await mail.verifyConfirm(t);
            const st = await get('/api/auth/email');
            if (st.email?.toLowerCase() === r.email) await post('/api/auth/email/proof', { email: r.email, proof: r.proof });
            return { email: r.email };
          },
        }
      : {
          enabled: async () => !!(await get('/api/meta')).mailEnabled,
          state: () => get('/api/auth/email'),
          set: (email) => mailCall(() => request('PUT', '/api/auth/email', { body: { email } })),
          sendVerify: () => mailCall(() => post('/api/auth/email/send')),
          /** Trạng thái xác nhận nằm trong DB nên chỉ cần đọc lại, không phải hỏi service nào. */
          check: () => get('/api/auth/email'),
          confirm: (t) => mailCall(() => post('/api/auth/email/confirm', { t })),
        },

  // Khách hàng
  /** body: { courtId, date, start, note } (idempotencyKey tự thêm nếu thiếu) */
  createBooking: (body) => post('/api/bookings', { idempotencyKey: crypto.randomUUID(), ...body }),
  myBookings: () => pageOf('/api/bookings/mine'),
  /** Đánh giá sân cho một đơn ĐÃ ĐÁ của mình, mỗi đơn một lần. body: { stars: 1-5, comment? } */
  reviewBooking: (id, body) => post(`/api/bookings/${id}/review`, body),
  myReliability: () => get('/api/bookings/reliability'),
  booking: (id) => get(`/api/bookings/${id}`),
  cancelBooking: (id, reason = '', refundBank) => post(`/api/bookings/${id}/cancel`, { reason, refundBank }),
  /** body: { bin, account, accountName }: tài khoản khách nhận lại tiền khi khoản trả lại còn chờ. */
  setRefundBank: (id, bank) => request('PUT', `/api/bookings/${id}/refund-bank`, { body: bank }),
  /** body: { courtId, date, start } → { id, position } */
  joinWaitlist: (body) => post('/api/waitlist', body),
  myWaitlist: () => get('/api/waitlist/mine'),
  /** Trang giải công khai (không cần đăng nhập): chỉ giải đã công bố. */
  leagues: (district) => get('/api/leagues', district ? { district } : undefined),
  league: (id) => get(`/api/leagues/${id}`),
  leaveWaitlist: (id) => request('DELETE', `/api/waitlist/${id}`),
  /** Pass sân. offerTransfer: body { askPrice } (≤ giá đã trả, làm tròn 1.000đ) → Transfer. */
  offerTransfer: (bookingId, body) => post(`/api/bookings/${bookingId}/transfer`, body),
  /** params: { venueId, date, district } → [Transfer] đang mở nhận. */
  transfers: (params) => get('/api/transfers', params),
  myTransfers: () => get('/api/transfers/mine'),
  transfer: (id) => get(`/api/transfers/${id}`),
  claimTransfer: (id) => post(`/api/transfers/${id}/claim`),
  withdrawTransfer: (id) => request('DELETE', `/api/transfers/${id}`),
  /** Ghép kèo. openMatch: { courtId, date, start, loserPercent (50|60|70|100), closesAt } → Match. */
  openMatch: (body) => post('/api/matches', body),
  /** params: { venueId, date, district } → [Match] đã có phần đội mở kèo và còn nhận đội thứ hai. */
  matches: (params) => get('/api/matches', params),
  myMatches: () => get('/api/matches/mine'),
  match: (id) => get(`/api/matches/${id}`),
  joinMatch: (id) => post(`/api/matches/${id}/join`),
  withdrawMatch: (id) => request('DELETE', `/api/matches/${id}`),
  /** Đội trưởng báo kết quả sau giờ đá: winner = 'host' | 'guest' | 'draw'; bank (tùy chọn) = { bin, account, accountName } tài khoản nhận phần chênh. */
  reportMatchResult: (id, winner, bank) => post(`/api/matches/${id}/result`, { winner, bank }),
  /** Lưu tài khoản ngân hàng của đội mình trong kèo (chỉ hai đội trong kèo xem được). */
  setMatchBank: (id, bank) => request('PUT', `/api/matches/${id}/bank`, { body: bank }),
  /** Đội thắng bấm đã nhận phần chênh. */
  matchTopUpReceived: (id) => post(`/api/matches/${id}/topup-received`),
  /** Tin nhờ báo giá: openRequest { district, date, from, to, fieldType, budget, closesAt, note } → Request. acceptOffer(requestId, offerId) → Booking (qua luồng đặt thường). */
  openRequest: (body) => post('/api/requests', body),
  myRequests: () => get('/api/requests/mine'),
  request: (id) => get(`/api/requests/${id}`),
  cancelRequest: (id) => request('DELETE', `/api/requests/${id}`),
  acceptOffer: (requestId, offerId) => post(`/api/requests/${requestId}/accept`, { offerId }),
  notifications: () => get('/api/notifications'),
  readNotification: (id) => post(`/api/notifications/${id}/read`),
  readAllNotifications: () => post('/api/notifications/read-all'),

  // Chủ sân
  owner: {
    venues: () => get('/api/owner/venues'),
    createVenue: (body) => post('/api/owner/venues', body),
    updateVenue: (id, body) => request('PUT', `/api/owner/venues/${id}`, { body }),
    addCourt: (venueId, body) => post(`/api/owner/venues/${venueId}/courts`, body),
    updateCourt: (id, body) => request('PUT', `/api/owner/courts/${id}`, { body }),
    schedule: (venueId, date) => get(`/api/owner/venues/${venueId}/schedule`, { date }),
    /** body: { courtId, date, start, end, reason } */
    /** Thêm lịch cho khách gọi điện/Zalo: { courtId, date, start, customerName, customerPhone?, price?, paid?, note? } → Booking (source: 'phone'). */
    addBooking: (body) => post('/api/owner/bookings', body),
    /** Sửa lịch đặt qua điện thoại: { customerName?, customerPhone?, price?, note? }. Giờ và sân không sửa được. */
    updateBooking: (id, body) => request('PUT', `/api/owner/bookings/${id}`, { body }),
    leagues: (venueId) => get('/api/owner/leagues', { venueId }),
    league: (id) => get(`/api/owner/leagues/${id}`),
    createLeague: (body) => post('/api/owner/leagues', body),
    updateLeague: (id, body) => request('PUT', `/api/owner/leagues/${id}`, { body }),
    deleteLeague: (id) => request('DELETE', `/api/owner/leagues/${id}`),
    addLeagueTeam: (id, body) => post(`/api/owner/leagues/${id}/teams`, body),
    updateLeagueTeam: (id, tid, body) => request('PUT', `/api/owner/leagues/${id}/teams/${tid}`, { body }),
    deleteLeagueTeam: (id, tid) => request('DELETE', `/api/owner/leagues/${id}/teams/${tid}`),
    makeLeagueFixtures: (id) => post(`/api/owner/leagues/${id}/fixtures`),
    saveLeaguePlan: (id, slots) => request('PUT', `/api/owner/leagues/${id}/plan`, { body: { slots } }),
    autoPlanLeague: (id, body) => post(`/api/owner/leagues/${id}/auto-plan`, body),
    publishLeague: (id) => post(`/api/owner/leagues/${id}/publish`),
    rescheduleLeagueMatch: (id, mid, body) => post(`/api/owner/leagues/${id}/matches/${mid}/reschedule`, body),
    scoreLeagueMatch: (id, mid, body) => post(`/api/owner/leagues/${id}/matches/${mid}/score`, body),
    withdrawLeagueTeam: (id, tid, note) => post(`/api/owner/leagues/${id}/teams/${tid}/withdraw`, { note }),
    block: (body) => post('/api/owner/blocks', body),
    unblock: (id) => request('DELETE', `/api/owner/blocks/${id}`),
    /** params: { status, date, venueId, q } */
    bookings: (params) => pageOf('/api/owner/bookings', params),
    approve: (id) => post(`/api/owner/bookings/${id}/approve`),
    reject: (id, reason) => post(`/api/owner/bookings/${id}/reject`, { reason }),
    cancel: (id, reason) => post(`/api/owner/bookings/${id}/cancel`, { reason }),
    /** Pass sân: danh sách cần xử lý, xác nhận đã nhận tiền của đội nhận, từ chối đội nhận. Trả lại cho đội cũ dùng markRefunded(bookingId). */
    bankEvents: () => get('/api/owner/bank-events'),
    resolveBankEvent: (id, note) => post(`/api/owner/bank-events/${id}/resolve`, { note }),
    transfers: () => get('/api/owner/transfers'),
    confirmTransfer: (id, note) => post(`/api/owner/transfers/${id}/confirm`, { note }),
    rejectTransfer: (id, reason) => post(`/api/owner/transfers/${id}/reject`, { reason }),
    /** Trận đủ hai đội: danh sách cần xử lý; confirmMatchPart(id, 'host'|'guest', note); trả lại từng đội: refundMatch(id, part, note). */
    matches: () => get('/api/owner/matches'),
    confirmMatchPart: (id, part, note) => post(`/api/owner/matches/${id}/confirm-part`, { part, note }),
    rejectMatchGuest: (id, reason) => post(`/api/owner/matches/${id}/reject-guest`, { reason }),
    /** Chủ sân chốt kết quả khi hai đội báo lệch hoặc quá hạn: winner = 'host' | 'guest' | 'draw'. */
    settleMatchResult: (id, winner) => post(`/api/owner/matches/${id}/result`, { winner }),
    cancelMatch: (id, reason) => post(`/api/owner/matches/${id}/cancel`, { reason }),
    refundMatch: (id, part, note) => post(`/api/owner/matches/${id}/refund`, { part, note }),
    /** Tin nhờ báo giá của khách ở khu vực sân mình: requests() → [Request kèm options]; sendOffer(requestId, { courtId, start, price, validUntil, note }); withdrawOffer(offerId). */
    requests: () => get('/api/owner/requests'),
    sendOffer: (requestId, body) => post(`/api/owner/requests/${requestId}/offers`, body),
    withdrawOffer: (id) => request('DELETE', `/api/owner/offers/${id}`),
    markPaid: (id, note) => post(`/api/owner/bookings/${id}/paid`, { note }),
    markRefunded: (id, note) => post(`/api/owner/bookings/${id}/refund`, { note }),
    /** result: 'completed' | 'no_show' */
    attendance: (id, result) => post(`/api/owner/bookings/${id}/attendance`, { result }),
  },

  // Admin
  admin: {
    /** params: { role } */
    users: (params) => get('/api/admin/users', params),
    createOwner: (body) => post('/api/admin/owners', body),
    setActive: (id, active) => post(`/api/admin/users/${id}/active`, { active }),
    /** params: { status, q } */
    bookings: (params) => pageOf('/api/admin/bookings', params),
    cancel: (id, reason) => post(`/api/admin/bookings/${id}/cancel`, { reason }),
    markPaid: (id, note) => post(`/api/admin/bookings/${id}/paid`, { note }),
    markRefunded: (id, note, part) => post(`/api/admin/bookings/${id}/refund`, { note, part }),
    attendance: (id, result) => post(`/api/admin/bookings/${id}/attendance`, { result }),
    logs: () => get('/api/admin/logs'),
  },

  // Công cụ demo: công tắc vai trò, đặt lại demo, tua đồng hồ, giả lập "người khác".
  // mock: đủ bộ. real: chỉ khi server dev bật (DEV_TOOLS) và chỉ các hàm có route /api/dev/*; còn lại là null ở production.
  proto:
    MODE === 'real'
      ? DEV_TOOLS
        ? {
            resetDemo: async () => {
              csrfToken = null;
              return post('/api/dev/reset-demo');
            },
            quickLogin: async (role) => {
              const r = await post('/api/dev/login', { role });
              csrfToken = null;
              return r;
            },
            advanceClock: (minutes) => post('/api/dev/clock', { minutes }),
            simulateTransfer: (d) => post('/api/dev/simulate-transfer', d), // { txId, delayMs }
            bankReport: (d) => post('/api/dev/bank-report', d), // { txId, content, amount, account }
            flushBank: () => post('/api/dev/flush-bank'), // { reported }
            state: () => get('/api/dev/state'),
          }
        : null
      : MODE === 'mock'
      ? {
          resetDemo: async () => (await loadMock()).proto.resetDemo(),
          quickLogin: async (role) => {
            csrfToken = null;
            return (await loadMock()).proto.quickLogin(role);
          },
          advanceClock: async (minutes) => (await loadMock()).proto.advanceClock(minutes),
          holderCancels: async () => (await loadMock()).proto.holderCancels(),
          simulateTransfer: async (d) => (await loadMock()).proto.simulateTransfer(d),
          bankReport: async (d) => (await loadMock()).proto.bankReport(d),
          flushBank: async () => (await loadMock()).proto.flushBank(),
          state: async () => (await loadMock()).proto.state(),
        }
      : null,
};
