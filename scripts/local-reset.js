// npm run db:reset: XÓA toàn bộ dữ liệu của database Local rồi nạp lại dữ liệu mẫu (dùng khi dữ liệu tập demo bị hỏng, hoặc sáng ngày demo để dữ liệu có ngày mới).
// Có bước xác nhận bằng cách gõ chữ XOA. Chỉ làm với MySQL trên máy này; dùng lại db-init (dựng bảng) và src/seed (nạp mẫu), không có đường khởi tạo riêng.
const L = require('./local/lib');

const { say, bad } = L;

async function main() {
  const env = L.readEnvFile();
  if (!env) { bad('Chưa có tệp .env', 'Chạy: npm run setup'); return 1; }
  const unsafe = L.safetyProblems(env);
  if (unsafe.length) { unsafe.forEach((p) => bad(p.what, p.fix)); return 1; }
  const over = L.shellOverrides(env);
  if (over.length) { bad(`Terminal đang đặt sẵn biến ${over.join(', ')} khác với .env`, 'Đóng terminal này, mở terminal mới trong VS Code rồi chạy lại.'); return 1; }
  const s = L.dbSettings(env);
  if (!s.user || !s.database || !env.SESSION_SECRET) { bad('.env thiếu DB_USER, DB_NAME hoặc SESSION_SECRET', 'Chạy: npm run check'); return 1; }
  if (L.nodeMajor() < L.MIN_NODE || !L.hasDeps()) { bad('Chưa sẵn sàng (Node cũ hoặc chưa npm install)', 'Chạy: npm run check'); return 1; }

  let probe;
  try { probe = await L.connect(s, { withDb: false }); } catch (err) { const e = L.explainMysql(err, s); bad(e.what, e.fix); return 1; }
  try {
    const st = await L.dbState(probe, s.database);
    if (st.kind === 'foreign') { const f = L.foreignMessage(s.database, st); bad(f.what, f.fix); return 1; }
  } finally { await probe.end(); }

  say(`CẢNH BÁO: lệnh này XÓA TOÀN BỘ dữ liệu trong database "${s.database}" (MySQL ${s.host}:${s.port}) rồi nạp lại dữ liệu mẫu.`);
  say('Tài khoản bạn tự đăng ký và lịch đặt bạn tự tạo sẽ mất.');
  if (!process.argv.includes('--yes')) {
    const asker = L.makeAsker();
    const a = await asker.ask('Gõ XOA (chữ hoa) rồi Enter để tiếp tục, hoặc Enter để hủy');
    asker.close();
    if (a !== 'XOA') { say('Đã hủy, không xóa gì.'); return 0; }
  }

  let conn;
  try { conn = await L.connect(s, { multi: true }); } catch (err) { const e = L.explainMysql(err, s); bad(e.what, e.fix); return 1; }
  try {
    L.applyEnvFile(env);
    const { applySchema } = require('./db-init');
    const { resetDemo } = require('../src/seed');
    const { pool } = require('../src/db');
    say('Đang xóa và nạp lại (vài giây)...');
    await applySchema(conn);
    await resetDemo({ reviews: true });
    await pool.end();
    const now = await L.dbState(conn, s.database); // đếm lại trong chính database để khớp với npm run check
    say(`Xong: ${now.users} tài khoản, ${now.venues} sân, ${now.bookings} lịch đặt mẫu. Mật khẩu mọi tài khoản demo: Matkhau@123`);
    return 0;
  } finally { await conn.end(); }
}

main().then((c) => { process.exitCode = c; }).catch((err) => { console.error('Nạp lại lỗi:', String(err.message || err).split('\n')[0]); process.exitCode = 1; });
