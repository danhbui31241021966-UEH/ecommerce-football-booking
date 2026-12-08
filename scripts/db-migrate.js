// Đưa DB đang có dữ liệu tới đúng schema mà mã hiện tại cần (db/migrations/*.sql, xem src/migrations.js). Không xóa dòng nào, chạy lại không đổi gì.
//   node scripts/db-migrate.js            áp các bước chưa áp
//   node scripts/db-migrate.js --status   chỉ liệt kê bước chưa áp (exit 1 nếu còn)
const mysql = require('mysql2/promise');
const config = require('../src/config');
const { applyPending, pending } = require('../src/migrations');

async function main() {
  const conn = await mysql.createConnection({ ...config.db, multipleStatements: true });
  try {
    if (process.argv.includes('--status')) {
      const todo = await pending(conn);
      console.log(todo.length ? `chưa áp: ${todo.join(', ')}` : 'schema đã đủ');
      process.exitCode = todo.length ? 1 : 0;
      return;
    }
    const ran = await applyPending(conn, (m) => console.log(m));
    console.log(ran.length ? `đã áp ${ran.length} bước` : 'không có gì để áp: schema đã đủ');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
