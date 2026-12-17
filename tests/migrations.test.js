// Nâng cấp schema cho DB đã có dữ liệu: áp đúng các bước còn thiếu, không mất dòng nào, chạy lại không đổi gì.
const test = require('node:test');
const assert = require('node:assert/strict');
const mysql = require('mysql2/promise');
const config = require('../src/config');
const h = require('./helpers');
const { listMigrations, pending, applyPending, recordAll } = require('../src/migrations');

let conn;
const countAll = async () => {
  const [tables] = await conn.query("SELECT table_name AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' AND table_name <> 'schema_migrations' ORDER BY 1");
  const out = {};
  for (const t of tables) out[t.n] = Number((await conn.query(`SELECT COUNT(*) AS c FROM \`${t.n}\``))[0][0].c);
  return out;
};
const hasColumn = async () => (await conn.query("SELECT COUNT(*) AS c FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'email_verified_at'"))[0][0].c > 0;

test.before(async () => {
  await h.loadDemo();
  conn = await mysql.createConnection({ ...config.db, multipleStatements: true });
});
test.after(async () => {
  await conn.end();
  await h.closeAll();
});

test('DB dựng từ schema.sql được ghi sẵn mọi bước: không còn gì để áp', async () => {
  assert.deepEqual(await pending(conn), []);
  assert.ok(listMigrations().length >= 4);
});

test('DB cũ (thiếu cột, chưa có bảng dấu) được nâng cấp đủ, không mất dòng nào, chạy lại không đổi gì', async () => {
  await conn.query('ALTER TABLE users DROP COLUMN email_verified_at');
  await conn.query('DROP TABLE schema_migrations');
  assert.equal(await hasColumn(), false);
  const before = await countAll();
  const todo = await pending(conn);
  assert.deepEqual(todo, listMigrations(), 'chưa có dấu thì mọi bước đều chưa áp');
  assert.equal((await conn.query("SELECT COUNT(*) AS c FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'schema_migrations'"))[0][0].c, 0, 'kiểm pending không tạo bảng nào');

  const ran = await applyPending(conn);
  assert.deepEqual(ran, listMigrations());
  assert.equal(await hasColumn(), true);
  assert.deepEqual(await countAll(), before, 'số dòng mọi bảng giữ nguyên');
  assert.deepEqual(await pending(conn), []);

  assert.deepEqual(await applyPending(conn), [], 'chạy lại không áp gì');
  await recordAll(conn);
  assert.deepEqual(await countAll(), before);
  const [[u]] = await conn.query("SELECT COUNT(*) AS c FROM users WHERE email_verified_at IS NOT NULL");
  assert.equal(Number(u.c), 0, 'email hiện có coi là chưa xác nhận');
});

test('chỉ thiếu bước cuối: chỉ áp bước đó', async () => {
  await conn.query("DELETE FROM schema_migrations WHERE name = ?", [listMigrations().at(-1)]);
  assert.deepEqual(await pending(conn), [listMigrations().at(-1)]);
  assert.deepEqual(await applyPending(conn), [listMigrations().at(-1)]);
});

test('bảng đánh giá sân: DB cũ chưa có thì được tạo; áp lại trên DB đã có đánh giá không mất dòng nào', async () => {
  const reviews = async () => Number((await conn.query('SELECT COUNT(*) AS c FROM venue_reviews'))[0][0].c);
  await require('../src/seed').resetDemo({ reviews: true });
  const total = await reviews();
  assert.ok(total > 0, 'dữ liệu mẫu có đánh giá');
  await conn.query("DELETE FROM schema_migrations WHERE name LIKE '%venue_reviews%'");
  await applyPending(conn);
  assert.equal(await reviews(), total, 'áp lại không đụng dòng nào');
  await conn.query('SET FOREIGN_KEY_CHECKS = 0; DROP TABLE venue_reviews; SET FOREIGN_KEY_CHECKS = 1');
  await conn.query("DELETE FROM schema_migrations WHERE name LIKE '%venue_reviews%'");
  assert.deepEqual(await pending(conn), [listMigrations().find((f) => f.includes('venue_reviews'))]);
  await applyPending(conn);
  assert.equal(await reviews(), 0);
  assert.deepEqual(await pending(conn), []);
});
