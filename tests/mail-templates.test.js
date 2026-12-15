// Mẫu thư: đủ trường theo từng loại và cách trả, escape chữ do chủ sân nhập, đường không có detail không mang chữ lạ.
const test = require('node:test');
const assert = require('node:assert/strict');
const templates = require('../src/mail/templates');

const URL = 'https://ggo.example/booking.html?id=9';
const D = { bookingCode: 'SN09048', startAt: '2026-12-16T19:00', amount: 280000 };
const EVIL = { venueName: 'Sân <b>A&"B</b>', courtName: `Sân '2' <img src=x onerror=1>`, address: '1 <script>x</script> & "đường"' };
const detail = (payMethod, over = {}) => ({ ...EVIL, payMethod, ...over });
const flat = (m) => m.html.replace(/<[^>]+>/g, ' ');

const cases = [
  ['held chuyển khoản', () => templates.booking('booking_held', { ...D, deadline: '18:45' }, URL, detail('transfer')), ['SN09048', '19:00 ngày 16/12/2026', '280.000đ', '18:45']],
  ['held trả tại sân', () => templates.booking('booking_held', D, URL, detail('venue')), ['SN09048', '19:00 ngày 16/12/2026', '280.000đ', 'tiền mặt']],
  ['paid chuyển khoản', () => templates.booking('booking_paid', D, URL, detail('transfer')), ['SN09048', '280.000đ', 'chuyển khoản']],
  ['paid trả tại sân', () => templates.booking('booking_paid', D, URL, detail('venue')), ['SN09048', '280.000đ', 'tiền mặt']],
  ['hủy có hoàn', () => templates.booking('booking_cancelled', { ...D, refund: 140000 }, URL, detail('transfer', { cause: 'customer' })), ['SN09048', '280.000đ', '140.000đ', 'Bạn đã hủy']],
  ['hủy không hoàn, chủ sân hủy', () => templates.booking('booking_cancelled', D, URL, detail('venue', { cause: 'owner' })), ['SN09048', '280.000đ', 'Chủ sân đã hủy']],
  ['hủy do quản trị', () => templates.booking('booking_cancelled', D, URL, detail('venue', { cause: 'admin' })), ['Quản trị viên']],
  ['từ chối', () => templates.booking('booking_cancelled', D, URL, detail('venue', { cause: 'rejected' })), ['không nhận đơn']],
  ['xác nhận email', () => templates.verifyEmail({ url: 'https://ggo.example/verify-email.html?t=abc' }), ['verify-email.html?t=abc', '24 giờ']],
];

for (const [name, make, expect] of cases) {
  test(`thư ${name}: có dữ liệu, có nút/link, bản text và HTML đều mang chúng`, () => {
    const m = make();
    assert.ok(m.subject && m.text && m.html);
    for (const e of expect) {
      assert.ok(m.text.includes(e), `text thiếu "${e}"`);
      assert.ok(flat(m).includes(e) || m.html.includes(e), `html thiếu "${e}"`);
    }
    assert.match(m.html, /href="https:\/\/ggo\.example\/[^"]+"/);
    assert.ok(m.text.includes('https://ggo.example/'));
  });
}

test('chữ chủ sân nhập (tên sân, sân con, địa chỉ) bị escape trong HTML, text thuần không có thẻ HTML của mẫu', () => {
  for (const type of ['booking_held', 'booking_paid', 'booking_cancelled']) {
    const m = templates.booking(type, D, URL, detail('venue'));
    assert.ok(!m.html.includes('<b>A&"B'), 'tên sân thô lọt vào HTML');
    assert.ok(!m.html.includes('<script>') && !m.html.includes('<img'), 'thẻ lạ lọt vào HTML');
    assert.ok(m.html.includes('Sân &lt;b&gt;A&amp;&quot;B&lt;/b&gt;'));
    assert.ok(m.html.includes('&#39;2&#39;'));
    assert.ok(!/<(table|td|tr|div|html|a)\b/i.test(m.text), 'text thuần có thẻ của mẫu');
    assert.ok(!m.text.includes('&amp;') && !m.text.includes('&lt;'), 'text thuần bị escape HTML');
    assert.ok(!m.subject.includes('<') && !/[\r\n]/.test(m.subject));
  }
});

test('đường không có detail (ggo-mail): thư vẫn đủ dữ liệu cố định và không mang chữ nào ngoài mẫu', () => {
  for (const [type, extra] of [['booking_held', { deadline: '18:45' }], ['booking_paid', {}], ['booking_cancelled', { refund: 1000 }]]) {
    const m = templates.booking(type, { ...D, ...extra }, URL);
    assert.ok(m.text.includes('SN09048') && m.text.includes('280.000đ') && m.text.includes('19:00 ngày 16/12/2026'));
    assert.ok(!m.text.includes('Sân:') && !m.text.includes('Địa chỉ'));
    assert.ok(!m.html.includes('undefined') && !m.text.includes('undefined'));
  }
});

test('thư giữ chỗ trả tại sân không đòi chuyển khoản; bản chuyển khoản có nội dung chuyển là mã đơn', () => {
  const v = templates.booking('booking_held', D, URL, detail('venue'));
  assert.ok(!v.text.includes('Nội dung chuyển') && !v.text.includes('Chuyển khoản trước'));
  const t = templates.booking('booking_held', { ...D, deadline: '18:45' }, URL, detail('transfer'));
  assert.ok(t.text.includes('Nội dung chuyển: SN09048'));
});
