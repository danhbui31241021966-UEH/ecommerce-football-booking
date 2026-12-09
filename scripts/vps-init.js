// Khởi tạo LẦN ĐẦU cho DB production: dựng schema, nạp dữ liệu mẫu, đặt mật khẩu quản trị từ bí mật. Chạy trong image ggo-api.
// Từ chối nếu DB đã có BẤT KỲ bảng nào: không có đường nào để một lần deploy lại xóa dữ liệu thật (schema.sql có DROP TABLE nên
// kiểm này là chốt chặn duy nhất, đừng nới).
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const config = require('../src/config');

async function main() {
  if (!config.isProduction) throw new Error('chỉ chạy ở NODE_ENV=production');
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (adminPassword.length < 12) throw new Error('ADMIN_PASSWORD (hoặc ADMIN_PASSWORD_FILE) phải có và dài ít nhất 12 ký tự');
  if (adminPassword === 'Matkhau@123') throw new Error('mật khẩu quản trị không được là mật khẩu mẫu');

  const conn = await mysql.createConnection({ ...config.db, multipleStatements: true });
  try {
    const [tables] = await conn.query("SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'");
    if (tables.length) throw new Error(`DB đã có ${tables.length} bảng: từ chối khởi tạo (đã khởi tạo rồi, hoặc đây là DB đang có dữ liệu)`);
    await conn.query(fs.readFileSync(path.join(__dirname, '..', 'db', 'schema.sql'), 'utf8'));
    await require('../src/migrations').recordAll(conn); // schema.sql đã chứa mọi bước nâng cấp
  } finally {
    await conn.end();
  }

  const { pool, db } = require('../src/db');
  const { resetDemo } = require('../src/seed');
  try {
    const seeded = await resetDemo({ lived: true });
    const hash = await bcrypt.hash(adminPassword, 12);
    const r = await db.query("UPDATE users SET password_hash = ? WHERE id = 1 AND role = 'admin'", [hash]);
    if (r.affectedRows !== 1) throw new Error('không tìm thấy tài khoản quản trị mẫu để đặt mật khẩu');
    console.log('Khởi tạo xong:', JSON.stringify(seeded));
    console.log('Mật khẩu quản trị đã đặt từ bí mật (không in ra).');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
