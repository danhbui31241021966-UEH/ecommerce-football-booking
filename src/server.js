const config = require('./config');

// Production: dừng ngay (trước khi nạp app/DB) nếu cấu hình còn yếu.
if (config.isProduction) {
  const bad = require('./productionCheck').problems(process.env);
  if (bad.length) {
    console.error(`Không khởi động production vì cấu hình chưa an toàn:\n${bad.map((b) => `  - ${b}`).join('\n')}`);
    process.exit(1);
  }
}

const { createApp } = require('./app');
const { pool } = require('./db');

// Production: schema phải tới đúng bước mà mã cần. Thiếu thì dừng ngay với lời nói rõ cách xử lý, thay vì chạy rồi lỗi 500 lẻ tẻ.
async function ensureSchema() {
  const { pending } = require('./migrations');
  const mysql = require('mysql2/promise');
  const conn = await mysql.createConnection(config.db);
  try {
    const todo = await pending(conn);
    if (todo.length) {
      console.error(`Không khởi động vì schema DB chưa tới bản mã cần (còn ${todo.length} bước: ${todo.join(', ')}). Chạy "node scripts/db-migrate.js" (hoặc "bash scripts/vps.sh migrate") rồi khởi động lại.`);
      process.exit(1);
    }
  } finally {
    await conn.end();
  }
}

const { sweep } = require('./services/bookingOps');

const app = createApp();

let server = null;
(config.isProduction ? ensureSchema() : Promise.resolve())
  .then(() => {
    server = app.listen(config.port, config.host, () => {
      console.log(`GGO chạy tại http://localhost:${config.port}`);
      if (!config.sepayApiKey) console.log('SEPAY_API_KEY chưa đặt: webhook SePay tắt, chủ sân ghi nhận tiền bằng tay.');
    });
  })
  .catch((e) => {
    console.error('Không khởi động được:', e.message);
    process.exit(1);
  });

// Hết hạn giữ chỗ / lượt giữ quyền đặt cũng được quét định kỳ (mỗi request còn tự quét), để thông báo không chờ tới khi có người gọi API.
const sweeper = setInterval(() => sweep().catch((e) => console.error('Quét hết hạn lỗi:', e.message)), 30000);
sweeper.unref();

// Làm mới dữ liệu mẫu (mặc định tắt; chỉ ở production): một lần sau khi khởi động rồi mỗi giờ (SAMPLE_REFRESH_MINUTES). Lượt không còn gì để làm
// tốn vài chục mili giây, nên chạy dày để ngày mới ở cuối chân trời không trống gần một ngày và phần hỏng vì va chạm được làm lại sớm.
// Idempotent nên khởi động lại không hại; lỗi của lượt chạy chỉ được ghi log, không làm sập tiến trình.
let sampleTimer = null;
if (config.isProduction && process.env.SAMPLE_REFRESH === 'true') {
  const { refreshSamples, describe } = require('./services/sampleRefresh');
  const minutes = Number(process.env.SAMPLE_REFRESH_MINUTES) > 0 ? Number(process.env.SAMPLE_REFRESH_MINUTES) : 60;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const s = await refreshSamples();
      // Lượt không ghi gì không cần dòng log mỗi giờ; có ghi hoặc có lỗi thì ghi đúng một dòng.
      if (s.errors.length || s.played + s.desk + s.demoBooking + s.paidAtVenue + s.settledNotices + s.leagueScores + s.crowd + s.templates + s.matches + s.requests + s.transfers + s.reviews + s.collisions > 0 || !sampleTimer.first) console.log(describe(s));
      sampleTimer.first = true;
    } catch (e) {
      console.error('Làm mới dữ liệu mẫu lỗi:', e.message);
    } finally {
      running = false;
    }
  };
  setTimeout(run, 10000).unref();
  sampleTimer = setInterval(run, minutes * 60000);
  sampleTimer.unref();
}

// Tắt gọn khi nhận SIGINT/SIGTERM để không bỏ lại kết nối MySQL.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    clearInterval(sweeper);
    if (sampleTimer) clearInterval(sampleTimer);
    (server || { close: (cb) => cb() }).close(() => {
      app.shutdown();
      pool.end().finally(() => process.exit(0));
    });
  });
}
