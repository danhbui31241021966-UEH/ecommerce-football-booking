// Thân lỗi trả ra ngoài: chỉ mã máy đọc được do ta đặt trên HttpError mới đi ra; lỗi hệ thống (MySQL, Node) không lộ code, errno, sqlMessage.
const test = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');
const express = require('express');
const { errorHandler } = require('../src/middleware/error');
const { HttpError } = require('../src/utils/errors');

test.after(() => h.closeAll());

async function call(thrower) {
  const app = express();
  app.get('/x', (req, res, next) => next(thrower()));
  app.use(errorHandler);
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/x`);
    return { status: res.status, body: await res.json() };
  } finally { server.close(); }
}

test('lỗi DB thật (bảng không tồn tại) ra 500 thân chung, không lộ code/errno/sqlMessage', async () => {
  const origError = console.error; console.error = () => {};
  try {
    let dbErr;
    try { await h.db.query('SELECT 1 FROM bang_khong_ton_tai'); } catch (e) { dbErr = e; }
    assert.equal(dbErr.code, 'ER_NO_SUCH_TABLE', 'cần một lỗi MySQL thật có code hệ thống');
    const r = await call(() => dbErr);
    assert.equal(r.status, 500);
    assert.deepEqual(Object.keys(r.body), ['error']);
    assert.doesNotMatch(JSON.stringify(r.body), /ER_|bang_khong_ton_tai|errno|sql/i);
  } finally { console.error = origError; }
});

test('lỗi Node có code hệ thống (ECONNREFUSED) cũng không lộ', async () => {
  const origError = console.error; console.error = () => {};
  try {
    const r = await call(() => Object.assign(new Error('connect ECONNREFUSED 10.0.0.1:3306'), { code: 'ECONNREFUSED', errno: -111 }));
    assert.equal(r.status, 500);
    assert.deepEqual(r.body, { error: 'Lỗi hệ thống, vui lòng thử lại sau' });
  } finally { console.error = origError; }
});

test('HttpError mang code do ta đặt thì code và retryAfter đi ra', async () => {
  const r = await call(() => Object.assign(new HttpError(429, 'Quá nhiều lần'), { code: 'rate_limited', retryAfter: 60 }));
  assert.deepEqual(r, { status: 429, body: { error: 'Quá nhiều lần', code: 'rate_limited', retryAfter: 60 } });
});
