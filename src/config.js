// Toàn bộ thời gian trong hệ thống tính theo giờ TP.HCM.
process.env.TZ = 'Asia/Ho_Chi_Minh';
require('dotenv').config({ quiet: true });

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Thiếu biến môi trường ${name} (xem .env.example)`);
  return value;
}

const isProduction = process.env.NODE_ENV === 'production';

const intEnv = (name, def) => {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`${name} phải là số nguyên dương`);
  return n;
};

// Luật nghiệp vụ (giữ chỗ 15 phút, đặt trước 3 ngày...) nằm ở src/rules.js, không cấu hình bằng .env.
module.exports = {
  isProduction,
  port: Number(process.env.PORT || 3000),
  // Dev nghe ở localhost. Production chạy trong container sau Traefik nên nghe mọi giao diện của container; cổng không được publish ra host.
  host: process.env.HOST || (isProduction ? '0.0.0.0' : '127.0.0.1'),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD || '',
    database: required('DB_NAME'),
  },
  sessionSecret: required('SESSION_SECRET'),
  // Giới hạn đăng ký/đăng nhập (xem middleware/auth-limit.js): theo IP, và theo định danh (chỉ lượt sai).
  authLimits: { windowMs: 15 * 60 * 1000, ipMax: intEnv('AUTH_IP_LIMIT', 300), failedMax: intEnv('AUTH_FAILED_LIMIT', 10),
    identifierMax: intEnv('AUTH_IDENTIFIER_LIMIT', 60) },
  // Khóa API SePay (R17); đọc lúc gọi để đổi/đặt trong test. Không đặt thì app không gắn webhook (xem createApp).
  get sepayApiKey() {
    return process.env.SEPAY_API_KEY || '';
  },
};
