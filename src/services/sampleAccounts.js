// Tài khoản mẫu: id VÀ email khớp mock/users.json. Một chỗ duy nhất khai báo, dùng cho việc làm mới dữ liệu mẫu và cho giới hạn đăng nhập.
// DB chưa từng nạp mẫu mà id trùng thì email khác nên không ai bị tính nhầm là tài khoản mẫu.
const { readMock } = require('../seed/core');
const { poolIds } = require('../seed/pool');

let specs = null;
const spec = () => (specs ||= readMock('users').users);

async function sampleUsers(conn) {
  const rows = await conn.query('SELECT id, email FROM users WHERE id IN (?)', [spec().map((u) => u.id)]);
  const emailOf = new Map(spec().map((u) => [u.id, String(u.email).toLowerCase()]));
  const ids = new Set(rows.filter((r) => String(r.email).toLowerCase() === emailOf.get(r.id)).map((r) => r.id));
  if (ids.size) for (const id of await poolIds(conn)) ids.add(id); // khách nền thêm lúc khởi tạo cũng là dữ liệu mẫu
  return ids;
}

/**
 * Tài khoản mẫu có mật khẩu công khai (mọi mẫu trừ quản trị) ứng với định danh đăng nhập đã chuẩn hóa (email hoặc SĐT)?
 * Ai cũng biết mật khẩu của chúng nên khóa theo lượt sai chỉ giúp kẻ phá chặn tài khoản demo của cả lớp.
 */
async function isPublicSampleAccount(conn, identifier) {
  const key = String(identifier || '').toLowerCase();
  const s = spec().find((u) => u.role !== 'admin' && (String(u.email).toLowerCase() === key || u.phone === key));
  if (!s) return false;
  return (await sampleUsers(conn)).has(s.id);
}

/** Như isPublicSampleAccount nhưng theo id người dùng (uy tín tính theo id). */
async function isPublicSampleId(conn, userId) {
  const s = spec().find((u) => u.id === userId && u.role !== 'admin');
  return !!s && (await sampleUsers(conn)).has(userId);
}

module.exports = { sampleUsers, isPublicSampleAccount, isPublicSampleId };
