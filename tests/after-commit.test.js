// tx.afterCommit: chạy đúng một lần sau commit; không chạy khi rollback; thử lại sau deadlock thì chỉ callback của lần thử thành công chạy.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const { withTransaction } = require('../src/db');

test.after(() => h.closeAll());
const tick = () => new Promise((r) => setTimeout(r, 50));

test('commit: callback chạy một lần, sau khi commit (đã thấy dữ liệu từ kết nối khác) và ngoài transaction', async () => {
  await h.emptyData();
  const seen = [];
  await withTransaction(async (tx) => {
    tx.afterCommit(async () => { seen.push(await h.db.one('SELECT COUNT(*) AS n FROM users')); });
    await tx.query("INSERT INTO users (full_name, email, phone, password_hash, role, created_at) VALUES ('A', 'ac@test.local', '0911111111', 'x', 'customer', NOW())");
  });
  await tick();
  assert.equal(seen.length, 1);
  assert.equal(Number(seen[0].n), 1);
});

test('rollback: callback không chạy', async () => {
  let ran = 0;
  await assert.rejects(withTransaction(async (tx) => { tx.afterCommit(() => { ran += 1; }); throw new Error('hỏng'); }), /hỏng/);
  await tick();
  assert.equal(ran, 0);
});

test('thử lại sau deadlock: callback của lần thử hỏng không chạy, lần thành công chạy đúng một lần', async () => {
  const ran = [];
  let attempt = 0;
  await withTransaction(async (tx) => {
    attempt += 1;
    const n = attempt;
    tx.afterCommit(() => { ran.push(n); });
    if (n === 1) throw Object.assign(new Error('deadlock'), { code: 'ER_LOCK_DEADLOCK' });
  });
  await tick();
  assert.equal(attempt, 2);
  assert.deepEqual(ran, [2]);
});

test('callback lỗi không đổi kết quả của thao tác đã commit', async () => {
  const out = await withTransaction(async (tx) => { tx.afterCommit(() => { throw new Error('mail hỏng'); }); return 42; });
  await tick();
  assert.equal(out, 42);
});
