// Khách nền của bản "đã chạy vài tuần": chỉ ở khởi tạo production (resetDemo({ lived: true })).
// 12 khách nền của mock không thể gánh vài nghìn đơn lịch sử (mỗi người hàng trăm trận), nên thêm một nhóm khách nền
// không đăng nhập được (mật khẩu khóa), thuộc dữ liệu mẫu để làm mới mẫu coi như tài khoản mẫu.
const clock = require('../clock');
const { msToVn } = require('../lib/time');
const { readMock } = require('./core');

const POOL_SIZE = 400;
// Không phải băm bcrypt hợp lệ nên không mật khẩu nào khớp; người dùng thật đăng ký luôn có băm thật.
const LOCKED_PASSWORD = '!';
const EMAIL_LIKE = 'nen%@datsan.local';

const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý'];
const DEM = ['Văn', 'Thành', 'Minh', 'Quốc', 'Hữu', 'Đức', 'Anh', 'Gia', 'Hoàng', 'Tuấn', 'Nhật', 'Thế', 'Quang', 'Công'];
const TEN = ['Nam', 'Hùng', 'Dũng', 'Long', 'Phát', 'Khoa', 'Tùng', 'Kiệt', 'Huy', 'Bảo', 'Vinh', 'Lộc', 'Tín', 'Sơn', 'Thịnh', 'Quân', 'Đạt', 'Hải', 'Toàn', 'Phúc', 'Trung', 'Khánh', 'Duy', 'Thắng'];

const hash32 = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

async function seedPool(tx) {
  const nowMs = clock.nowMs();
  const rows = [];
  for (let n = 1; n <= POOL_SIZE; n++) {
    const name = `${HO[hash32(`ho${n}`) % HO.length]} ${DEM[hash32(`dem${n}`) % DEM.length]} ${TEN[hash32(`ten${n}`) % TEN.length]}`;
    rows.push([name, `nen${String(n).padStart(3, '0')}@datsan.local`, `0902${String(n).padStart(6, '0')}`, LOCKED_PASSWORD, 'customer', 1, msToVn(nowMs - (5 + (hash32(`cr${n}`) % 55)) * 86400000)]);
  }
  await tx.query('INSERT INTO users (full_name, email, phone, password_hash, role, is_active, created_at) VALUES ?', [rows]);
  return { pool: rows.length };
}

/** Khách nền thêm vào lúc khởi tạo (không đăng nhập được); rỗng khi chưa khởi tạo kiểu "đã chạy vài tuần". */
async function poolIds(conn) {
  const rows = await conn.query('SELECT id FROM users WHERE password_hash = ? AND email LIKE ? ORDER BY id', [LOCKED_PASSWORD, EMAIL_LIKE]);
  return rows.map((r) => r.id);
}

/** Danh sách khách nền (mock + nhóm thêm) và hàm chọn chỉ số: có nhóm thêm thì lệch về vài khách hay đá (đa số chỉ vài trận), không thì như cũ. */
async function crowdCustomers(conn) {
  const base = readMock('bookings').crowd.customerIds;
  const extra = await poolIds(conn);
  const ids = base.concat(extra);
  const pick = extra.length ? (key) => Math.floor(ids.length * (hash32(key) / 4294967296) ** 1.25) : (key) => hash32(key) % ids.length;
  return { ids, pick };
}

const RESTRICTED_FROM = 30; // vị trí trong danh sách khách nền (chơi vừa phải)
const RESTRICTED_COUNT = 10;
const RESTRICTED_VIOLATIONS = 2; // đủ ngưỡng hạn chế của luật uy tín (2 lần trong 60 ngày)
/** Khách nền hay bùng: khởi tạo production cho họ đúng ngưỡng hạn chế; đơn của họ luôn cần chủ sân đồng ý. */
const restrictedIds = (ids) => ids.slice(RESTRICTED_FROM, RESTRICTED_FROM + RESTRICTED_COUNT);

module.exports = { restrictedIds, RESTRICTED_VIOLATIONS, seedPool, poolIds, crowdCustomers, POOL_SIZE, LOCKED_PASSWORD, EMAIL_LIKE };
