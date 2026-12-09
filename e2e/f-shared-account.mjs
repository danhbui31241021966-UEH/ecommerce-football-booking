// Trang Tài khoản của tài khoản demo dùng chung (khách và chủ sân mẫu): không mời gửi lại mail xác nhận hay đổi email,
// chỉ có câu báo tài khoản dùng chung kèm lối đăng ký tài khoản riêng. Quản trị viên (không dùng chung) không có câu đó.
// Tài khoản đăng ký riêng vẫn có mục email như cũ: f-email kiểm.
import { start, step, save, loginAs, U, W, logs } from './lib.mjs';
const { b, p } = await start();
const must = (x, m) => { if (!x) throw new Error(m); };
for (const [tag, who, shared] of [['customer', 'khach1@datsan.local', true], ['owner', 'chusan1@datsan.local', true], ['admin', 'admin@datsan.local', false]]) {
  await step(p, 'shared-account', tag, async () => {
    await loginAs(p, who);
    await p.goto(U + '/account'); await p.waitForSelector('#email-card'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(300);
    const has = (sel) => p.locator(sel).count();
    must((await has('#resend')) === 0 && (await has('#email-form')) === 0 && (await has('.account-change')) === 0, 'vẫn có nút gửi lại mail / đổi email');
    const note = await has('#shared-note');
    must(shared ? note === 1 : note === 0, `câu tài khoản dùng chung: ${note}`);
    if (shared) {
      const href = await p.getAttribute('#shared-register', 'href');
      must(/\/register(\.html)?$/.test(href), 'lối đăng ký: ' + href);
      must(await p.locator('#email-card').innerText().then((t) => t.includes(who)), 'không hiện email của tài khoản');
    }
    return shared ? 'có câu dùng chung + lối đăng ký' : 'không có câu dùng chung';
  });
}
if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
