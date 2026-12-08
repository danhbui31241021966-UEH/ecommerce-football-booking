// Giới hạn đăng ký/đăng nhập: theo IP (mọi lượt), theo cặp (định danh, IP) và theo riêng định danh (chỉ lượt sai). Ngưỡng nhỏ đặt bằng env TRƯỚC khi nạp app,
// vì bộ đếm nằm ở mức module; mỗi file test chạy trong tiến trình riêng nên không ảnh hưởng file khác.
process.env.AUTH_IP_LIMIT = '60';
process.env.AUTH_FAILED_LIMIT = '3';
process.env.AUTH_IDENTIFIER_LIMIT = '6';
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { identifierKey } = require('../src/middleware/auth-limit');

let app;
test.before(async () => {
  await h.emptyData();
  app = await h.startApp();
});
test.after(async () => {
  await app.close();
  await h.closeAll();
});

const login = (agent, identifier, password = 'Matkhau@123') => agent.post('/api/auth/login', { identifier, password });

test('định danh chuẩn hóa: email không phân biệt hoa thường và khoảng trắng, SĐT +84/84/khoảng trắng về cùng một dạng', () => {
  const key = (identifier) => identifierKey({ body: { identifier } });
  assert.equal(key('  A.B@Test.local '), key('a.b@test.local'));
  assert.equal(key('+84 912 345 678'), '0912345678');
  assert.equal(key('84912345678'), '0912345678');
  assert.equal(key('0912.345.678'), '0912345678');
  assert.equal(key('khong phai sdt'), 'khong phai sdt');
  assert.equal(key(''), '');
  assert.equal(identifierKey({ body: { email: 'X@y.zz' } }), 'x@y.zz', 'khóa cũ `email` vẫn được nhận');
});

test('sai mật khẩu quá ngưỡng thì khóa định danh đó (kể cả khi nhập đúng), định danh khác và lượt đúng không bị ảnh hưởng', async () => {
  const victim = await h.makeUser({ email: 'nan.nhan@test.local' });
  const other = await h.makeUser({ email: 'nguoi.khac@test.local' });
  const a = app.agent();
  for (let i = 0; i < 3; i += 1) assert.equal((await login(a, 'nan.nhan@test.local', 'sai-mat-khau-1')).status, 401, `lần ${i + 1}`);
  const locked = await login(a, 'nan.nhan@test.local', 'Matkhau@123');
  assert.equal(locked.status, 429, 'đã quá ngưỡng sai: nhập đúng cũng chưa vào được');
  assert.match(locked.body.error, /nhập sai mật khẩu quá nhiều lần từ mạng của bạn/);
  assert.match(locked.body.error, /Thử lại sau \d+ phút/);
  assert.notEqual(locked.body.error, undefined);
  // viết khác đi vẫn cùng bộ đếm
  assert.equal((await login(app.agent(), '  NAN.NHAN@test.local ')).status, 429);
  // định danh khác không bị khóa, đăng nhập đúng nhiều lần hơn ngưỡng sai vẫn vào được vì lượt đúng không tính
  for (let i = 0; i < 5; i += 1) assert.equal((await login(app.agent(), 'nguoi.khac@test.local')).status, 200, `lần đúng ${i + 1}`);
  assert.equal((await login(app.agent(), 'nguoi.khac@test.local', 'sai-mat-khau-1')).status, 401);
  void victim; void other;
});

test('định danh không tồn tại cũng bị đếm như định danh có thật: 429 không lộ tài khoản nào đã đăng ký', async () => {
  const a = app.agent();
  const statuses = [];
  for (let i = 0; i < 4; i += 1) statuses.push((await login(a, '0999000111', 'sai-mat-khau-1')).status);
  assert.deepEqual(statuses, [401, 401, 401, 429]);
});

test('tài khoản mẫu có mật khẩu công khai không bị khóa theo lượt sai, riêng quản trị thì có; tài khoản mẫu vẫn chịu giới hạn IP', async () => {
  await h.loadDemo();
  for (const who of ['khach1@datsan.local', '0900000004', 'chusan1@datsan.local', 'khachnen05@datsan.local']) {
    const a = app.agent();
    for (let i = 0; i < 8; i += 1) assert.equal((await login(a, who, 'sai-mat-khau-1')).status, 401, `${who} lần ${i + 1}`);
    assert.equal((await login(a, who)).status, 200, `${who} vào được bằng mật khẩu mẫu`);
  }
  const admin = app.agent();
  for (let i = 0; i < 3; i += 1) assert.equal((await login(admin, 'admin@datsan.local', 'sai-mat-khau-1')).status, 401);
  assert.equal((await login(admin, 'admin@datsan.local')).status, 429, 'quản trị không được miễn');
});

test('lượt sai của một định danh không làm khóa IP: IP chỉ khóa theo tổng lượt đăng ký + đăng nhập; câu báo nói đúng nguyên nhân là mạng', async () => {
  const a = app.agent();
  // Đã dùng các lượt ở trên; cộng thêm cho tới khi IP chạm ngưỡng 60 (đăng nhập với định danh mới mỗi lần để không dính khóa định danh).
  let blocked = null;
  for (let i = 0; i < 90 && !blocked; i += 1) {
    const r = await login(a, `0988${String(100000 + i)}`.slice(0, 10), 'sai-mat-khau-1');
    if (r.status === 429) blocked = r;
  }
  assert.ok(blocked, 'IP phải bị giới hạn sau 60 lượt');
  assert.match(blocked.body.error, /cùng một mạng/);
  assert.doesNotMatch(blocked.body.error, /mật khẩu/);
  const reg = await a.post('/api/auth/register', { fullName: 'Người thử', phone: '0977000001', password: 'Matkhau@123' });
  assert.equal(reg.status, 429, 'đăng ký dùng chung bộ đếm IP với đăng nhập');
});
