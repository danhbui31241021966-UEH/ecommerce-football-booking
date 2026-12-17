const test = require('node:test');
const assert = require('node:assert/strict');

const { fold } = require('../src/utils/fold');

test('Tim san khong dau', () => {
  assert.equal(fold('Thành Phát'), 'thanh phat');
});

test('Tim san viet hoa', () => {
  assert.equal(fold('THÀNH PHÁT'), 'thanh phat');
});

test('Chuyen chu đ thanh d', () => {
  assert.equal(fold('Đông Đô'), 'dong do');
});

test('Tim kiem mot phan ten san', () => {
  assert.ok(fold('Sân bóng Thành Phát')
    .includes(fold('thanh phat')));
});
