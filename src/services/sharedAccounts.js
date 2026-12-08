// Tài khoản mẫu dùng chung: mật khẩu ai cũng biết (hiện ở khối demo trang đăng nhập), nên không được đổi thứ định danh hay nhận thư.
// Nguồn khai báo duy nhất là services/sampleAccounts.js (mock/users.json, id VÀ email khớp seed); file này chỉ thêm câu báo và mã lỗi.
const { isPublicSampleAccount } = require('./sampleAccounts');
const { db } = require('../db');
const { forbidden } = require('../utils/errors');

const SHARED_MESSAGE = 'Đây là tài khoản demo dùng chung nên không đổi được email hay gửi mail xác nhận. Hãy đăng ký tài khoản riêng của bạn để dùng tính năng này.';

/** Ném 403 nếu là tài khoản demo dùng chung (khách hoặc chủ sân mẫu). Gọi ở mọi thao tác đổi thông tin định danh của chính tài khoản. */
async function assertNotShared(user) {
  if (user && (await isPublicSampleAccount(db, user.email))) throw Object.assign(forbidden(SHARED_MESSAGE), { code: 'shared_account' });
}

module.exports = { assertNotShared, SHARED_MESSAGE };
