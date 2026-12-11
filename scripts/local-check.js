// npm run check: kiểm nhanh bản Local đã sẵn sàng chưa; mỗi mục báo [OK] hoặc [LOI] kèm cách sửa bằng lời thường. Thoát mã 1 nếu còn mục chưa đạt.
// Không ghi gì, không in mật khẩu, chỉ nối MySQL trên máy này.
const net = require('net');
const L = require('./local/lib');

let fails = 0;
const ok = (s) => console.log(`[OK]  ${s}`);
const no = (what, fix) => { fails += 1; L.bad(what, fix); };
const skip = (s) => { fails += 1; console.log(`[LOI] ${s}`); };

function portFree(host, port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', (e) => resolve(e.code === 'EADDRINUSE' ? false : null));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, host);
  });
}
// Chỉ chạy khi cổng đã bận. Máy yếu hoặc web đang bận trả lời chậm vài giây vẫn là web GGO, nên chờ rộng tay; chương trình khác trả lời nhanh nên ca thường không chậm thêm.
async function isGgo(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/meta`, { signal: AbortSignal.timeout(6000) });
    return r.ok;
  } catch { return false; }
}

async function main() {
  console.log('GGO: kiểm bản Local\n');

  // 1. Node
  if (L.nodeMajor() >= L.MIN_NODE) ok(`Node ${process.versions.node}`);
  else no(`Node ${process.versions.node} quá cũ (cần ${L.MIN_NODE} trở lên)`, 'Cài Node LTS mới từ https://nodejs.org (chọn bản LTS), đóng hẳn VS Code rồi mở lại.');

  // 2. Thư viện
  if (L.hasDeps()) ok('Đã cài thư viện (npm install)');
  else no('Chưa cài thư viện của dự án (hoặc vừa kéo code mới)', 'Mở terminal trong VS Code, chạy: npm install');

  // 3. .env
  const env = L.readEnvFile();
  let s = null;
  if (!env) {
    no('Chưa có tệp .env', 'Chạy: npm run setup   (lệnh này tạo .env cho bạn)');
  } else {
    const missing = ['DB_USER', 'DB_NAME', 'SESSION_SECRET'].filter((k) => !env[k]);
    const placeholder = ['DB_PASSWORD', 'SESSION_SECRET'].filter((k) => /change_me/i.test(env[k] || ''));
    const unsafe = L.safetyProblems(env);
    const over = L.shellOverrides(env);
    if (missing.length) no(`.env thiếu: ${missing.join(', ')}`, 'Mở .env sửa cho đủ (xem .env.example), hoặc xóa .env rồi chạy lại npm run setup.');
    else if (placeholder.length) no(`.env còn giá trị mẫu "change_me" ở ${placeholder.join(', ')}`, 'Điền mật khẩu MySQL thật và một chuỗi ngẫu nhiên dài cho SESSION_SECRET, hoặc xóa .env rồi chạy lại npm run setup.');
    else if (unsafe.length) unsafe.forEach((p) => no(p.what, p.fix));
    else if (over.length) no(`Terminal đang đặt sẵn biến ${over.join(', ')} khác với .env, web sẽ dùng giá trị của terminal`, 'Đóng terminal này, mở terminal mới trong VS Code rồi chạy lại.');
    else { ok('Tệp .env hợp lệ (đủ biến, không phải production, DB nằm trên máy này)'); s = L.dbSettings(env); }
  }

  // 4 và 5. MySQL và dữ liệu
  if (!s) {
    skip('Kết nối MySQL: chưa kiểm được vì .env chưa dùng được (xem mục trên)');
    skip('Dữ liệu trong database: chưa kiểm được');
  } else {
    let conn = null;
    try {
      conn = await L.connect(s);
      const [[v]] = await conn.query('SELECT VERSION() AS v');
      const j = L.mysqlVersionJudgement(v.v);
      if (j.fail) no(j.fail.what, j.fail.fix);
      else ok(`Nối được MySQL ${v.v} (database "${s.database}")${j.note ? '\n      Lưu ý: ' + j.note : ''}`);
    } catch (err) {
      const e = L.explainMysql(err, s);
      no(e.what, e.fix);
      skip('Dữ liệu trong database: chưa kiểm được vì chưa nối được MySQL');
    }
    if (conn) {
      try {
        const st = await L.dbState(conn, s.database);
        if (st.kind === 'foreign') { const f = L.foreignMessage(s.database, st); no(f.what, f.fix); }
        else if (st.tables === 0) no('Database chưa có bảng nào', 'Chạy: npm run setup');
        else if (!st.hasData) no('Database có bảng nhưng chưa có dữ liệu mẫu', 'Chạy: npm run db:reset   (nạp lại dữ liệu mẫu)');
        else {
          const { pending } = require('../src/migrations');
          const todo = await pending(conn);
          if (todo.length) no(`Cấu trúc bảng cũ hơn code (còn ${todo.length} bước nâng cấp)`, 'Chạy: npm run setup   (áp bước nâng cấp, không mất dữ liệu)');
          else ok(`Có dữ liệu mẫu (${st.users} tài khoản, ${st.venues} sân, ${st.bookings} lịch đặt)`);
        }
      } catch (err) {
        no(`Không đọc được dữ liệu: ${String(err.message).slice(0, 120)}`, 'Chạy: npm run db:reset');
      } finally { await conn.end(); }
    }
  }

  // 6. Cổng
  const port = Number((env && env.PORT) || 3000);
  const host = '127.0.0.1';
  const free = await portFree(host, port);
  if (free) ok(`Cổng ${port} trống`);
  else if (free === false && (await isGgo(port))) no(`Cổng ${port} đang bận vì web GGO đã chạy sẵn (ở một terminal khác?)`, `Không cần chạy npm start nữa: mở http://localhost:${port}. Muốn chạy lại: bấm Ctrl+C trong terminal đang chạy web (hoặc đóng terminal đó) rồi chạy npm start.`);
  else if (free === false) no(`Cổng ${port} đang bị chương trình khác dùng`, `Đóng chương trình đó, hoặc đổi cổng: sửa dòng PORT=${port} trong .env thành PORT=3001 rồi mở http://localhost:3001 . Windows xem ai đang dùng: netstat -ano | findstr :${port}`);
  else no(`Không kiểm được cổng ${port}`, 'Thử chạy lại; nếu vẫn lỗi, đổi PORT trong .env.');

  console.log(fails ? `\nCòn ${fails} mục chưa đạt. Sửa theo "Cách sửa" rồi chạy lại: npm run check` : '\nTất cả đạt. Bật web: npm start, rồi mở http://localhost:' + port);
  return fails ? 1 : 0;
}

main().then((c) => { process.exitCode = c; }).catch((err) => { console.error('Check lỗi:', String(err.message || err).split('\n')[0]); process.exitCode = 1; });
