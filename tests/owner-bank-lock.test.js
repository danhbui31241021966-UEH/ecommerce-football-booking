// Chủ sân demo dùng chung (mật khẩu công khai) không đặt và không đổi được nơi nhận tiền của sân; chủ sân thường vẫn đặt được.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

let app; let seq = 0;
const OTHER = { bankBin: '970415', bankAccount: '999000111', bankAccountName: 'KE LA' };
const login = async (email) => { const a = app.agent(); const r = await a.post('/api/auth/login', { identifier: email, password: 'Matkhau@123' }); assert.equal(r.status, 200, r.text); return a; };
const bankOf = (id) => h.db.one('SELECT name, rules, bank_bin, bank_account, bank_account_name FROM venues WHERE id = ?', [id]);

test.before(async () => { await h.emptyData(); await h.loadDemo(); app = await h.startApp(); });
test.after(async () => { await app.close(); await h.closeAll(); });

for (const email of ['chusan1@datsan.local', 'chusan2@datsan.local']) {
  test(`${email}: bị từ chối mọi đường đặt/đổi nơi nhận tiền, DB không đổi`, async () => {
    const a = await login(email);
    const list = await a.get('/api/owner/venues');
    assert.equal(list.status, 200);
    const v = list.body[0];
    assert.equal(v.bankLocked, true);
    const before = await bankOf(v.id);
    assert.ok(before.bankAccount, 'sân mẫu phải có tài khoản nhận tiền để so sánh');

    // Đổi cả ba ô, từng ô riêng, và lẫn với ô khác: đều bị từ chối, không ô nào được ghi.
    for (const body of [OTHER, { bankAccount: OTHER.bankAccount }, { bankBin: OTHER.bankBin }, { bankAccountName: OTHER.bankAccountName }, { name: 'Tên mới', ...OTHER }]) {
      const r = await a.put(`/api/owner/venues/${v.id}`, body);
      assert.equal(r.status, 403, JSON.stringify(body) + r.text);
      assert.equal(r.body.code, 'shared_account');
      assert.match(r.body.error, /tài khoản nhận tiền/);
    }
    assert.deepEqual(await bankOf(v.id), before);

    // Tạo sân kèm tài khoản: từ chối và không có sân mới; không kèm thì tạo được nhưng không có nơi nhận tiền.
    const n0 = (await h.db.one('SELECT COUNT(*) AS n FROM venues')).n;
    const bad = await a.post('/api/owner/venues', { name: 'Sân lạ', district: 'Q1', address: 'x', ...OTHER });
    assert.equal(bad.status, 403, bad.text);
    assert.equal((await h.db.one('SELECT COUNT(*) AS n FROM venues')).n, n0);
    const ok = await a.post('/api/owner/venues', { name: 'Sân thử', district: 'Q1', address: 'x', bankBin: '', bankAccount: '', bankAccountName: '' });
    assert.equal(ok.status, 201, ok.text);
    assert.equal(ok.body.bankAccount, '');
    assert.equal(ok.body.bankLocked, true);

    // Gửi lại đúng giá trị đang lưu cũng bị từ chối (hợp đồng: có mặt trường là 403); không gửi trường ngân hàng thì các việc khác lưu được.
    const same = await a.put(`/api/owner/venues/${v.id}`, { rules: 'Nội quy mới', bankBin: before.bankBin, bankAccount: before.bankAccount, bankAccountName: before.bankAccountName });
    assert.equal(same.status, 403, same.text);
    assert.equal((await bankOf(v.id)).rules, before.rules);
    const other = await a.put(`/api/owner/venues/${v.id}`, { rules: 'Nội quy mới', description: 'Mô tả mới', lastMinutePercent: 10 });
    assert.equal(other.status, 200, other.text);
    assert.equal((await bankOf(v.id)).rules, 'Nội quy mới');
    assert.equal((await bankOf(v.id)).bankAccount, before.bankAccount);
  });
}

test('chủ sân thường: bankLocked=false, đặt và đổi được nơi nhận tiền', async () => {
  seq += 1; const email = `chu${seq}${Date.now()}@test.local`; const u = await h.makeUser({ role: 'owner', email });
  const venue = await h.makeVenueWithCourt({ ownerId: u.id, courts: 1 });
  const a = await login(email);
  assert.equal((await a.get('/api/owner/venues')).body[0].bankLocked, false);
  const r = await a.put(`/api/owner/venues/${venue.venueId}`, OTHER);
  assert.equal(r.status, 200, r.text);
  assert.equal((await bankOf(venue.venueId)).bankAccount, OTHER.bankAccount);
  const created = await a.post('/api/owner/venues', { name: 'Sân riêng', district: 'Q1', address: 'x', ...OTHER });
  assert.equal(created.status, 201, created.text);
  assert.equal(created.body.bankAccount, OTHER.bankAccount);
});
