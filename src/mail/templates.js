// Mẫu thư cố định. Chỉ các giá trị đã kiểm dạng chặt (mã đơn, giờ, số) điền vào chỗ trống, vẫn escape trong HTML.
const { esc } = require('./validate');

const vnd = (n) => `${n.toLocaleString('vi-VN')}đ`;
const when = (s) => { const [d, t] = s.split('T'); const [y, m, day] = d.split('-'); return `${t} ngày ${day}/${m}/${y}`; };

// Khung thư kiểu GGO: nền tối, chữ lime, bảng + CSS inline (Gmail/Outlook). Màu đặt bằng cả bgcolor lẫn style để chế độ tối tự đổi của Gmail vẫn đọc được.
const FONT = "'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
// Mã màu lấy từ css/app.css: --lime-400 (dòng 14), --lime-100 (16), --bg (19), --surface (20), --line (22), --text (25), --muted (27), --pitch-950 (7), --on-dark (28), --r-lg (76).
const LIME = '#d9f23d'; const LIME_BG = '#f5fbd0'; const INK = '#0d0e0b'; const BG = '#f6f4ee'; const CARD = '#fffefa'; const LINE = '#dedacd'; const TEXT = '#15150f'; const MUTED = '#5d5d51'; const ON_DARK = '#f6f4ee';

function btn(url, label) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${LIME}" style="background:${LIME};border-radius:8px"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;font:800 15px ${FONT};color:${INK};text-decoration:none;text-transform:uppercase;letter-spacing:.5px">${esc(label)}</a></td></tr></table>`;
}

// facts: [[nhãn, giá trị, nổi bật?]]. Nhãn và giá trị đều được escape.
function factTable(facts) {
  const rows = facts.map(([k, v, big]) => `<tr><td style="padding:9px 0;border-top:1px solid ${LINE};font:600 12px ${FONT};color:${MUTED};text-transform:uppercase;letter-spacing:.6px;width:36%;vertical-align:top">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid ${LINE};font:${big ? `800 20px` : `600 15px`} ${FONT};color:${TEXT};vertical-align:top;word-break:break-word">${big ? `<span style="background:${LIME};padding:2px 8px;border-radius:4px">${esc(v)}</span>` : esc(v)}</td></tr>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`;
}

function layout({ kicker, title, intro, facts, note, button, preheader }) {
  const noteHtml = note ? `<tr><td bgcolor="${LIME_BG}" style="padding:14px 16px;background:${LIME_BG};border-left:3px solid ${LIME};border-radius:8px;font:400 14px/1.5 ${FONT};color:${TEXT}">${note.map((n) => esc(n)).join('<br>')}</td></tr><tr><td style="height:18px;line-height:18px;font-size:0">&nbsp;</td></tr>` : '';
  return `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><meta name="supported-color-schemes" content="dark light"><title>${esc(title)}</title></head>`
    + `<body style="margin:0;padding:0;background:${BG}" bgcolor="${BG}"><div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;color:${BG}">${esc(preheader || title)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BG}" style="background:${BG}"><tr><td align="center" style="padding:0 0 24px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${INK}" style="background:${INK}"><tr><td align="center" style="padding:14px 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px"><tr><td bgcolor="${LIME}" style="background:${LIME};border-radius:6px;padding:5px 11px;font:900 20px ${FONT};letter-spacing:1px;color:${INK};width:1%">GGO</td><td style="padding-left:12px;font:700 11px ${FONT};letter-spacing:1.5px;color:${ON_DARK};text-transform:uppercase">Đặt sân bóng mini</td></tr></table></td></tr></table>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:20px 12px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">`
    + `<tr><td bgcolor="${CARD}" style="background:${CARD};border:1px solid ${LINE};border-radius:8px;padding:28px 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">`
    + `<tr><td style="font:800 12px ${FONT};letter-spacing:1.5px;color:${MUTED};text-transform:uppercase;padding-bottom:8px">${esc(kicker)}</td></tr>`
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

// detail (tuỳ chọn) chỉ do server nhà đọc từ DB và truyền vào: { venueName, courtName, address, payMethod: 'transfer'|'venue', cause: 'customer'|'owner'|'admin'|'rejected' (chỉ thư hủy) }.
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
    const atVenue = detail.payMethod === 'venue';
    return render({
      subject: `Đã thanh toán ${d.bookingCode}`, kicker: 'Đã thanh toán', title: 'Thanh toán thành công',
      intro: atVenue ? 'Chủ sân đã nhận tiền mặt của bạn tại sân.' : 'Chủ sân đã nhận được tiền chuyển khoản của bạn.',
      facts: [...base, ['Đã thanh toán', vnd(d.amount), true]], note: ['Cảm ơn bạn, hẹn gặp ở sân.'], url, buttonLabel: 'Xem đặt sân',
    });
  }
  // cause (do server đặt, một trong bốn giá trị cố định) cho biết ai hủy; không có thì dùng lời trung tính.
  const CAUSE = {
    customer: ['Bạn đã hủy đặt sân', 'Bạn đã hủy đặt sân này.'],
    owner: ['Chủ sân đã hủy đặt sân', 'Chủ sân đã hủy đặt sân này. Xin lỗi bạn vì sự bất tiện.'],
    admin: ['Quản trị viên đã hủy đặt sân', 'Quản trị viên GGO đã hủy đặt sân này.'],
    rejected: ['Chủ sân không nhận đơn', 'Chủ sân không nhận đơn đặt sân này.'],
  };
  const [kicker, intro] = CAUSE[detail.cause] || ['Đã hủy', 'Đặt sân này đã bị hủy.'];
  const note = d.refund !== undefined
    ? [`Bạn sẽ được hoàn lại ${vnd(d.refund)}. Xem trạng thái hoàn tiền trong trang đặt sân.`]
    : ['Đơn này không có khoản nào cần hoàn lại.'];
  return render({
    subject: `Đã hủy đặt sân ${d.bookingCode}`, kicker, title: 'Đặt sân đã bị hủy', intro,
    facts: [...base, ['Số tiền', vnd(d.amount)], ...(d.refund !== undefined ? [['Hoàn lại', vnd(d.refund), true]] : [])],
    note, url, buttonLabel: 'Xem đặt sân',
  });
}

module.exports = { verifyEmail, booking };
