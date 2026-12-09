// Cài đặt sân: tài khoản nhận tiền của chủ sân demo dùng chung (bản backend) hiện rõ là không sửa được và vì sao, không để bấm lưu rồi mới ăn lỗi;
// chủ sân riêng vẫn cài được. Ở mock (mỗi trình duyệt một kho) ô vẫn sửa được như trước.
import { start, step, save, loginAs, api, U, W, logs, anchor, isReal } from './lib.mjs';
const { b, p } = await start();
const must = (c, m) => { if (!c) throw new Error(m); };
const call = (expr) => p.evaluate(`(async()=>{const {api}=await import('/js/api.js');try{return {ok:true,r:await (${expr})(api)}}catch(e){return {ok:false,status:e.status,code:e.code,msg:e.message}}})()`);
await p.goto(U + '/about.html'); const REAL = await isReal(p);
await anchor(p, '08:00');
const openBank = async () => {
  await p.goto(`${U}/owner-settings`); await p.waitForSelector('details[data-key=bank]');
  await p.evaluate(() => { document.querySelector('details[data-key=bank]').open = true; });
};
const bankState = () => p.evaluate(() => {
  const f = document.querySelector('form[data-group=bank]');
  return { disabled: ['bankBin', 'bankAccount', 'bankAccountName'].map((n) => f.elements[n].disabled), note: f.querySelector('#bank-locked')?.textContent || '', submit: !!f.querySelector('button[type=submit]'), values: ['bankBin', 'bankAccount', 'bankAccountName'].map((n) => f.elements[n].value) };
});

await step(p, 'bank-lock', '01-demo-owner-bank-form', async () => {
  await loginAs(p, 'chusan2@datsan.local'); await openBank();
  const s = await bankState();
  if (REAL) {
    must(s.disabled.every(Boolean), 'ô tài khoản nhận tiền chưa khóa: ' + s.disabled);
    must(!s.submit, 'vẫn có nút lưu ở nhóm tài khoản nhận tiền');
    must(/dùng chung/.test(s.note) && /tài khoản nhận tiền/.test(s.note), 'thiếu câu giải thích: ' + s.note);
    const venues = (await call('a=>a.owner.venues()')).r; const v = venues[0];
    const put = await call(`a=>a.owner.updateVenue(${v.id}, { bankBin: '970415', bankAccount: '999000111', bankAccountName: 'KE LA' })`);
    must(!put.ok && put.status === 403 && put.code === 'shared_account', 'API phải từ chối: ' + JSON.stringify(put));
    must((await call('a=>a.owner.venues()')).r.find((x) => x.id === v.id).bankAccount === v.bankAccount, 'DB đổi sau lần bị từ chối');
    return `khóa: ${s.note.slice(0, 70)}…; API 403 shared_account`;
  }
  must(s.disabled.every((d) => !d) && s.submit && !s.note, 'mock: ô phải sửa được như trước: ' + JSON.stringify(s));
  return 'mock: ô tài khoản sửa được';
});

await step(p, 'bank-lock', '02-demo-owner-other-groups-still-save', async () => {
  await loginAs(p, 'chusan2@datsan.local'); await p.goto(`${U}/owner-settings`); await p.waitForSelector('details[data-key=rules]');
  const v = (await call('a=>a.owner.venues()')).r[0]; const before = v.bankAccount;
  await p.evaluate(() => { document.querySelector('details[data-key=rules]').open = true; });
  const text = `Nội quy thử ${W}`;
  await p.fill('#rules', text); await p.click('form[data-group=rules] button[type=submit]');
  await p.waitForFunction((t) => document.querySelector('#rules')?.value === t && /Đã lưu/.test(document.body.innerText), text, { timeout: 15000 }).catch(() => {});
  await p.waitForFunction(() => document.querySelector('form[data-group=rules] .state')?.textContent.trim() === 'Đã lưu', null, { timeout: 15000 }).catch(() => {});
  must((await p.locator('form[data-group=rules] .state').innerText()).trim() === 'Đã lưu', 'sau khi lưu ô trạng thái phải nói Đã lưu: ' + await p.locator('form[data-group=rules] .state').innerText());
  const after = (await call('a=>a.owner.venues()')).r[0];
  must(after.rules === text, 'nội quy không lưu: ' + after.rules);
  must(after.bankAccount === before, 'tài khoản nhận tiền bị đổi');
  return 'nhóm nội quy lưu được, tài khoản nhận tiền giữ nguyên';
});

await step(p, 'bank-lock', '03-own-owner-can-set-bank-via-ui', async () => {
  await loginAs(p, 'admin@datsan.local');
  const stamp = Date.now(); const email = `banklock.${W}.${stamp}@test.local`; const phone = '09' + String(stamp).slice(-8);
  const mk = await call(`a=>a.admin.createOwner({ fullName: 'Chủ sân riêng', email: '${email}', phone: '${phone}', password: 'Matkhau@123' })`); must(mk.ok, JSON.stringify(mk));
  await loginAs(p, email);
  const v = await call(`a=>a.owner.createVenue({ name: 'Sân riêng thử', district: 'Quận 1', address: '1 Đường Thử' })`); must(v.ok, JSON.stringify(v));
  await openBank();
  const s = await bankState();
  must(s.disabled.every((d) => !d) && s.submit && !s.note, 'chủ sân riêng phải sửa được: ' + JSON.stringify(s));
  await p.selectOption('#bankBin', '970436'); await p.fill('#bankAccount', '0123456789'); await p.fill('#bankAccountName', 'CHU SAN RIENG');
  await p.click('form[data-group=bank] button[type=submit]');
  await p.waitForFunction(() => document.body.innerText.includes('Đã lưu: tài khoản nhận tiền (mã QR)'), null, { timeout: 15000 }); // "QR" giữ chữ hoa
  for (let i = 0; i < 50 && (await call('a=>a.owner.venues()')).r.find((x) => x.id === v.r.id).bankAccount !== '0123456789'; i++) await p.waitForTimeout(300);
  const got = (await call('a=>a.owner.venues()')).r.find((x) => x.id === v.r.id);
  must(got.bankAccount === '0123456789', 'không lưu: ' + got.bankAccount + ' ' + JSON.stringify((await call('a=>a.owner.venues()')).r.map((x) => [x.id, x.bankAccount])) + ' dang hien ' + await p.locator('#venue').inputValue() + ' ' + await p.locator('form[data-group=bank] #bankAccount').inputValue() + ' ' + (await p.locator('.toast, [role=alert]').allInnerTexts()).join('/'));
  return 'chủ sân riêng lưu tài khoản nhận tiền qua giao diện';
});

if (logs.length) console.log('LOGS', logs.join(' | '));
save(); await b.close();
