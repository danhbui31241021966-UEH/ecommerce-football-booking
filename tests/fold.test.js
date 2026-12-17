const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const server = require('../src/utils/fold');

const load = () => import(pathToFileURL(path.join(__dirname, '..', 'js/ui/fold.js')).href);

test('gõ không dấu, hoa thường hay chữ đ/Đ đều khớp tên sân có dấu', async () => {
  const { foldMatch } = await load();
  for (const q of ['ty do', 'TY DO', 'tỵ đô', 'Tý Đô', 'ty đo', 'ty dO']) {
    assert.ok(foldMatch('Sân bóng đá Mini Tỵ Đô', q), q);
  }
  assert.ok(foldMatch('Sân Bóng Đá Khánh Hội', 'khanh hoi'));
  assert.ok(foldMatch('Sân bóng Thủ Đức Riverside', 'thu duc'));
  assert.ok(foldMatch('Đặng Thuỳ Trâm', 'dang thuy tram'));
});

test('chữ không có trong tên thì không khớp, ô tìm rỗng hoặc toàn khoảng trắng khớp tất cả', async () => {
  const { foldMatch } = await load();
  assert.equal(foldMatch('Sân bóng Phú Nhuận', 'go vap'), false);
  assert.equal(foldMatch('Sân bóng Phú Nhuận', ''), true);
  assert.equal(foldMatch('Sân bóng Phú Nhuận', '   '), true);
  assert.equal(foldMatch('Sân bóng Phú Nhuận', '  phu nhuan '), true);
});

test('bỏ dấu ở trình duyệt cho cùng kết quả với phía server', async () => {
  const { fold } = await load();
  const samples = ['Tỵ Đô', 'ĐẶNG THUỲ TRÂM', 'Quận 7', 'Bình Thạnh', 'Nguyễn Tất Thành', 'đ Đ', 'Cầu Xéo (Sân 3K)', 'Hòa Hòa Hỏa', '', null, undefined, 123];
  for (const s of samples) assert.equal(fold(s), server.fold(s), String(s));
});
