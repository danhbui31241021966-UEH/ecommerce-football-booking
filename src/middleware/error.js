const { HttpError } = require('../utils/errors');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    const body = { error: err.message };
    if (err.field) body.field = err.field;
    if (err.code) body.code = err.code; // mã máy đọc được (ví dụ mail: rate_limited), để giao diện chọn câu hiển thị
    if (err.retryAfter) body.retryAfter = err.retryAfter;
    return res.status(err.status).json(body);
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Dữ liệu gửi lên không hợp lệ' });
  // Lỗi của tầng HTTP (body-parser, giải mã đường dẫn) tự mang mã 4xx: trả đúng mã đó với câu cố định, không đưa message/type gốc ra ngoài.
  if (err.type === 'entity.too.large' || err.status === 413) return res.status(413).json({ error: 'Dữ liệu gửi lên quá lớn' });
  if (err instanceof URIError || (Number.isInteger(err.status) && err.status >= 400 && err.status < 500)) return res.status(Number.isInteger(err.status) && err.status >= 400 && err.status < 500 ? err.status : 400).json({ error: 'Yêu cầu không hợp lệ' });
  console.error(err);
  res.status(500).json({ error: 'Lỗi hệ thống, vui lòng thử lại sau' });
}

function apiNotFound(req, res) {
  res.status(404).json({ error: 'API không tồn tại' });
}

module.exports = { errorHandler, apiNotFound };
