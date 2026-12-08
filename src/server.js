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
const { sweep } = require('./services/bookingOps');

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`GGO chạy tại http://localhost:${config.port}`);
  if (!config.sepayApiKey) console.log('SEPAY_API_KEY chưa đặt: webhook SePay tắt, chủ sân ghi nhận tiền bằng tay.');
});

// Hết hạn giữ chỗ / lượt giữ quyền đặt cũng được quét định kỳ (mỗi request còn tự quét), để thông báo không chờ tới khi có người gọi API.
const sweeper = setInterval(() => sweep().catch((e) => console.error('Quét hết hạn lỗi:', e.message)), 30000);
sweeper.unref();

// Làm mới dữ liệu mẫu (mặc định tắt; test và dev không bao giờ tự chạy): một lần sau khi khởi động rồi mỗi 24 giờ. Idempotent nên
// khởi động lại không hại; lỗi của lượt chạy chỉ được ghi log, không làm sập tiến trình.
let sampleTimer = null;
if (config.isProduction && process.env.SAMPLE_REFRESH === 'true') {
  const { refreshSamples, describe } = require('./services/sampleRefresh');
  const run = () => refreshSamples().then((s) => console.log(describe(s)), (e) => console.error('Làm mới dữ liệu mẫu lỗi:', e.message));
  setTimeout(run, 10000).unref();
  sampleTimer = setInterval(run, 24 * 3600000);
  sampleTimer.unref();
}

// Tắt gọn khi nhận SIGINT/SIGTERM để không bỏ lại kết nối MySQL.
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    clearInterval(sweeper);
    if (sampleTimer) clearInterval(sampleTimer);
    server.close(() => {
      app.shutdown();
      pool.end().finally(() => process.exit(0));
    });
  });
}
