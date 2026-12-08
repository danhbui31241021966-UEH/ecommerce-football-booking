// Cấu hình tối thiểu để chạy NODE_ENV=production: server từ chối khởi động nếu còn giá trị mẫu hoặc khóa yếu.
// Hàm thuần theo `env` để test được; chỉ src/server.js gọi nó, và chỉ khi NODE_ENV=production.
// SEPAY_API_KEY không bắt buộc (không có thì không có webhook); có đặt thì không được là giá trị mẫu.

// 32 ký tự: chuỗi ngẫu nhiên (hex/base64) từ 32 ký tự có ít nhất ~128 bit, đủ để không dò ra được SESSION_SECRET.
const MIN_SECRET_LENGTH = 32;
const PLACEHOLDER = /^change_me/i;

function problems(env) {
  const out = [];
  const val = (k) => String(env[k] ?? '');
  for (const k of ['SESSION_SECRET', 'SEPAY_API_KEY', 'DB_PASSWORD']) {
    if (PLACEHOLDER.test(val(k))) out.push(`${k} vẫn là giá trị mẫu (change_me…): đặt giá trị thật trong .env`);
  }
  if (!val('SESSION_SECRET')) out.push('Thiếu SESSION_SECRET: không có khóa ký phiên');
  else if (!PLACEHOLDER.test(val('SESSION_SECRET')) && val('SESSION_SECRET').length < MIN_SECRET_LENGTH) {
    out.push(`SESSION_SECRET quá ngắn (${val('SESSION_SECRET').length} ký tự, cần ít nhất ${MIN_SECRET_LENGTH}): dùng chuỗi ngẫu nhiên, ví dụ \`openssl rand -hex 32\``);
  }
  return out;
}

module.exports = { problems, MIN_SECRET_LENGTH };
