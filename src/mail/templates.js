// Mẫu thư cố định. Chỉ các giá trị đã kiểm dạng chặt (mã đơn, giờ, số) điền vào chỗ trống, vẫn escape trong HTML.
const { esc } = require('./validate');

const vnd = (n) => `${n.toLocaleString('vi-VN')}đ`;
const when = (s) => { const [d, t] = s.split('T'); const [y, m, day] = d.split('-'); return `${t} ngày ${day}/${m}/${y}`; };

// Khung thư kiểu GGO: nền tối, chữ lime, bảng + CSS inline (Gmail/Outlook). Màu đặt bằng cả bgcolor lẫn style để chế độ tối tự đổi của Gmail vẫn đọc được.
const FONT = "'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const LIME = '#d9f23d'; const INK = '#0f120c'; const CARD = '#1b2014'; const MUTED = '#a9b095'; const TEXT = '#f6f4ee';

function btn(url, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${LIME}" style="background:${LIME};border-radius:8px"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;font:800 15px ${FONT};color:${INK};text-decoration:none;text-transform:uppercase;letter-spacing:.5px">${esc(label)}</a></td></tr></table>`;
}

// facts: [[nhãn, giá trị, nổi bật?]]. Nhãn và giá trị đều được escape.
function factTable(facts) {
  const rows = facts.map(([k, v, big]) => `<tr><td style="padding:9px 0;border-top:1px solid #2c3321;font:600 12px ${FONT};color:${MUTED};text-transform:uppercase;letter-spacing:.6px;width:36%;vertical-align:top">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid #2c3321;font:${big ? `800 20px` : `600 15px`} ${FONT};color:${big ? LIME : TEXT};vertical-align:top;word-break:break-word">${esc(v)}</td></tr>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;
}

