// Mục 2: khóa tài khoản nhận tiền của chủ sân demo. Chỉ gửi đúng giá trị hiện tại (nếu lỡ được nhận thì không đổi dữ liệu).
// Riêng "tạo sân mới kèm ngân hàng": nếu server nhận nhầm sẽ tạo sân thật -> thân lệnh đặt isActive=false... (POST không nhận isActive nên xử lý sau bằng PUT).
import { login } from './lib.mjs';
const S = await login(['chusan1', 'chusan2', 'khach1']);
const sn = (t) => String(t).replace(/\s+/g, ' ').slice(0, 120);
const row = (who, label, r, expect) => console.log((expect.includes(r.status) ? 'ĐẠT ' : 'LỖI ') + `${who} | ${label} | mong ${expect.join('/')} | được ${r.status} | ${sn(r.text)}`);
for (const [who, vid] of [['chusan1', 1], ['chusan2', 2]]) {
  const s = S[who]; const v = (await s.get('/api/owner/venues')).json.find((x) => x.id === vid);
  console.log(`-- ${who} sân ${vid}: bankLocked=${v.bankLocked} bin=${v.bankBin} có tk=${!!v.bankAccount}`);
  const base = `/api/owner/venues/${vid}`;
  row(who, 'PUT bankBin (giá trị cũ)', await s.put(base, { bankBin: v.bankBin }), [403]);
  row(who, 'PUT bankAccount (giá trị cũ)', await s.put(base, { bankAccount: v.bankAccount }), [403]);
  row(who, 'PUT bankAccountName (giá trị cũ)', await s.put(base, { bankAccountName: v.bankAccountName }), [403]);
  row(who, 'PUT cả 3 trường ngân hàng (giá trị cũ)', await s.put(base, { bankBin: v.bankBin, bankAccount: v.bankAccount, bankAccountName: v.bankAccountName }), [403]);
  row(who, 'PUT bankAccount rỗng ""', await s.put(base, { bankAccount: '' }), [403]);
  row(who, 'PUT bankAccount null', await s.put(base, { bankAccount: null }), [403]);
  row(who, 'PUT lẫn: name (giá trị cũ) + bankAccount (cũ)', await s.put(base, { name: v.name, bankAccount: v.bankAccount }), [403]);
  const ok = await s.put(base, { name: v.name, phone: v.phone ?? '' , description: v.description ?? '' }); row(who, 'PUT nhóm khác (name/phone/description giá trị cũ) vẫn lưu', ok, [200]);
  const v2 = (await s.get('/api/owner/venues')).json.find((x) => x.id === vid); console.log('   sau các lệnh: bank không đổi:', v2.bankBin === v.bankBin && v2.bankAccount === v.bankAccount && v2.bankAccountName === v.bankAccountName);
  const hr = await s.put(base, { openTime: v.openTime, closeTime: v.closeTime, slotMinutes: v.slotMinutes }); row(who, 'PUT giờ mở/đóng/slot (cũ) vẫn lưu', hr, [200]);
}
// tạo sân mới kèm ngân hàng (nếu bị nhận sẽ tạo sân: sẽ báo và vô hiệu hóa)
for (const who of ['chusan1', 'chusan2']) {
  const r = await S[who].post('/api/owner/venues', { name: 'QA test sân thử', district: 'Quận 1', address: 'QA test', bankBin: '970436', bankAccount: '123456789', bankAccountName: 'QA TEST' });
  row(who, 'POST tạo sân mới kèm ngân hàng', r, [403]);
  if (r.status === 201) { const d = await S[who].put(`/api/owner/venues/${r.json.id}`, { isActive: false }); console.log('!!! SÂN ĐÃ ĐƯỢC TẠO id', r.json.id, '- đã vô hiệu hóa ->', d.status); }
}
row('chusan2', 'POST tạo sân mới KHÔNG ngân hàng: BỎ QUA (sẽ tạo sân thật)', { status: 0, text: '' }, [0]);
// khách vào route chủ sân; thông tin demo trên /api/meta
const m = (await S.khach1.get('/api/meta')).json.demoAccounts; console.log('meta.demoAccounts:', JSON.stringify(m.accounts));
