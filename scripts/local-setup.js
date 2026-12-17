// npm run setup: chuẩn bị bản Local trên máy này (Windows hoặc Mac) trong một lần. Không dùng bash.
//   1) kiểm Node, 2) kiểm đã npm install, 3) có .env thì dùng (KHÔNG ghi đè), chưa có thì hỏi thông tin MySQL, thử nối rồi mới ghi .env với SESSION_SECRET ngẫu nhiên,
//   4) tạo database nếu chưa có, 5) database rỗng thì dựng bảng + nạp dữ liệu mẫu; ĐÃ CÓ DỮ LIỆU thì giữ nguyên (chỉ áp các bước nâng cấp schema chỉ-thêm).
// Chỉ làm việc với MySQL trên máy này. Muốn xóa dữ liệu làm lại: npm run db:reset.
const fs = require('fs');
const crypto = require('crypto');
const L = require('./local/lib');

const { say, bad } = L;

/** Giá trị an toàn cho .env: ký tự đặc biệt thì bọc nháy (dotenv đọc nháy đơn nguyên văn). */
function envValue(v) {
  if (!/[\s#"'`$\\]/.test(v)) return v;
  if (!v.includes("'")) return `'${v}'`;
  if (!v.includes('"')) return `"${v}"`;
  throw new Error('Mật khẩu chứa cả nháy đơn và nháy kép nên không ghi được vào .env: đổi mật khẩu MySQL bỏ một loại nháy rồi chạy lại.');
}

async function main() {
  say('GGO: chuẩn bị bản Local\n');
  if (L.nodeMajor() < L.MIN_NODE) {
    bad(`Node ${process.versions.node} quá cũ (cần ${L.MIN_NODE} trở lên)`, 'Cài Node LTS mới từ https://nodejs.org (bản LTS), đóng VS Code mở lại, rồi chạy lại.');
    return 1;
  }
  if (!L.hasDeps()) {
    bad('Chưa cài thư viện của dự án', 'Chạy: npm install   (xong rồi chạy lại: npm run setup)');
    return 1;
  }

  const asker = L.makeAsker();
  try {
    let env = L.readEnvFile();
    if (env) {
      say('Đã có tệp .env: dùng đúng thông tin trong đó, không ghi đè.');
    } else {
      say('Chưa có tệp .env. Trả lời vài câu hỏi (Enter để lấy giá trị trong ngoặc).');
      say('Mật khẩu MySQL là mật khẩu root bạn đặt lúc cài MySQL. Khi gõ sẽ không hiện ký tự nào, cứ gõ rồi Enter.\n');
      let s = null;
      for (let attempt = 1; attempt <= 3 && !s; attempt += 1) {
        const cand = {
          host: await asker.ask('Địa chỉ MySQL', { def: '127.0.0.1' }),
          port: Number(await asker.ask('Cổng MySQL', { def: '3306' })) || 3306,
          user: await asker.ask('Tài khoản MySQL', { def: 'root' }),
          password: await asker.ask('Mật khẩu MySQL', { secret: true }),
          database: await asker.ask('Tên database sẽ tạo', { def: 'football_booking' }),
        };
        const draft = { DB_HOST: cand.host, DB_PORT: String(cand.port), DB_USER: cand.user, DB_NAME: cand.database, NODE_ENV: 'development' };
        const unsafe = L.safetyProblems(draft);
        if (unsafe.length) { unsafe.forEach((p) => bad(p.what, p.fix)); continue; }
        try {
          const probe = await L.connect(cand, { withDb: false });
          let st;
          try { st = await L.dbState(probe, cand.database); } finally { await probe.end(); }
          if (st.kind === 'foreign') {
            const f = L.foreignMessage(cand.database, st);
            bad(f.what, 'Gõ lại ở câu hỏi bên dưới một tên database khác (chưa dùng).');
            say(`Thử lại (${attempt}/3)\n`);
            continue;
          }
          s = cand;
        } catch (err) {
          const e = L.explainMysql(err, cand);
          bad(e.what, e.fix);
          if (err.code !== 'ER_ACCESS_DENIED_ERROR') return 1; // sai mật khẩu thì cho nhập lại; lỗi khác nhập lại cũng không hết
          say(`Thử lại (${attempt}/3)\n`);
        }
      }
      if (!s) { bad('Chưa nối được MySQL nên chưa ghi .env', 'Kiểm lại mật khẩu root rồi chạy lại npm run setup.'); return 1; }
      const lines = [
        '# Tạo bởi npm run setup. Không đưa tệp này lên GitHub (đã nằm trong .gitignore).',
        'PORT=3000',
        'NODE_ENV=development',
        `DB_HOST=${s.host}`,
        `DB_PORT=${s.port}`,
        `DB_USER=${s.user}`,
        `DB_PASSWORD=${envValue(s.password)}`,
        `DB_NAME=${s.database}`,
        `SESSION_SECRET=${crypto.randomBytes(32).toString('hex')}`,
        '# Bản Local không cần mail và webhook ngân hàng: để trống thì các phần đó tự tắt.',
        '',
      ];
      fs.writeFileSync(L.ENV_PATH, lines.join('\n'), { flag: 'wx' }); // wx: lỡ có .env xuất hiện giữa chừng thì báo lỗi, không đè
      env = L.readEnvFile();
      say('\nĐã ghi tệp .env (có SESSION_SECRET ngẫu nhiên).');
    }

    const unsafe = L.safetyProblems(env);
    if (unsafe.length) { unsafe.forEach((p) => bad(p.what, p.fix)); return 1; }
    const over = L.shellOverrides(env);
    if (over.length) { bad(`Terminal đang đặt sẵn biến ${over.join(', ')} khác với .env (web sẽ dùng giá trị của terminal)`, 'Đóng terminal này, mở terminal mới trong VS Code rồi chạy lại.'); return 1; }
    const s = L.dbSettings(env);
    if (!s.user || !s.database || !env.SESSION_SECRET) { bad('.env thiếu DB_USER, DB_NAME hoặc SESSION_SECRET', 'Mở .env sửa cho đủ (xem .env.example), hoặc xóa .env rồi chạy lại npm run setup.'); return 1; }

    // Tạo database nếu chưa có.
    let admin;
    try { admin = await L.connect(s, { withDb: false }); } catch (err) { const e = L.explainMysql(err, s); bad(e.what, e.fix); return 1; }
    try {
      await admin.query(`CREATE DATABASE IF NOT EXISTS \`${s.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`);
    } catch (err) {
      const e = L.explainMysql(err, s); bad(e.what, e.fix); return 1;
    } finally { await admin.end(); }

    const conn = await L.connect(s, { multi: true });
    try {
      const [[v]] = await conn.query('SELECT VERSION() AS v');
      const j = L.mysqlVersionJudgement(v.v);
      if (j.fail) { bad(j.fail.what, j.fail.fix); return 1; }
      if (j.note) say(`Lưu ý: ${j.note}`);
      const st = await L.dbState(conn, s.database);
      if (st.kind === 'foreign') { const f = L.foreignMessage(s.database, st); bad(f.what, f.fix); return 1; }
      if (st.hasData) {
        const { applyPending, pending } = require('../src/migrations');
        const todo = await pending(conn);
        if (todo.length) { await applyPending(conn, (m) => say(m)); say(`Đã áp ${todo.length} bước nâng cấp schema (chỉ thêm, không mất dữ liệu).`); }
        say(`\nDatabase "${s.database}" đã có dữ liệu (${st.users} tài khoản, ${st.bookings} lịch đặt): GIỮ NGUYÊN, không nạp lại.`);
        say('Muốn xóa dữ liệu làm lại từ đầu: npm run db:reset');
      } else {
        L.applyEnvFile(env);
        const { applySchema } = require('./db-init');
        say('\nDựng bảng và nạp dữ liệu mẫu (vài giây)...');
        await applySchema(conn);
        const { resetDemo } = require('../src/seed');
        const { pool } = require('../src/db');
        await resetDemo({ reviews: true });
        await pool.end();
        const now = await L.dbState(conn, s.database); // đếm lại trong chính database để khớp với npm run check
        say(`Xong: ${now.users} tài khoản, ${now.venues} sân, ${now.bookings} lịch đặt mẫu.`);
      }
    } finally { await conn.end(); }

    say('\nBước tiếp theo:');
    say('  1. npm run check      (kiểm mọi thứ đã sẵn sàng)');
    say('  2. npm start          (bật web)');
    say('  3. Mở http://localhost:3000 và đăng nhập: khach1@datsan.local / Matkhau@123');
    say('     (chủ sân: chusan1@datsan.local, quản trị: admin@datsan.local, cùng mật khẩu)');
    return 0;
  } finally { asker.close(); }
}

main().then((c) => { process.exitCode = c; }).catch((err) => { console.error('Setup lỗi:', String(err.message || err).split('\n')[0]); process.exitCode = 1; });
