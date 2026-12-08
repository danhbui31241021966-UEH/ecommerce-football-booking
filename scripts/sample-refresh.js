// Làm mới dữ liệu mẫu trên DB đang chạy (xem src/services/sampleRefresh.js). Không xóa gì.
//   node scripts/sample-refresh.js            ghi
//   node scripts/sample-refresh.js --dry-run  làm hết rồi hoàn tác, chỉ in số liệu
const { pool } = require('../src/db');
const { refreshSamples, describe } = require('../src/services/sampleRefresh');

refreshSamples({ dryRun: process.argv.includes('--dry-run') })
  .then((s) => {
    console.log(describe(s));
    if (s.errors.length) process.exitCode = 1;
  })
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
