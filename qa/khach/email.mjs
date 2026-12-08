// Đăng ký → câu báo → Tài khoản → link xác nhận đúng/sai/tải lại/mở ở trình duyệt khác. Chạy ở 4100 (mail capture). node qa/khach/email.mjs [390|1440]
import fs from 'node:fs';
import { open, reset, txt, shot, U } from './h.mjs';
const W = Number(process.argv[2]||390);
const DIR = 'qa/lead/mail-capture/';
const files = () => fs.readdirSync(DIR).sort();
const before = new Set(files());
const { b, c, p, logs } = await open(W);
await reset(p);
const stamp = Date.now().toString(36);
await p.goto(U + '/register.html');
await p.fill('#fullName', 'Khách QA'); await p.fill('#phone', '+84 9' + String(Math.floor(Math.random()*1e8)).padStart(8,'0')); await p.fill('#email', `qa.${stamp}@example.test`); await p.fill('#password', 'Matkhau@123');
await p.click('#auth-form button[type=submit]'); await p.waitForTimeout(2500);
console.log(W, 'sau đăng ký url', p.url().replace(U,''), '| thông báo:', (await txt(p,'#mail-notice').catch(()=>'')).slice(0,200));
await p.goto(U + '/account.html'); await p.waitForTimeout(1200);
console.log('tài khoản:', (await txt(p,'main')).replace(/\n+/g,' | ').slice(0,500)); await shot(p, 'em-tai-khoan-'+W);
const nf = files().filter(f=>!before.has(f)); console.log('mail mới:', nf.length);
const mail = JSON.parse(fs.readFileSync(DIR+nf[nf.length-1])); const link = mail.text.match(/https?:\/\/\S+verify-email\S*/)[0]; console.log('subject:', mail.subject, '| link dạng:', link.replace(/t=.*/, 't=<token>'));
// gửi lại
let useLink = link;
if (process.env.RESEND !== '0') { await p.click('#resend'); await p.waitForTimeout(2000); console.log('gửi lại:', await txt(p,'#email-msg')); }
if (process.env.RESEND === 'new') { const nf2 = files().filter(f=>!before.has(f)); const m2 = JSON.parse(fs.readFileSync(DIR+nf2[nf2.length-1])); useLink = m2.text.match(/https?:\/\/\S+verify-email\S*/)[0]; }

// link sai
const p2 = await (await b.newContext({ viewport: { width: W, height: 844 } })).newPage();
await p2.goto(U + '/verify-email.html?t=' + 'x'.repeat(40)); await p2.waitForTimeout(800); await p2.click('#verify-go'); await p2.waitForTimeout(1500);
console.log('link sai:', (await txt(p2,'main')).replace(/\n+/g,' | ').slice(0,250)); await shot(p2, 'em-link-sai-'+W);
// link đúng nhưng tải lại giữa chừng
await p2.goto(useLink.replace('http://127.0.0.1:4100', U)); await p2.waitForTimeout(800);
console.log('mở link:', (await txt(p2,'main')).replace(/\n+/g,' | ').slice(0,200), '| url', p2.url().replace(U,''));
await p2.reload(); await p2.waitForTimeout(800); console.log('tải lại trang xác nhận:', (await txt(p2,'main')).replace(/\n+/g,' | ').slice(0,200));
// mở lại link (token còn nguyên) ở trình duyệt khác chưa đăng nhập, bấm xác nhận
await p2.goto(useLink.replace('http://127.0.0.1:4100', U)); await p2.waitForTimeout(800); await p2.click('#verify-go'); await p2.waitForTimeout(2000);
console.log('xác nhận ở trình duyệt khác (chưa đăng nhập):', (await txt(p2,'main')).replace(/\n+/g,' | ').slice(0,250), '| nút ->', await p2.locator('.verify-result a').getAttribute('href')); await shot(p2, 'em-link-dung-'+W);
// bấm lại link đã dùng
await p2.goto(useLink.replace('http://127.0.0.1:4100', U)); await p2.waitForTimeout(800); await p2.click('#verify-go'); await p2.waitForTimeout(1500); console.log('link dùng lần 2:', (await txt(p2,'main')).replace(/\n+/g,' | ').slice(0,250));
// quay lại tab 1: trang Tài khoản tự cập nhật?
await p.bringToFront(); await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(2500);
console.log('tab 1 sau khi xác nhận ở nơi khác:', await txt(p,'#email-status').catch(()=>'-')); await shot(p, 'em-tab1-'+W);
console.log(logs); await b.close();
