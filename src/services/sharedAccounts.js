// Tài khoản mẫu dùng chung: mật khẩu ai cũng biết (hiện ở khối demo trang đăng nhập), nên không được đổi thứ định danh hay nhận thư.
// Nguồn duy nhất là mock/users.json (cùng nguồn với khối demo và với làm mới dữ liệu mẫu): tài khoản mẫu = id VÀ email còn khớp seed.
const { readMock } = require('../seed/core');
const { forbidden } = require('../utils/errors');

const SHARED_MESSAGE = 'Đây là tài khoản demo dùng chung nên không đổi được email hay gửi mail xác nhận. Hãy đăng ký tài khoản riêng của bạn để dùng tính năng này.';

function isSharedAccount(user) {
  if (!user) return false;
  const spec = readMock('users').users.find((u) => u.id === user.id);
  return !!spec && String(spec.email).toLowerCase() === String(user.email || '').toLowerCase();
}

/** Ném 403 nếu là tài khoản demo dùng chung. Gọi ở mọi thao tác đổi thông tin định danh của chính tài khoản. */
function assertNotShared(user) {
  if (isSharedAccount(user)) throw Object.assign(forbidden(SHARED_MESSAGE), { code: 'shared_account' });
}

module.exports = { isSharedAccount, assertNotShared, SHARED_MESSAGE };
