// Đặt lại toàn bộ dữ liệu về trạng thái demo. Mỗi tính năng thêm hàm nạp của mình vào SEEDERS (chạy theo thứ tự);
// seeder nhận `tx` (transaction) và có thể dùng id cố định của seedCore.
const { pool, withTransaction } = require('../db');
const { seedCore } = require('./core');
const { seedBookings } = require('./bookings');
const { seedBlocks } = require('./blocks');
const { seedPhoneBookings } = require('./phoneBookings');
const { seedMatches } = require('./matches');
const { seedTransfers } = require('./transfers');
const { seedRequests } = require('./requests');
const { seedLeagues } = require('./leagues');
const { seedHistory } = require('./history');
const { seedReviews } = require('./reviews');
const { seedPool } = require('./pool');
const { keepDemoCustomerBooking } = require('./demoCustomer');
const { topUpPending } = require('./sampleDesk');
const { settleAfterInit, SAMPLE_UNREAD_KEEP } = require('./unread');

const SEEDERS = [
  { name: 'core', run: seedCore },
  { name: 'pool', run: seedPool, livedOnly: true }, // khách nền thêm cho lịch sử; trước đám đông để đám đông cũng chọn trong nhóm này
  { name: 'bookings', run: seedBookings },
  { name: 'blocks', run: seedBlocks },
  { name: 'phoneBookings', run: seedPhoneBookings }, // sau chặn giờ: chọn ô theo dữ liệu đã dựng
  { name: 'matches', run: seedMatches }, // kèo mẫu của R13/R15, giờ cố định theo ngày của mẫu
  { name: 'transfers', run: seedTransfers }, // sau lịch mẫu và waitlist để đăng pass theo dữ liệu mock
  { name: 'leagues', run: seedLeagues }, // giải mẫu của R18: giữ giờ bằng chặn giờ nên chạy sau mọi seeder lịch
  { name: 'requests', run: seedRequests }, // nhu cầu/chào giá mẫu của R14, chọn ô trống thật lúc dựng
  { name: 'desk', run: (tx) => topUpPending(tx), livedOnly: true }, // đơn chờ duyệt ở sân mặc định của chủ sân mẫu
  { name: 'demoCustomer', run: (tx) => keepDemoCustomerBooking(tx), livedOnly: true }, // khach1 có đơn sắp tới đã trả
  { name: 'history', run: seedHistory, livedOnly: true }, // vài tuần lịch sử, chỉ khi khởi tạo production (resetDemo({ lived: true }))
  { name: 'reviews', run: seedReviews, optIn: 'reviews' }, // đánh giá mẫu của sân + đơn đã đá của khách nền; bản chạy máy và production bật, test/e2e mặc định không (hình dạng seed cũ giữ nguyên). Sau history để dùng đơn đã đá có sẵn
];

/** Xóa mọi dữ liệu (giữ cấu trúc, bảng sessions và schema_migrations, đặt lại AUTO_INCREMENT) rồi nạp lại. Trả số liệu của từng seeder. */
async function resetDemo(opts = {}) {
  const conn = await pool.getConnection();
  try {
    const [tables] = await conn.query(
      "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' AND table_name NOT IN ('sessions', 'schema_migrations')",
    );
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    for (const t of tables) await conn.query(`TRUNCATE TABLE \`${t.name || t.NAME || t.TABLE_NAME}\``);
    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally {
    conn.release();
  }
  return withTransaction(async (tx) => {
    const out = {};
    for (const s of SEEDERS) {
      if (s.livedOnly && !opts.lived) continue;
      if (s.optIn && !opts[s.optIn] && !opts.lived) continue;
      out[s.name] = await s.run(tx, null, opts);
    }
    await settleAfterInit(tx);
    await require('../services/sampleRefresh').recordSeeded(tx);
    return out;
  });
}

module.exports = { resetDemo, SEEDERS, SAMPLE_UNREAD_KEEP };
