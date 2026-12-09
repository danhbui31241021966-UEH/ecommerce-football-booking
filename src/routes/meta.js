const express = require('express');
const { RULES, BANKS } = require('../rules');
const clock = require('../clock');
const mail = require('../mail/embedded');
const { readMock } = require('../seed/core');

const router = express.Router();

// `now` là đồng hồ của server (có thể đã bị tua ở môi trường dev); FE dùng nó để đếm ngược.
// Khối tài khoản demo ở trang đăng nhập: cùng nguồn mock/users.json với dữ liệu mẫu và với việc chặn đổi thông tin tài khoản dùng chung
// (services/sharedAccounts.js). Chỉ khách và chủ sân; quản trị viên không lộ ra web.
function demoAccounts() {
  const { demoPassword, demoLogins, users } = readMock('users');
  const pick = (role, label) => { const u = users.find((x) => x.id === demoLogins[role]); return u && { role, label, email: u.email }; };
  return { password: demoPassword, accounts: [pick('customer', 'Khách hàng'), pick('owner', 'Chủ sân')].filter(Boolean) };
}

router.get('/', (req, res) => {
  res.json({ ...RULES, banks: BANKS, now: clock.now(), mailEnabled: !!mail.current(), demoAccounts: demoAccounts() });
});

module.exports = router;