function layout({ kicker, title, intro, facts, note, button, preheader }) {
  const noteHtml = note ? `<tr><td style="padding:16px 18px;background:#262d1a;border-left:3px solid ${LIME};border-radius:6px;font:400 14px/1.5 ${FONT};color:${TEXT}">${note.map((n) => esc(n)).join('<br>')}</td></tr><tr><td style="height:18px;line-height:18px;font-size:0">&nbsp;</td></tr>` : '';
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(title)}</title></head>`
    + `<body style="margin:0;padding:0;background:${INK}" bgcolor="${INK}"><div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;color:${INK}">${esc(preheader || title)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${INK}" style="background:${INK}"><tr><td align="center" style="padding:24px 12px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">`
    + `<tr><td style="padding:0 0 16px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${LIME}" style="background:${LIME};border-radius:6px;padding:6px 12px;font:900 22px ${FONT};letter-spacing:1px;color:${INK}">GGO</td><td style="padding-left:12px;font:700 11px ${FONT};letter-spacing:1.5px;color:${MUTED};text-transform:uppercase">Đặt sân bóng mini</td></tr></table></td></tr>`
    + `<tr><td bgcolor="${CARD}" style="background:${CARD};border-radius:12px;padding:28px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">`
    + `<tr><td style="font:800 12px ${FONT};letter-spacing:1.5px;color:${LIME};text-transform:uppercase;padding-bottom:8px">${esc(kicker)}</td></tr>`
    + `<tr><td style="font:900 28px/1.15 ${FONT};color:${TEXT};text-transform:uppercase;padding-bottom:14px">${esc(title)}</td></tr>`
    + (intro ? `<tr><td style="font:400 15px/1.55 ${FONT};color:${TEXT};padding-bottom:18px">${esc(intro)}</td></tr>` : '')
    + (facts ? `<tr><td style="padding-bottom:20px">${factTable(facts)}</td></tr>` : '')
    + noteHtml
    + (button ? `<tr><td>${btn(button.url, button.label)}</td></tr>` : '')
    + `</table></td></tr>`
    + `<tr><td style="padding:16px 4px 0;font:400 12px/1.5 ${FONT};color:${MUTED}">GGO – đặt sân bóng đá mini. Thư tự động, vui lòng không trả lời.</td></tr>`
    + `</table></td></tr></table></body></html>`;
}

// Bản text thuần dựng từ cùng dữ liệu với bản HTML.
function render(p) {
  const out = [p.title, ''];
  if (p.intro) out.push(p.intro, '');
  (p.facts || []).forEach(([k, v]) => out.push(`${k}: ${v}`));
  if (p.note) out.push('', ...p.note);
  if (p.url) out.push('', `${p.buttonLabel}: ${p.url}`);
  return { subject: p.subject, text: out.join('\n').trim(), html: layout({ ...p, button: p.url ? { url: p.url, label: p.buttonLabel } : null }) };
}

// Thư tới địa chỉ người lạ do người gọi chọn: không chứa chữ nào do client gửi, chỉ nội dung cố định và link.
function verifyEmail({ url }) {
  return render({
    subject: 'Xác nhận email đăng ký GGO', kicker: 'Tài khoản GGO', title: 'Xác nhận email của bạn',
    intro: 'Bấm nút bên dưới để xác nhận email đăng ký tài khoản GGO. Liên kết có hiệu lực 24 giờ.',
    note: ['Nếu không phải bạn đăng ký, hãy bỏ qua thư này.'],
    url, buttonLabel: 'Xác nhận email',
  });
}

// detail (tuỳ chọn) chỉ do server nhà đọc từ DB và truyền vào: { venueName, courtName, address, payMethod: 'transfer'|'venue' }.
// Đường HTTP của ggo-mail không bao giờ truyền detail, nên chữ tự do của chủ sân/khách không đi qua dữ liệu client.
function booking(type, d, url, detail = {}) {
  const place = [];
  if (detail.venueName) place.push(['Sân', detail.venueName]);
  if (detail.courtName) place.push(['Sân con', detail.courtName]);
  if (detail.address) place.push(['Địa chỉ', detail.address]);
  const base = [...place, ['Giờ đá', when(d.startAt)], ['Mã đặt sân', d.bookingCode]];
  if (type === 'booking_held') {
    const atVenue = detail.payMethod === 'venue';
    const facts = [...base, [atVenue ? 'Trả tại sân' : 'Số tiền', vnd(d.amount), true]];
    if (!atVenue && d.deadline) facts.push(['Chuyển khoản trước', d.deadline]);
    const note = atVenue
      ? ['Bạn trả tiền mặt tại sân, không cần chuyển khoản.']
      : [`Chuyển khoản${d.deadline ? ` trước ${d.deadline}` : ''}, quá giờ đơn tự hết hạn.`, `Nội dung chuyển: ${d.bookingCode}. Mã QR và số tài khoản xem trong trang đặt sân.`];
    return render({
      subject: `Đã giữ chỗ ${d.bookingCode}`, kicker: atVenue ? 'Chủ sân đã đồng ý' : 'Đã giữ chỗ', title: 'Sân đã được giữ chỗ',
      intro: 'Xin chào, sân của bạn đã được giữ chỗ.', facts, note, url, buttonLabel: 'Xem đặt sân',
    });
  }
  if (type === 'booking_paid') {
    return render({ subject: `Đã thanh toán ${d.bookingCode}`, kicker: 'Đã thanh toán', title: 'Thanh toán thành công', intro: 'Xin chào,', facts: [...base, ['Đã thanh toán', vnd(d.amount), true]], url, buttonLabel: 'Xem đặt sân' });
  }
  return render({
    subject: `Đã hủy đặt sân ${d.bookingCode}`, kicker: 'Đã hủy', title: 'Đặt sân đã bị hủy', intro: 'Xin chào,',
    facts: [...base, ['Số tiền', vnd(d.amount)], ...(d.refund !== undefined ? [['Hoàn lại', vnd(d.refund), true]] : [])],
    url, buttonLabel: 'Xem đặt sân',
  });
}

module.exports = { verifyEmail, booking };
