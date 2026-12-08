// Nâng cấp schema cho DB đã có dữ liệu. Mỗi tệp trong db/migrations/*.sql là một bước THÊM (không xóa dòng nào) và chạy lại nhiều lần vẫn an toàn;
// bảng schema_migrations ghi bước nào đã áp. DB dựng từ db/schema.sql đã chứa mọi bước nên được ghi sẵn (recordAll); DB cũ chưa có dấu thì
// chạy hết các bước (nhờ idempotent nên an toàn) rồi ghi.
// conn là kết nối mysql2/promise thô; applyPending cần multipleStatements (các tệp dùng PREPARE/EXECUTE).
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'db', 'migrations');
const ENSURE = `CREATE TABLE IF NOT EXISTS schema_migrations (
  name       VARCHAR(100) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`;

const listMigrations = () => fs.readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

async function applied(conn) {
  await conn.query(ENSURE);
  const [rows] = await conn.query('SELECT name FROM schema_migrations');
  return new Set(rows.map((r) => r.name));
}

/** Tên các bước chưa áp. Không tạo bảng nào nếu chưa có (chỉ đọc), để kiểm lúc khởi động không ghi gì vào DB. */
async function pending(conn) {
  const [t] = await conn.query("SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'schema_migrations'");
  const done = t.length ? new Set((await conn.query('SELECT name FROM schema_migrations'))[0].map((r) => r.name)) : new Set();
  return listMigrations().filter((n) => !done.has(n));
}

async function recordAll(conn) {
  const done = await applied(conn);
  for (const n of listMigrations()) if (!done.has(n)) await conn.query('INSERT INTO schema_migrations (name, applied_at) VALUES (?, NOW())', [n]);
}

/** Áp từng bước chưa áp theo thứ tự tên; dừng ở bước lỗi (các bước trước đã ghi). Trả danh sách bước vừa áp. */
async function applyPending(conn, log = () => {}) {
  const done = await applied(conn);
  const ran = [];
  for (const n of listMigrations()) {
    if (done.has(n)) continue;
    log(`áp ${n}`);
    await conn.query(fs.readFileSync(path.join(DIR, n), 'utf8'));
    await conn.query('INSERT INTO schema_migrations (name, applied_at) VALUES (?, NOW())', [n]);
    ran.push(n);
  }
  return ran;
}

module.exports = { listMigrations, pending, applyPending, recordAll };
