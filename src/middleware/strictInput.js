// Tầng chung kiểm đầu vào trước mọi route /api: đường dẫn giải mã được và mọi mã số chỉ là số nguyên dương thập phân.
// Không có bước này, Number() ở từng route nhận cả "0x10", "1e1", " 5", mảng [5]; và %FF làm Express ném URIError (500).
const { badRequest } = require('../utils/errors');

const CANONICAL_ID = /^[1-9]\d{0,14}$/;
const ID_KEY = /^(id|[a-z][A-Za-z]*Id)$/;
const NOT_NUMERIC_IDS = new Set(['txId']); // mã giao dịch ngân hàng là chuỗi tự do, không phải khóa số

const validId = (v) => v == null || v === '' || (typeof v === 'number' ? Number.isSafeInteger(v) && v > 0 : typeof v === 'string' && CANONICAL_ID.test(v));

function checkObject(obj, where) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
  for (const [key, value] of Object.entries(obj)) {
    if (ID_KEY.test(key) && !NOT_NUMERIC_IDS.has(key) && !validId(value)) throw Object.assign(badRequest('Mã không hợp lệ'), { field: key, where });
  }
}

function strictInput(req, res, next) {
  for (const raw of req.path.split('/')) {
    let seg;
    try { seg = decodeURIComponent(raw); } catch { throw badRequest('Đường dẫn không hợp lệ'); }
    // Đoạn trông như số nhưng không phải số nguyên dương thập phân ("0x10", "1e1", "007", "-1", "1.5", " 5"): các route sẽ ép bằng Number() thành một mã khác.
    if (seg.trim() !== '' && Number.isFinite(Number(seg)) && !CANONICAL_ID.test(seg)) throw badRequest('Mã không hợp lệ');
  }
  checkObject(req.query, 'query');
  checkObject(req.body, 'body');
  next();
}

module.exports = { strictInput, validId };
